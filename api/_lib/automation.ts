import type { VercelRequest } from "@vercel/node";
import {
  MIN_EXPORT_MIN,
  automaticExportStatus,
  isCarPluggedIn,
} from "../../src/lib/automaticExport";
import {
  buildChargePlan,
  describePeriods,
  describePlan,
  diffPlan,
  planMatches,
  toUkClock,
  toUkMinutes,
} from "../../src/lib/chargePlan";
import { slotsThatRan } from "../../src/lib/chargingSummary";
import { keptPlan, resetDay, ukDay } from "../../src/lib/dailyExport";
import {
  MARGIN,
  planExportBefore,
  planExportUntil,
} from "../../src/lib/exportUntil";
import {
  blocksToCharge,
  describeBlocks,
  endEarlyLevel,
  exportStartAt,
  exportTarget,
  happyExportStatus,
  isNearStart,
  isReadTurn,
  happyHourBlocks,
  blocksToText,
  slotsToRestore,
  textToBlocks,
} from "../../src/lib/happyHourAutomation";
import { fetchHappyHours } from "../../src/lib/happyHours";
import {
  GrowattDeadlineError,
  GrowattLockedError,
  GrowattLoginError,
} from "../../src/lib/growattApi";
import {
  OctopusError,
  fetchPlannedDispatches,
  fetchSmartDevices,
  obtainToken,
} from "../../src/lib/octopusApi";
import type { Settings } from "../../src/types/Api";
import type {
  ChargePlan,
  HappyBlock,
  HappyExportInput,
} from "../../src/types/Octopus";
import type {
  AutomaticExportResult,
  AutomationOutcome,
  AutomationResult,
  AutomationStateRow,
  AutomationTrigger,
  LoadOctopus,
  OctopusCalls,
  Tx,
} from "../../src/types/Server";
import {
  growattMessage,
  startOneOff,
  toSlotParam,
} from "../_handlers/growatt/periods";
import { octopusMessage } from "../_handlers/octopus/connect";
import { audit } from "./audit";
import { withUser } from "./db";
import { loadGrowatt, loadOctopus } from "./userConfig";
import { readKeptExport, readSettings } from "./userData";

// How often the inverter is read even when the plan hasn't changed, in case it
// was changed some other way (Growatt's own app, say).
const RECHECK_MS = 3 * 60 * 60 * 1000;

// How long a check may talk to Growatt, from its start. The function is stopped
// at 60s, and a stopped check saves nothing: no error, no activity log entry,
// and the next one fails the same way. So it stops itself first, leaving time
// to save the failure.
const CHECK_BUDGET_MS = 50_000;

// The morning charging summary is written by the first scheduled check from
// 07:00 UK time, if one gets to it by noon, and only with this long left of
// the check: reading the battery needs a Growatt login.
const SUMMARY_FROM_MIN = 7 * 60;
const SUMMARY_UNTIL_MIN = 12 * 60;
const SUMMARY_NEEDS_MS = 15_000;

// How long automatic charging must keep failing before a notification is
// sent, unless the user has to do something about it.
const FAILURE_NOTIFY_AFTER_MS = 30 * 60 * 1000;

// A failure whose code and message are safe to show the user (they're on the
// dashboard and in their data export). pause: a saved login was refused, and
// retrying it every 5 minutes could get the account locked.
// call: which Octopus or Growatt call failed, for the log only.
class AutomationError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly pause = false,
    readonly call?: string,
  ) {
    super(message);
  }
}

// Marks the user busy and returns their state, or null if another check is
// running. The mark runs out after 90s, longer than a function can run, so a
// check that dies can't block the user for long.
const takeLease = async (userId: string) => {
  const rows = await withUser(
    userId,
    (tx) => tx<AutomationStateRow[]>`
      insert into private.automation_state as s (user_id, busy_until)
      values (${userId}, now() + interval '90 seconds')
      on conflict (user_id) do update set busy_until = excluded.busy_until
      where s.busy_until is null or s.busy_until < now()
      returning plan_power, plan_stop, plan_slots, inverter_checked_at,
        last_code, paused, export_restored_on::text as export_restored_on,
        export_failed_on::text as export_failed_on, one_off_until,
        one_off_slot, one_off_failed,
        automatic_export_on::text as automatic_export_on,
        automatic_export_code, automatic_export_message,
        summary_on::text as summary_on, failing_since, failure_notified,
        happy_export_for, happy_export_code, happy_export_target,
        happy_bookings,
        happy_charge_code, one_off_restore_power,
        one_off_restore_stop, one_off_restore_slots, one_off_auto`,
  );
  return rows.at(0) ?? null;
};

// True when the inverter was last seen with exactly this plan.
const isKnownPlan = (state: AutomationStateRow, plan: ChargePlan) =>
  state.plan_slots === describePlan(plan) &&
  String(state.plan_power) === plan.powerRate &&
  String(state.plan_stop) === plan.stopSOC;

// Runs load the first time it's called, and hands back the same promise after
// that.
const once = <T>(load: () => Promise<T>) => {
  let promise: Promise<T> | null = null;
  return () => (promise ??= load());
};

// The user's Octopus calls for one check, each made at most once however many
// of its parts need them.
const octopusCalls = (apiKey: string, account: string): OctopusCalls => {
  const token = once(async () => {
    try {
      return await obtainToken(apiKey);
    } catch (err) {
      throw err instanceof OctopusError
        ? new AutomationError(
            "octopus_key_failed",
            "Octopus didn't accept your saved API key. If you replaced it, update it on the Account page",
            true,
          )
        : new AutomationError(
            "octopus_failed",
            octopusMessage(err),
            false,
            "octopus token",
          );
    }
  });
  const devices = once(async () => fetchSmartDevices(await token(), account));
  return {
    devices,
    dispatches: once(async () => {
      const t = await token();
      try {
        return await fetchPlannedDispatches(t, account);
      } catch (err) {
        // An account with no car or charger on Intelligent Octopus (Agile,
        // Flux, plain Go) may get an error here rather than no slots. It has
        // none, so the exports, happy hours and charging carry on. If Octopus
        // won't say, fetchSmartDevices assumes a device and this still fails.
        if (!(await devices()).hasDevice) return [];
        throw new AutomationError(
          "octopus_failed",
          octopusMessage(err),
          false,
          "octopus planned dispatches",
        );
      }
    }),
    // The happy hours the user booked.
    bookings: once(async () => {
      const t = await token();
      let data;
      try {
        data = await fetchHappyHours(t, account);
      } catch (err) {
        throw new AutomationError(
          "happy_hours_failed",
          octopusMessage(err),
          false,
          "octopus happy hours",
        );
      }
      // Not "nothing booked": that would take happy hours off the inverter.
      if (!data.bookingsKnown)
        throw new AutomationError(
          "happy_hours_failed",
          "Octopus didn't send your happy hour bookings",
          false,
          "octopus happy hours",
        );
      return data.bookings;
    }),
  };
};

type Growatt = NonNullable<Awaited<ReturnType<typeof loadGrowatt>>>;

const tooSlow = () =>
  new AutomationError("growatt_slow", "Growatt took too long to respond");

// A refused login: paused too, as every check would log in again and keep a
// lock going. With a saved session, the login can happen in the middle of a
// call, when Growatt has ended the session, so onInverter checks for it too.
const loginRefused = (err: unknown) =>
  err instanceof GrowattLockedError
    ? new AutomationError(
        "growatt_locked",
        "Growatt has locked your account for a while after too many logins. Press Sync now in an hour or so to start again",
        true,
      )
    : err instanceof GrowattLoginError
      ? new AutomationError(
          "growatt_login_failed",
          "Couldn't log in to Growatt. If you changed your Growatt password, update it on the Account page",
          true,
        )
      : null;

const logIn = async (client: Growatt["client"]) => {
  try {
    await client.login();
  } catch (err) {
    // Not a refused login, so it mustn't pause the user.
    if (err instanceof GrowattDeadlineError) throw tooSlow();
    const refused = loginRefused(err);
    if (refused) throw refused;
    throw new AutomationError("growatt_unavailable", "Growatt didn't respond");
  }
};

// Growatt calls after the login: a failure shows Growatt's message.
const onInverter = async <T>(step: () => Promise<T>) => {
  try {
    return await step();
  } catch (err) {
    if (err instanceof AutomationError) throw err;
    if (err instanceof GrowattDeadlineError) throw tooSlow();
    const refused = loginRefused(err);
    if (refused) throw refused;
    throw new AutomationError("growatt_failed", growattMessage(err));
  }
};

// Reads the inverter's charge times and writes the plan unless it's already
// there, then reads them back: Growatt accepts a write the inverter can still
// drop (slots 4–6 especially, sent 3s after 1–3). replaced: the times it
// replaced (describePeriods) if it wrote, else null. verified: the inverter
// was seen with the plan. A read-back that doesn't match throws, so the next
// check writes again; one that fails or runs out of time doesn't, as the
// write most likely worked, but leaves it unverified.
// Reads skip slots 4–6 unless 1–3 are all on, as Kelpwatt fills slots in
// order. readAll reads them anyway, to catch ones set by hand in ShineServer
// with a gap in 1–3 (a write clears them). The read-back also reads them when
// they were on before: then a dropped "off" for them would leave old slots
// behind. If they were off, a dropped write leaves them off.
const applyToInverter = async (
  { client, serial }: Growatt,
  plan: ChargePlan,
  readAll: boolean,
): Promise<{ replaced: string | null; verified: boolean }> => {
  await logIn(client);
  return onInverter(async () => {
    const current = await client.fetchChargePeriods(serial, readAll);
    if (planMatches(plan, current)) return { replaced: null, verified: true };
    await client.setChargePeriods(
      serial,
      plan.powerRate,
      plan.stopSOC,
      ...plan.slots,
    );
    const replaced = describePeriods(current);
    const had46 = [current.period4, current.period5, current.period6].some(
      (p) => p.enabled,
    );
    let after: Awaited<ReturnType<typeof client.fetchChargePeriods>>;
    try {
      after = await client.fetchChargePeriods(serial, had46);
    } catch {
      return { replaced, verified: false };
    }
    if (!planMatches(plan, after))
      throw new AutomationError(
        "growatt_not_kept",
        "The inverter didn't keep the new charge times",
      );
    return { replaced, verified: true };
  });
};

// Builds the plan from the user's Octopus slots, and only goes to the
// inverter (slow, and Growatt's API is unofficial) if the plan isn't what it
// last had, it hasn't been read for a while, or force. Those last two read all
// six slots, the plan changing doesn't (3s faster). reached: it did.
// replaced: the times the inverter had, if it wrote; null if it didn't.
// verified: the inverter was seen with the plan (false if not reached).
// With Charge during happy hours on, booked happy hours starting within
// 30 minutes are charged in too, at their own power and stop level (Growatt
// has one of each for every charge time). happyHours: their times, or "".
// blocks: the booked happy hours that haven't ended. If they can't be loaded,
// the ones last loaded are used instead (happyFailure says why), so automatic
// charging carries on and a happy hour's charge times stay on.
const sync = async (
  userId: string,
  settings: Settings,
  state: AutomationStateRow,
  octopus: LoadOctopus,
  force: boolean,
  deadline: number,
) => {
  const [calls, growatt] = await Promise.all([
    octopus(),
    loadGrowatt(userId, deadline),
  ]);
  if (!calls || !growatt)
    throw new AutomationError(
      "not_set_up",
      "Your Growatt or Octopus details are missing",
    );
  const dispatches = await calls.dispatches();
  const happy = settings.happyHours;
  let blocks: HappyBlock[] = [];
  let happyFailure: AutomationError | null = null;
  if (happy.chargeEnabled)
    try {
      blocks = happyHourBlocks(await calls.bookings());
    } catch (err) {
      if (!(err instanceof AutomationError)) throw err;
      happyFailure = err;
      blocks = textToBlocks(state.happy_bookings);
    }
  const charge = blocksToCharge(blocks);
  const plan = buildChargePlan(
    [...dispatches, ...charge],
    charge.length > 0
      ? {
          ...settings,
          powerRate: happy.chargePowerRate,
          slotPowerRate: null,
          stopSOC: happy.chargeStopSOC,
        }
      : settings,
  );
  const happyHours = describeBlocks(charge);
  const isRecent =
    state.inverter_checked_at !== null &&
    Date.now() - state.inverter_checked_at.getTime() < RECHECK_MS;
  if (!force && isRecent && isKnownPlan(state, plan))
    return {
      plan,
      happyHours,
      blocks,
      happyFailure,
      reached: false,
      replaced: null,
      verified: false,
    };
  return {
    plan,
    happyHours,
    blocks,
    happyFailure,
    reached: true,
    ...(await applyToInverter(growatt, plan, force || !isRecent)),
  };
};

// Automatic charging: builds the plan from the user's Octopus slots and sets
// the inverter's charge times if they differ. paused: a saved login was
// refused, so nothing else should try it this check.
const checkCharge = async (
  userId: string,
  settings: Settings,
  state: AutomationStateRow,
  octopus: LoadOctopus,
  trigger: AutomationTrigger,
  req: VercelRequest | null,
  deadline: number,
): Promise<{ outcome: AutomationOutcome; paused: boolean }> => {
  try {
    const {
      plan,
      happyHours,
      blocks,
      happyFailure,
      reached,
      replaced,
      verified,
    } = await sync(
      userId,
      settings,
      state,
      octopus,
      trigger === "check_now",
      deadline,
    );
    const applied = replaced !== null;
    // The bookings kept for a check that can't load them: none with happy
    // hour charging off, and the ones last loaded while loading fails.
    const happyBookings = !settings.happyHours.chargeEnabled
      ? null
      : happyFailure
        ? state.happy_bookings
        : blocksToText(blocks);
    const happyCode = happyFailure?.code ?? null;
    await withUser(userId, async (tx) => {
      await tx`
        update private.automation_state set
          checked_at = now(), last_code = null, last_message = null,
          paused = false, failing_since = null, failure_notified = false`;
      if (reached)
        await tx`
          update private.automation_state set
            plan_power = ${Number(plan.powerRate)},
            plan_stop = ${Number(plan.stopSOC)},
            plan_slots = ${describePlan(plan)},
            inverter_checked_at = case when ${verified} then now() end,
            applied_at = case when ${applied} then now() else applied_at end`;
      if (
        happyBookings !== state.happy_bookings ||
        happyCode !== state.happy_charge_code
      )
        await tx`
          update private.automation_state set
            happy_bookings = ${happyBookings},
            happy_charge_code = ${happyCode}`;
      // Once per problem, not every 5 minutes while it lasts. Charging
      // carries on with the happy hours last loaded.
      if (happyFailure && happyCode !== state.happy_charge_code)
        await audit(tx, req, userId, "automation_run", {
          result: "happy_hours_failed",
          trigger,
          code: happyFailure.code,
          message: happyFailure.message,
        });
      // Changes to the inverter always go in the audit log, and a check that
      // ends a run of failures says so. added/ended/removed say what changed,
      // compared with what the inverter had.
      if (applied)
        await audit(tx, req, userId, "automation_run", {
          result: "applied",
          trigger,
          powerRate: plan.powerRate,
          stopSOC: plan.stopSOC,
          slots: describePlan(plan),
          skipped: plan.skipped,
          ...(happyHours !== "" && { happyHours }),
          ...diffPlan(replaced, describePlan(plan)),
        });
      // notify: "stopped working" was sent, so "working again" is too. A
      // change to the inverter says it's working already, so then this is
      // only logged if it's needed for the notification.
      if (state.last_code && (!applied || state.failure_notified))
        await audit(tx, req, userId, "automation_run", {
          result: "recovered",
          trigger,
          notify: state.failure_notified,
        });
    });
    return {
      outcome: { result: applied ? "applied" : "unchanged", plan },
      paused: false,
    };
  } catch (err) {
    const failure =
      err instanceof AutomationError
        ? err
        : new AutomationError("internal", "Something went wrong on our side");
    // Only codes, call names and messages, never the error object; the user
    // id is shortened. An Octopus message is its own error text and code
    // (e.g. KT-CT-4340), with nothing about the account.
    console.error(
      `automation failed for ${userId.slice(0, 8)}:`,
      err instanceof AutomationError
        ? err.call
          ? `${err.code} in ${err.call}${err.call.startsWith("octopus") ? ` (${err.message})` : ""}`
          : err.code
        : err instanceof Error
          ? err.message
          : "unknown error",
    );
    // Growatt or Octopus not answering usually sorts itself out by the next
    // check, so the schedule only sends a notification straight away when
    // the user has to do something (a refused login), and otherwise once
    // it's lasted FAILURE_NOTIFY_AFTER_MS. notify: this entry is sent.
    const isNew = state.last_code !== failure.code;
    const notifyNow = isNew && failure.pause && trigger === "schedule";
    const since = state.failing_since ?? new Date();
    const lasting =
      !state.failure_notified &&
      !notifyNow &&
      trigger === "schedule" &&
      Date.now() - since.getTime() >= FAILURE_NOTIFY_AFTER_MS;
    await withUser(userId, async (tx) => {
      // The inverter may be half-written, so the next check reads it.
      await tx`
        update private.automation_state set
          checked_at = now(), last_code = ${failure.code},
          last_message = ${failure.message}, paused = ${failure.pause},
          inverter_checked_at = null,
          failing_since = coalesce(failing_since, now()),
          failure_notified = failure_notified or ${notifyNow || lasting}`;
      // Once per problem, not every 5 minutes while it lasts.
      if (isNew)
        await audit(tx, req, userId, "automation_run", {
          result: "failed",
          trigger,
          code: failure.code,
          message: failure.message,
          paused: failure.pause,
          notify: notifyNow,
        });
      if (lasting)
        await audit(tx, req, userId, "automation_run", {
          result: "still_failing",
          trigger,
          code: failure.code,
          message: failure.message,
          since: toUkClock(since),
        });
    });
    return { outcome: { result: "failed", plan: null }, paused: failure.pause };
  }
};

const isPercent = (n: number) => Number.isInteger(n) && n >= 1 && n <= 100;

// Export every day: after Growatt's nightly reset, reads the export times and
// writes the kept ones (last applied on the dashboard) back if they differ.
// Just turned on (nothing checked yet): keeps what's on the inverter instead,
// or puts the kept ones back if it's empty. Changes go in the audit log, and a
// failure once a day. A failed check is tried again 5 minutes later, except a
// refused login, which waits for the next reset so the account can't get
// locked.
const restoreExport = async (
  userId: string,
  state: AutomationStateRow,
  req: VercelRequest | null,
  deadline: number,
): Promise<AutomationResult> => {
  const day = resetDay();
  const isFirst = state.export_restored_on === null;
  const [plan, growatt] = await Promise.all([
    withUser(userId, readKeptExport),
    loadGrowatt(userId, deadline),
  ]);
  const markDone = (tx: Tx) =>
    tx`update private.automation_state set export_restored_on = ${day}::date`;
  if (!growatt || (!plan && !isFirst)) {
    await withUser(userId, markDone);
    return "unchanged";
  }
  try {
    const { client, serial } = growatt;
    await logIn(client);
    const current = await onInverter(() =>
      client.fetchDischargePeriods(serial),
    );
    const found = describePeriods(current);
    if (
      isFirst &&
      found !== "" &&
      isPercent(current.powerRate) &&
      isPercent(current.stopSOC)
    ) {
      await withUser(userId, async (tx) => {
        await tx`
          update private.user_settings set
            keep_export_power = ${current.powerRate},
            keep_export_stop = ${current.stopSOC}, keep_export_slots = ${found}
          where keep_export`;
        await markDone(tx);
      });
      return "unchanged";
    }
    const wrote =
      plan !== null &&
      describePlan(plan) !== "" &&
      !planMatches(plan, current) &&
      (await onInverter(async () => {
        await client.setDischargePeriods(
          serial,
          plan.powerRate,
          plan.stopSOC,
          ...plan.slots,
        );
        return true;
      }));
    await withUser(userId, async (tx) => {
      await markDone(tx);
      if (wrote)
        await audit(tx, req, userId, "export_restored", {
          ok: true,
          powerRate: Number(plan.powerRate),
          stopSOC: Number(plan.stopSOC),
          slots: describePlan(plan),
        });
    });
    return wrote ? "applied" : "unchanged";
  } catch (err) {
    const failure =
      err instanceof AutomationError
        ? err
        : new AutomationError("internal", "Something went wrong on our side");
    console.error(
      `export restore failed for ${userId.slice(0, 8)}:`,
      failure.code,
    );
    await withUser(userId, async (tx) => {
      if (failure.pause) await markDone(tx);
      if (state.export_failed_on === day) return;
      await tx`
        update private.automation_state set export_failed_on = ${day}::date`;
      await audit(tx, req, userId, "export_restored", {
        ok: false,
        code: failure.code,
        message: failure.message,
      });
    });
    return "failed";
  }
};

// True when an Export until battery % slot is waiting to be turned off. Read
// before the lease, so users with nothing to do don't get a state row.
const hasOneOff = async (userId: string) => {
  const rows = await withUser(
    userId,
    (tx) => tx`
      select from private.automation_state where one_off_until is not null`,
  );
  return rows.length > 0;
};

// The booked happy hours that haven't ended, for the export before one while
// it runs; null when they can't be loaded (automatic charging's check reports
// that).
const currentHappyBlocks = async (
  octopus: LoadOctopus,
): Promise<HappyBlock[] | null> => {
  const calls = await octopus();
  if (!calls) return null;
  try {
    return happyHourBlocks(await calls.bookings());
  } catch {
    return null;
  }
};

// Whether an export should hold off for the car: Intelligent Octopus has
// charging planned, or, with Pause exports while the car is plugged in on,
// Octopus says the car is plugged in. Throws if the slots can't be loaded.
const isCarInTheWay = async (calls: OctopusCalls, settings: Settings) =>
  isCarPluggedIn(
    await calls.dispatches(),
    settings.pauseExportsForCar ? (await calls.devices()).carState : null,
  );

// isCarInTheWay, but false without Octopus or when the slots can't be loaded
// (automatic charging's check reports that).
const isCarInTheWayNow = async (octopus: LoadOctopus, settings: Settings) => {
  const calls = await octopus();
  if (!calls) return false;
  try {
    return await isCarInTheWay(calls, settings);
  } catch {
    return false;
  }
};

// True when the export running now is the one before a happy hour (it has
// export times to put back) and that happy hour is no longer booked: cancelled
// or moved. blocks: from currentHappyBlocks; if they couldn't be loaded, the
// export carries on.
const isHappyHourGone = (
  state: AutomationStateRow,
  blocks: HappyBlock[] | null,
) => {
  const start = state.happy_export_for;
  if (state.one_off_restore_slots === null || !start || !blocks) return false;
  return !blocks.some((block) => block.start.getTime() === start.getTime());
};

// Export until battery %, once its slot has ended: turns the export times off
// (keeping the power and stop), but only if the inverter still shows exactly
// that slot; otherwise they were changed since, and are left alone. For the
// export before a happy hour, it puts the user's own export times back
// instead (one_off_restore_*). Once
// Growatt's nightly reset has passed, it has cleared them anyway. A failure is
// tried again next check and logged once; a refused login isn't retried, so
// the account can't get locked, and the reset clears the slot instead.
// stop: why it's stopping early, null once it has ended. cancelled: its happy
// hour is no longer booked; that happy hour is forgotten too, so booking it
// again gets a new export. car: the car was plugged in (one_off_auto only);
// the happy hour stays done, so it isn't started again. target: the battery
// is near the export's stop level (readExportStop), which gives the login
// to use and the level read.
// blocks: the happy hours booked now (currentHappyBlocks), null if unknown.
// Export times during today's ones aren't put back either: the happy hour may
// have moved, or another been booked, since the export started.
// paused: that login was refused, so nothing else should try it this check.
const endOneOff = async (
  userId: string,
  state: AutomationStateRow,
  blocks: HappyBlock[] | null,
  req: VercelRequest | null,
  deadline: number,
  stop: "cancelled" | "car" | "target" | null = null,
  reached: { growatt: Growatt; soc: number } | null = null,
): Promise<{ result: AutomationResult; paused: boolean }> => {
  const forget = async (tx: Tx) => {
    await tx`
      update private.automation_state
      set one_off_until = null, one_off_slot = null, one_off_failed = false,
        one_off_restore_power = null, one_off_restore_stop = null,
        one_off_restore_slots = null, happy_export_target = null,
        one_off_auto = false`;
    if (stop === "cancelled")
      await tx`update private.automation_state set happy_export_for = null`;
  };
  const until = state.one_off_until;
  const saved = state.one_off_restore_slots;
  const today = ukDay(new Date());
  const restore =
    saved === null || !blocks
      ? saved
      : blocks
          .filter((b) => ukDay(b.start) === today)
          .reduce((slots, b) => slotsToRestore(slots, b), saved);
  const growatt = reached?.growatt ?? (await loadGrowatt(userId, deadline));
  if (!until || !growatt || resetDay() >= ukDay(until)) {
    await withUser(userId, forget);
    return { result: "unchanged", paused: false };
  }
  try {
    const { client, serial } = growatt;
    if (!reached) await logIn(client);
    const removed = await onInverter(async () => {
      const current = await client.fetchDischargePeriods(serial);
      if (describePeriods(current) !== state.one_off_slot) return false;
      if (restore !== null) {
        const pick = (saved: number | null, found: number) =>
          saved !== null && isPercent(saved) ? saved : found;
        const plan = keptPlan(
          pick(state.one_off_restore_power, current.powerRate),
          pick(state.one_off_restore_stop, current.stopSOC),
          restore,
        );
        await client.setDischargePeriods(
          serial,
          plan.powerRate,
          plan.stopSOC,
          ...plan.slots,
        );
      } else
        await client.setDischargePeriods(
          serial,
          String(current.powerRate),
          String(current.stopSOC),
          null,
        );
      return true;
    });
    await withUser(userId, async (tx) => {
      await forget(tx);
      await audit(tx, req, userId, "one_off_ended", {
        ok: true,
        removed,
        ...(removed && restore && { restored: restore }),
        ...(stop === "cancelled" && { cancelled: true }),
        ...(stop === "car" && { carPluggedIn: true }),
        ...(stop === "target" &&
          reached && {
            reachedStop: true,
            soc: reached.soc,
            ...(state.happy_export_target !== null && { happyHour: true }),
          }),
      });
    });
    return { result: removed ? "applied" : "unchanged", paused: false };
  } catch (err) {
    const failure =
      err instanceof AutomationError
        ? err
        : new AutomationError("internal", "Something went wrong on our side");
    console.error(
      `one-off turn-off failed for ${userId.slice(0, 8)}:`,
      failure.code,
    );
    await withUser(userId, async (tx) => {
      if (failure.pause) await forget(tx);
      if (state.one_off_failed) return;
      if (!failure.pause)
        await tx`update private.automation_state set one_off_failed = true`;
      await audit(tx, req, userId, "one_off_ended", {
        ok: false,
        code: failure.code,
        message: failure.message,
      });
    });
    return { result: "failed", paused: failure.pause };
  }
};

// Automatic export: tonight's Export until battery %, from the battery level
// now. Skipped if a one-off export is still running, the car is plugged in
// (Intelligent Octopus has charging planned), the battery is below the
// minimum, or the export would be too short; every run and skip goes in the
// audit log, and marks tonight done. A failure is kept and tried again next
// check (giveUpAutomaticExport logs it once it's too late); a refused login or
// missing details aren't retried, so the account can't get locked.
// paused: that login was refused, so nothing else should try it this check.
const runAutomaticExport = async (
  userId: string,
  settings: Settings,
  state: AutomationStateRow,
  octopus: LoadOctopus,
  req: VercelRequest | null,
  deadline: number,
): Promise<{ result: AutomationResult; paused: boolean }> => {
  const { at, powerRate, stopSOC, minSOC } = settings.automaticExport;
  const { batteryKwh, maxDischargeKw } = settings;
  const markDone = (tx: Tx) => tx`
    update private.automation_state set
      automatic_export_on = ${ukDay(new Date())}::date,
      automatic_export_code = null, automatic_export_message = null`;
  const log = (
    tx: Tx,
    result: AutomaticExportResult,
    details: Record<string, string | number | boolean | null> = {},
  ) =>
    audit(tx, req, userId, "automatic_export_run", { result, at, ...details });
  const skip = async (
    result: AutomaticExportResult,
    details: Record<string, string | number | boolean | null> = {},
  ) => {
    await withUser(userId, async (tx) => {
      await markDone(tx);
      await log(tx, result, details);
    });
    return { result: "unchanged" as const, paused: false };
  };
  try {
    if (state.one_off_until && state.one_off_until.getTime() > Date.now())
      return await skip("busy", { slot: state.one_off_slot });
    const [calls, growatt] = await Promise.all([
      octopus(),
      loadGrowatt(userId, deadline),
    ]);
    if (!growatt || batteryKwh === null || maxDischargeKw === null)
      throw new AutomationError(
        "not_set_up",
        "Your Growatt or battery details are missing",
      );
    // Without Octopus there's no way to tell, so it exports anyway.
    if (calls && (await isCarInTheWay(calls, settings)))
      return await skip("car_plugged_in");
    const { client, serial } = growatt;
    await logIn(client);
    const soc = await onInverter(() => client.fetchBatterySoc(serial));
    if (soc < minSOC) return await skip("low_battery", { soc, minSOC });
    const plan = planExportUntil({
      soc,
      powerRate,
      stopSOC,
      batteryKwh,
      maxDischargeKw,
    });
    if (plan.kind === "already") return await skip("already", { soc, stopSOC });
    if (plan.kind === "tooLate") return await skip("too_late", { soc });
    if (plan.minutes < MIN_EXPORT_MIN)
      return await skip("too_short", { soc, minutes: plan.minutes });
    const slot = { start: plan.start, end: plan.end };
    await onInverter(() =>
      client.setDischargePeriods(
        serial,
        String(powerRate),
        String(stopSOC),
        toSlotParam(slot),
      ),
    );
    await withUser(userId, async (tx) => {
      // The check turns the slot off once it ends, as for the dashboard's,
      // or sooner if the car is plugged in.
      await startOneOff(tx, userId, slot);
      await tx`update private.automation_state set one_off_auto = true`;
      await markDone(tx);
      await log(tx, "exported", {
        soc,
        slot: `${slot.start}-${slot.end}`,
        powerRate,
        stopSOC,
        capped: plan.capped,
      });
    });
    return { result: "applied", paused: false };
  } catch (err) {
    const failure =
      err instanceof AutomationError
        ? err
        : new AutomationError("internal", "Something went wrong on our side");
    console.error(
      `automatic export failed for ${userId.slice(0, 8)}:`,
      failure.code,
    );
    await withUser(userId, async (tx) => {
      if (failure.pause || failure.code === "not_set_up") {
        await markDone(tx);
        await log(tx, "failed", {
          code: failure.code,
          message: failure.message,
          paused: failure.pause,
        });
      } else
        await tx`
          update private.automation_state set
            automatic_export_code = ${failure.code},
            automatic_export_message = ${failure.message.slice(0, 300)}`;
    });
    return { result: "failed", paused: failure.pause };
  }
};

// Automatic export, once it's too late to start tonight's: marks tonight done
// and logs why the last try failed, or that no check got to it.
const giveUpAutomaticExport = (
  userId: string,
  settings: Settings,
  state: AutomationStateRow,
  req: VercelRequest | null,
) =>
  withUser(userId, async (tx) => {
    await tx`
      update private.automation_state set
        automatic_export_on = ${ukDay(new Date())}::date,
        automatic_export_code = null, automatic_export_message = null`;
    await audit(tx, req, userId, "automatic_export_run", {
      result: "failed",
      at: settings.automaticExport.at,
      code: state.automatic_export_code ?? "not_started",
      message:
        state.automatic_export_message ?? "It couldn't be started in time",
    });
  });

// Export before happy hours: before the next booked happy hour (on its
// day, once it's close enough), exports the battery down to what the happy
// hour can charge back, ending the minute before it starts. The first check
// reads the battery every READ_GAP_MIN (isReadTurn), works out the start
// from it, and writes the slot once it starts before the next read, so it's
// set from a recent level: the home uses the battery in the meantime, which
// moves the start later. Skipped like
// Automatic export: a one-off export is still running, the car is plugged in,
// the battery is below the minimum, or the export would be too short. Every
// run and skip goes in the audit log and marks that happy hour done. A
// failure is logged once and tried again next check, until it's too late; a
// refused login or missing details aren't retried. Once the slot ends,
// endOneOff puts the user's own export times back, without any during the
// happy hour. paused: that login was refused.
const runHappyExport = async (
  userId: string,
  settings: Settings,
  state: AutomationStateRow,
  octopus: LoadOctopus,
  req: VercelRequest | null,
  deadline: number,
): Promise<{ result: AutomationResult; paused: boolean }> => {
  const unchanged = { result: "unchanged" as const, paused: false };
  const happy = settings.happyHours;
  const { batteryKwh, maxDischargeKw } = settings;
  if (batteryKwh === null || maxDischargeKw === null) return unchanged;
  const calls = await octopus();
  if (!calls) return unchanged;
  let block: HappyBlock | undefined;
  try {
    block = happyHourBlocks(await calls.bookings()).at(0);
  } catch {
    // Automatic charging's check reports it.
    return unchanged;
  }
  // Only the next one, once the one before it has ended, and once each.
  if (
    !block ||
    block.start.getTime() <= Date.now() ||
    state.happy_export_for?.getTime() === block.start.getTime()
  )
    return unchanged;
  const input: HappyExportInput = {
    chargePowerRate: happy.chargePowerRate,
    chargeStopSOC: happy.chargeStopSOC,
    exportPowerRate: happy.exportPowerRate,
    exportStopSOC: happy.exportStopSOC,
    batteryKwh,
    maxDischargeKw,
  };
  const status = happyExportStatus(block, input);
  if (status === "wait") return unchanged;
  const happyHour = `${toUkClock(block.start)}-${toUkClock(block.end)}`;
  const start = block.start;
  const markDone = (tx: Tx) => tx`
    update private.automation_state set
      happy_export_for = ${start}, happy_export_code = null`;
  const log = (
    tx: Tx,
    result: AutomaticExportResult,
    details: Record<string, string | number | boolean | null> = {},
  ) =>
    audit(tx, req, userId, "happy_export_run", {
      result,
      happyHour,
      ...details,
    });
  const skip = async (
    result: AutomaticExportResult,
    details: Record<string, string | number | boolean | null> = {},
  ) => {
    await withUser(userId, async (tx) => {
      await markDone(tx);
      await log(tx, result, details);
    });
    return unchanged;
  };
  if (status === "late") return skip("too_late");
  // The battery is read every other check, to halve the Growatt logins.
  if (!isReadTurn()) return unchanged;
  const target = exportTarget(input, block);
  try {
    if (state.one_off_until && state.one_off_until.getTime() > Date.now())
      return await skip("busy", { slot: state.one_off_slot });
    if (await isCarInTheWay(calls, settings))
      return await skip("car_plugged_in");
    const growatt = await loadGrowatt(userId, deadline);
    if (!growatt)
      throw new AutomationError(
        "not_set_up",
        "Your Growatt details are missing",
      );
    const { client, serial } = growatt;
    await logIn(client);
    const soc = await onInverter(() => client.fetchBatterySoc(serial));
    if (soc < happy.exportMinSOC)
      return await skip("low_battery", { soc, minSOC: happy.exportMinSOC });
    const plan = planExportBefore(
      {
        soc,
        powerRate: happy.exportPowerRate,
        stopSOC: target,
        batteryKwh,
        maxDischargeKw,
      },
      block.start,
    );
    if (plan.kind === "already")
      return await skip("already", { soc, stopSOC: target });
    if (plan.kind === "tooLate") return await skip("too_late", { soc });
    if (plan.minutes < MIN_EXPORT_MIN)
      return await skip("too_short", { soc, minutes: plan.minutes });
    const slot = { start: plan.start, end: plan.end };
    // It starts after the next read: read again then. The home uses the
    // battery meanwhile, so the start usually moves later.
    if (!isNearStart(exportStartAt(block, plan.start))) {
      if (state.happy_export_code)
        await withUser(
          userId,
          (tx) =>
            tx`update private.automation_state set happy_export_code = null`,
        );
      return unchanged;
    }
    const current = await onInverter(() =>
      client.fetchDischargePeriods(serial),
    );
    const restore = slotsToRestore(describePeriods(current), block);
    await onInverter(() =>
      client.setDischargePeriods(
        serial,
        String(happy.exportPowerRate),
        String(target),
        toSlotParam(slot),
      ),
    );
    await withUser(userId, async (tx) => {
      // The check turns the slot off once it ends, putting these back.
      await startOneOff(tx, userId, slot);
      await tx`
        update private.automation_state set
          one_off_restore_power = ${current.powerRate},
          one_off_restore_stop = ${current.stopSOC},
          one_off_restore_slots = ${restore},
          happy_export_target = ${target}, one_off_auto = true`;
      await markDone(tx);
      await log(tx, "exported", {
        soc,
        slot: `${slot.start}-${slot.end}`,
        powerRate: happy.exportPowerRate,
        stopSOC: target,
        capped: plan.capped,
      });
    });
    return { result: "applied", paused: false };
  } catch (err) {
    const failure =
      err instanceof AutomationError
        ? err
        : new AutomationError("internal", "Something went wrong on our side");
    console.error(
      `happy hour export failed for ${userId.slice(0, 8)}:`,
      failure.code,
    );
    const giveUp = failure.pause || failure.code === "not_set_up";
    await withUser(userId, async (tx) => {
      if (giveUp) await markDone(tx);
      else if (state.happy_export_code !== failure.code)
        await tx`
          update private.automation_state
          set happy_export_code = ${failure.code}`;
      else return;
      await log(tx, "failed", {
        code: failure.code,
        message: failure.message,
        paused: failure.pause,
        retrying: !giveUp,
      });
    });
    return { result: "failed", paused: failure.pause };
  }
};

// The level at which an export at powerRate down to stopSOC is ended, with
// minutesLeft in its slot (endEarlyLevel). Without the battery details, the
// stop level plus MARGIN.
const endExportAt = (
  settings: Settings,
  stopSOC: number,
  powerRate: number,
  minutesLeft: number,
) => {
  const { batteryKwh, maxDischargeKw } = settings;
  return batteryKwh === null || maxDischargeKw === null
    ? stopSOC + MARGIN
    : endEarlyLevel(
        stopSOC,
        { exportPowerRate: powerRate, batteryKwh, maxDischargeKw },
        minutesLeft,
      );
};

// While a one-off export runs: reads the battery, and gives the login and the
// level once it's close enough to the export's stop level that it could reach
// it before the next read and before the slot ends (endExportAt). In Grid
// First the home then runs on the grid until the slot ends, so the check ends
// it early (endOneOff) and the inverter goes back to Load First, where the
// home runs on the battery. The stop level and power: the export before a
// happy hour's (happy_export_target; null once its reads have stopped),
// Automatic export's settings (one_off_auto), or for the dashboard's Export
// until battery %, Growatt's copy of the export settings, if it still shows
// that slot. A failed read carries on; the happy hour's is logged once.
// paused: the login was refused, so the reads stop for this export and the
// account can't get locked: the happy hour's keeps its times to put back,
// any other is forgotten (the nightly reset clears it), as endOneOff does.
const readExportStop = async (
  userId: string,
  settings: Settings,
  state: AutomationStateRow,
  req: VercelRequest | null,
  deadline: number,
): Promise<{
  reached: { growatt: Growatt; soc: number } | null;
  paused: boolean;
}> => {
  const none = { reached: null, paused: false };
  const isHappy = state.one_off_restore_slots !== null;
  const happyTarget = state.happy_export_target;
  if (isHappy && happyTarget === null) return none;
  const growatt = await loadGrowatt(userId, deadline);
  if (!growatt) return none;
  try {
    const { client, serial } = growatt;
    await logIn(client);
    let stop: { stopSOC: number; powerRate: number };
    if (happyTarget !== null)
      stop = {
        stopSOC: happyTarget,
        powerRate: settings.happyHours.exportPowerRate,
      };
    else if (state.one_off_auto) stop = settings.automaticExport;
    else {
      const { discharge } = await onInverter(() =>
        client.fetchStoredSettings(serial),
      );
      if (
        describePeriods(discharge) !== state.one_off_slot ||
        !isPercent(discharge.stopSOC) ||
        !isPercent(discharge.powerRate)
      )
        return none;
      stop = discharge;
    }
    const soc = await onInverter(() => client.fetchBatterySoc(serial));
    const minutesLeft =
      ((state.one_off_until?.getTime() ?? 0) - Date.now()) / 60_000;
    return soc <=
      endExportAt(settings, stop.stopSOC, stop.powerRate, minutesLeft)
      ? { reached: { growatt, soc }, paused: false }
      : none;
  } catch (err) {
    const failure =
      err instanceof AutomationError
        ? err
        : new AutomationError("internal", "Something went wrong on our side");
    console.error(
      `export read failed for ${userId.slice(0, 8)}:`,
      failure.code,
    );
    await withUser(userId, async (tx) => {
      if (!isHappy) {
        if (!failure.pause) return;
        await tx`
          update private.automation_state
          set one_off_until = null, one_off_slot = null, one_off_failed = false,
            one_off_auto = false`;
        await audit(tx, req, userId, "one_off_ended", {
          ok: false,
          code: failure.code,
          message: failure.message,
        });
        return;
      }
      if (failure.pause)
        await tx`
          update private.automation_state set happy_export_target = null`;
      if (state.happy_export_code === failure.code) return;
      await tx`
        update private.automation_state
        set happy_export_code = ${failure.code}`;
      await audit(tx, req, userId, "happy_export_run", {
        result: "failed",
        code: failure.code,
        message: failure.message,
        paused: failure.pause,
        retrying: !failure.pause,
      });
    });
    return { reached: null, paused: failure.pause };
  }
};

// Export every day: during one of the user's own export times (UK time),
// reads the battery, and once it's close enough to the stop level that it
// could reach it before the next read and before that time ends
// (endExportAt), writes the times back without it. The inverter goes back to
// Load First, so the home runs on the battery, not the grid. Growatt's 23:30
// reset and the restore after it bring that time back the next day. Only if
// the inverter still has exactly the kept times; otherwise they were changed
// since, and are left alone. Each time ends early once a day: the audit log
// says whether it already has, or its login was refused (then it isn't tried
// again, so the account can't get locked). Other failures are tried again at
// the next read. paused: that login was refused.
const endDailyExportEarly = async (
  userId: string,
  settings: Settings,
  req: VercelRequest | null,
  deadline: number,
): Promise<{ result: AutomationResult; paused: boolean }> => {
  const unchanged = { result: "unchanged" as const, paused: false };
  const plan = await withUser(userId, readKeptExport);
  if (!plan) return unchanged;
  const now = new Date();
  const nowMin = toUkMinutes(now);
  const minutesOf = (clock: string) =>
    Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));
  const slots = describePlan(plan).split(", ").filter(Boolean);
  const slot = slots.find(
    (s) => minutesOf(s.slice(0, 5)) <= nowMin && nowMin < minutesOf(s.slice(6)),
  );
  if (!slot) return unchanged;
  const startedAt = new Date(
    now.getTime() - (nowMin - minutesOf(slot.slice(0, 5))) * 60_000,
  );
  const done = await withUser(
    userId,
    (tx) => tx`
      select from private.audit_log
      where action = 'export_ended_early' and details->>'slot' = ${slot}
        and created_at >= ${startedAt}`,
  );
  if (done.length > 0) return unchanged;
  const growatt = await loadGrowatt(userId, deadline);
  if (!growatt) return unchanged;
  const stopSOC = Number(plan.stopSOC);
  try {
    const { client, serial } = growatt;
    await logIn(client);
    const soc = await onInverter(() => client.fetchBatterySoc(serial));
    const minutesLeft = minutesOf(slot.slice(6)) - nowMin;
    if (
      soc > endExportAt(settings, stopSOC, Number(plan.powerRate), minutesLeft)
    )
      return unchanged;
    const current = await onInverter(() =>
      client.fetchDischargePeriods(serial),
    );
    if (!planMatches(plan, current)) return unchanged;
    const rest = keptPlan(
      Number(plan.powerRate),
      stopSOC,
      slots.filter((s) => s !== slot).join(", "),
    );
    await onInverter(() =>
      rest.slots[0]
        ? client.setDischargePeriods(
            serial,
            rest.powerRate,
            rest.stopSOC,
            ...rest.slots,
          )
        : client.setDischargePeriods(
            serial,
            rest.powerRate,
            rest.stopSOC,
            null,
          ),
    );
    await withUser(userId, (tx) =>
      audit(tx, req, userId, "export_ended_early", {
        ok: true,
        slot,
        soc,
        stopSOC,
      }),
    );
    return { result: "applied", paused: false };
  } catch (err) {
    const failure =
      err instanceof AutomationError
        ? err
        : new AutomationError("internal", "Something went wrong on our side");
    console.error(
      `export end-early failed for ${userId.slice(0, 8)}:`,
      failure.code,
    );
    if (failure.pause)
      await withUser(userId, (tx) =>
        audit(tx, req, userId, "export_ended_early", {
          ok: false,
          slot,
          code: failure.code,
          message: failure.message,
        }),
      );
    return { result: "failed", paused: failure.pause };
  }
};

// While the export before a happy hour runs: if part of that happy hour was
// cancelled (back-to-back bookings, one of them gone), it can charge back
// less, so the export's stop level goes up to match. Growatt stops exporting
// there by itself, even if the battery is already below it. If the export
// times were changed since, they're left alone. A failure is tried again
// next check and logged once. blocks: the happy hours booked now
// (currentHappyBlocks), null if unknown. paused: that login was refused.
const raiseHappyExportStop = async (
  userId: string,
  settings: Settings,
  state: AutomationStateRow,
  blocks: HappyBlock[] | null,
  req: VercelRequest | null,
  deadline: number,
): Promise<{ result: AutomationResult; paused: boolean }> => {
  const unchanged = { result: "unchanged" as const, paused: false };
  const start = state.happy_export_for;
  const was = state.happy_export_target;
  const slot = state.one_off_slot;
  const { batteryKwh, maxDischargeKw, happyHours: happy } = settings;
  if (
    !start ||
    was === null ||
    slot === null ||
    batteryKwh === null ||
    maxDischargeKw === null ||
    !blocks
  )
    return unchanged;
  const block = blocks.find((b) => b.start.getTime() === start.getTime());
  // Gone altogether: isHappyHourGone stops the export instead.
  if (!block) return unchanged;
  const target = exportTarget(
    {
      chargePowerRate: happy.chargePowerRate,
      chargeStopSOC: happy.chargeStopSOC,
      exportPowerRate: happy.exportPowerRate,
      exportStopSOC: happy.exportStopSOC,
      batteryKwh,
      maxDischargeKw,
    },
    block,
  );
  if (target <= was) return unchanged;
  const happyHour = `${toUkClock(block.start)}-${toUkClock(block.end)}`;
  try {
    const growatt = await loadGrowatt(userId, deadline);
    if (!growatt) return unchanged;
    const { client, serial } = growatt;
    await logIn(client);
    const raised = await onInverter(async () => {
      const current = await client.fetchDischargePeriods(serial);
      if (describePeriods(current) !== slot) return false;
      const plan = keptPlan(current.powerRate, target, slot);
      await client.setDischargePeriods(
        serial,
        plan.powerRate,
        plan.stopSOC,
        ...plan.slots,
      );
      return true;
    });
    await withUser(userId, async (tx) => {
      // Not raised: the times were changed, so stop checking this one.
      await tx`
        update private.automation_state set
          happy_export_target = ${target}, happy_export_code = null`;
      if (raised)
        await audit(tx, req, userId, "happy_export_run", {
          result: "shortened",
          happyHour,
          stopSOC: target,
          previousStopSOC: was,
        });
    });
    return raised ? { result: "applied", paused: false } : unchanged;
  } catch (err) {
    const failure =
      err instanceof AutomationError
        ? err
        : new AutomationError("internal", "Something went wrong on our side");
    console.error(
      `happy hour export raise failed for ${userId.slice(0, 8)}:`,
      failure.code,
    );
    await withUser(userId, async (tx) => {
      // A refused login isn't tried again, so the account can't get locked.
      if (failure.pause)
        await tx`
          update private.automation_state set happy_export_target = ${target}`;
      if (state.happy_export_code === failure.code) return;
      await tx`
        update private.automation_state
        set happy_export_code = ${failure.code}`;
      await audit(tx, req, userId, "happy_export_run", {
        result: "failed",
        happyHour,
        code: failure.code,
        message: failure.message,
        paused: failure.pause,
        retrying: !failure.pause,
      });
    });
    return { result: "failed", paused: failure.pause };
  }
};

// Last night's charging, for the activity log and the morning notification:
// the battery level now (null if it couldn't be read), the user's window, the
// other times the battery was set to charge since 18:00 yesterday
// (slotsThatRan), how many of automatic charging's checks failed, and whether
// it's still failing (problem: its message; paused: until the login is
// updated). Written once a day; never throws.
const writeChargingSummary = async (
  userId: string,
  settings: Settings,
  deadline: number,
) => {
  let soc: number | null = null;
  try {
    const growatt = await loadGrowatt(userId, deadline);
    if (growatt) {
      await logIn(growatt.client);
      soc = await onInverter(() =>
        growatt.client.fetchBatterySoc(growatt.serial),
      );
    }
  } catch {
    // Said in the summary instead.
  }
  const window = settings.windowEnabled
    ? `${settings.chargeStart}-${settings.chargeEnd}`
    : null;
  await withUser(userId, async (tx) => {
    // The night's checks, after the last change before it: that's what the
    // inverter had at 18:00.
    const rows = await tx<
      {
        result: string | null;
        slots: string | null;
        at: Date;
        before_night: boolean;
      }[]
    >`
      with night as (
        select (((now() at time zone 'Europe/London')::date - 1)
          + time '18:00') at time zone 'Europe/London' as start
      )
      (select details->>'result' as result, details->>'slots' as slots,
          created_at as at, true as before_night
        from private.audit_log, night
        where action = 'automation_run' and details->>'result' = 'applied'
          and created_at < night.start
        order by created_at desc limit 1)
      union all
      (select details->>'result', details->>'slots', created_at, false
        from private.audit_log, night
        where action = 'automation_run' and created_at >= night.start)
      order by at`;
    const failures = rows.filter(
      (r) => !r.before_night && r.result === "failed",
    ).length;
    const plans = rows.flatMap((r) =>
      r.result === "applied" && r.slots !== null
        ? [{ at: r.at, slots: r.slots, beforeNight: r.before_night }]
        : [],
    );
    const [state] = await tx<
      {
        last_code: string | null;
        last_message: string | null;
        paused: boolean;
      }[]
    >`select last_code, last_message, paused from private.automation_state`;
    const failing = state.last_code !== null;
    await tx`
      update private.automation_state
      set summary_on = ${ukDay(new Date())}::date`;
    await audit(tx, null, userId, "charging_summary", {
      soc,
      window,
      slots: slotsThatRan(plans, window) || null,
      failures,
      problem: failing ? (state.last_message ?? "Something went wrong") : null,
      paused: failing && state.paused,
    });
  });
};

// Runs whichever of automatic charging (with happy hours), the export before
// a happy hour, Export every day and Automatic export the user has on, and
// turns off an ended Export until battery % slot, holding
// the lease so only one check talks to their inverter at a time.
const check = async (
  userId: string,
  trigger: AutomationTrigger,
  req: VercelRequest | null,
  deadline: number,
): Promise<AutomationOutcome> => {
  const settings = await withUser(userId, readSettings);
  const { automationEnabled, exportEveryDay, automaticExport, happyHours } =
    settings;
  // A one-off is only turned off, and Automatic export only run, by the
  // schedule: Sync now's reply is about automatic charging.
  const scheduled = trigger === "schedule";
  const exportStatus =
    scheduled && automaticExport.enabled
      ? automaticExportStatus(automaticExport.at)
      : "wait";
  if (
    !automationEnabled &&
    !exportEveryDay &&
    exportStatus === "wait" &&
    !(scheduled && (await hasOneOff(userId)))
  )
    return { result: "skipped", plan: null };
  const state = await takeLease(userId);
  if (!state) return { result: "busy", plan: null };
  try {
    // Sync now runs even when paused: the user may have fixed the login elsewhere.
    if (state.paused && trigger === "schedule")
      return { result: "paused", plan: null };

    // Loaded when a part first needs Octopus, then shared.
    const octopus = once(async () => {
      const saved = await loadOctopus(userId);
      return saved && octopusCalls(saved.apiKey, saved.account);
    });
    let outcome: AutomationOutcome = { result: "unchanged", plan: null };
    // One inverter write per check (each takes 20–30s of the function's 60),
    // and no second go at a login that was just refused.
    let canWrite = true;
    // While the export before a happy hour runs, the happy hours booked now,
    // read once for ending, stopping or shortening it.
    const blocks =
      scheduled &&
      state.one_off_until !== null &&
      state.one_off_restore_slots !== null
        ? await currentHappyBlocks(octopus)
        : null;
    const oneOffEnded =
      scheduled &&
      state.one_off_until !== null &&
      state.one_off_until.getTime() <= Date.now();
    const cancelled =
      scheduled &&
      !oneOffEnded &&
      state.one_off_until !== null &&
      isHappyHourGone(state, blocks);
    // An export Kelpwatt started stops once Intelligent Octopus plans
    // charging: in a cheap slot the battery would only empty into the car.
    // With Pause exports while the car is plugged in on, also once Octopus
    // says the car is plugged in. If the slots can't be loaded, it carries on.
    const carStop =
      scheduled &&
      !oneOffEnded &&
      !cancelled &&
      state.one_off_until !== null &&
      state.one_off_auto &&
      (await isCarInTheWayNow(octopus, settings));
    // A one-off export ends early once the battery is near its stop level,
    // so the home runs on the battery, not the grid. Read every other check.
    const target =
      scheduled &&
      !oneOffEnded &&
      !cancelled &&
      !carStop &&
      state.one_off_until !== null &&
      isReadTurn()
        ? await readExportStop(userId, settings, state, req, deadline)
        : null;
    if (oneOffEnded || cancelled || carStop || target?.reached) {
      const ended = await endOneOff(
        userId,
        state,
        blocks,
        req,
        deadline,
        cancelled
          ? "cancelled"
          : carStop
            ? "car"
            : target?.reached
              ? "target"
              : null,
        target?.reached ?? null,
      );
      outcome = { result: ended.result, plan: null };
      canWrite = ended.result !== "applied" && !ended.paused;
    } else if (target?.paused) {
      canWrite = false;
    } else if (scheduled && state.one_off_until !== null) {
      // Still running: part of its happy hour may have been cancelled.
      const raised = await raiseHappyExportStop(
        userId,
        settings,
        state,
        blocks,
        req,
        deadline,
      );
      canWrite = raised.result !== "applied" && !raised.paused;
    }
    // Export every day's own times end early the same way, unless a one-off
    // export has replaced them.
    if (
      scheduled &&
      exportEveryDay &&
      canWrite &&
      state.one_off_until === null &&
      isReadTurn()
    ) {
      const ended = await endDailyExportEarly(userId, settings, req, deadline);
      canWrite = ended.result !== "applied" && !ended.paused;
    }
    if (
      exportStatus !== "wait" &&
      state.automatic_export_on !== ukDay(new Date())
    ) {
      if (exportStatus === "late")
        await giveUpAutomaticExport(userId, settings, state, req);
      else if (canWrite) {
        const run = await runAutomaticExport(
          userId,
          settings,
          state,
          octopus,
          req,
          deadline,
        );
        if (!automationEnabled) outcome = { result: run.result, plan: null };
        canWrite = run.result !== "applied" && !run.paused;
      }
    }
    if (
      scheduled &&
      automationEnabled &&
      happyHours.chargeEnabled &&
      happyHours.exportEnabled &&
      canWrite
    ) {
      const run = await runHappyExport(
        userId,
        settings,
        state,
        octopus,
        req,
        deadline,
      );
      canWrite = run.result !== "applied" && !run.paused;
    }
    let canRestore = canWrite;
    if (automationEnabled && canWrite) {
      const charge = await checkCharge(
        userId,
        settings,
        state,
        octopus,
        trigger,
        req,
        deadline,
      );
      outcome = charge.outcome;
      canRestore = outcome.result !== "applied" && !charge.paused;
    }
    if (
      exportEveryDay &&
      canRestore &&
      state.export_restored_on !== resetDay()
    ) {
      const result = await restoreExport(userId, state, req, deadline);
      if (!automationEnabled) outcome = { result, plan: null };
    }
    const ukMinutes = toUkMinutes(new Date());
    if (
      scheduled &&
      automationEnabled &&
      state.summary_on !== ukDay(new Date()) &&
      ukMinutes >= SUMMARY_FROM_MIN &&
      ukMinutes < SUMMARY_UNTIL_MIN &&
      deadline - Date.now() > SUMMARY_NEEDS_MS
    )
      await writeChargingSummary(userId, settings, deadline);
    return outcome;
  } finally {
    await withUser(
      userId,
      (tx) => tx`update private.automation_state set busy_until = null`,
    );
  }
};

// One automation check for one user: asks Octopus for their slots, works out
// the charge plan, and sets the inverter if it differs; after Growatt's
// 23:30 reset, puts their export times back; in the evening starts
// Automatic export; and before a booked happy hour, exports what it can
// charge back. The scheduled check
// skips paused users and trusts what it last saw on the inverter for up to 3
// hours; Sync now always reads the inverter. req: the user's request, for the
// audit log's IP (null for the schedule). Never throws.
const checkUser = async (
  userId: string,
  trigger: AutomationTrigger,
  req: VercelRequest | null = null,
): Promise<AutomationOutcome> => {
  try {
    return await check(userId, trigger, req, Date.now() + CHECK_BUDGET_MS);
  } catch (err) {
    console.error(
      `automation check failed for ${userId.slice(0, 8)}:`,
      err instanceof Error ? err.message : "unknown error",
    );
    return { result: "failed", plan: null };
  }
};

export { checkUser };
