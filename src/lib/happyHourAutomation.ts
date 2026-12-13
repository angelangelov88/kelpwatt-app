import type {
  Dispatch,
  HappyBlock,
  HappyExportInput,
  HappyExportStatus,
} from "../types/Octopus";
import { MIN_EXPORT_MIN } from "./automaticExport";
import { toUkClock, toUkMinutes } from "./chargePlan";
import { ukDay } from "./dailyExport";
import { exportMinutes } from "./exportUntil";

// The happy hour rules on the Automations page, run by the 5-minute check.
// Shared, so it stays free of browser-only and React code.
//
// Charging: each booked happy hour's times are added to the charge plan, with
// its own power and stop level. Growatt's charge times repeat every day, so
// they only go on CHARGE_LEAD_MIN before it starts, and come off when it ends.
//
// Export: before a happy hour, the battery is exported down to what the happy
// hour can charge back, ending the minute before it starts. Growatt's
// discharge times repeat every day too, so it's a one-off slot, set on the
// day. It's written near its start, from the battery level then: the home
// uses the battery in the meantime, so reading earlier would start it too
// soon. Each read is a Growatt login, so the battery is read every
// READ_GAP_MIN, not at every check.

// How long before a happy hour its times go on the inverter.
const CHARGE_LEAD_MIN = 30;
// How often the battery is read for the export before a happy hour: every
// other check (they run every 5 minutes), to halve the Growatt logins.
const READ_GAP_MIN = 10;
// How long before the longest export could need to start the battery is
// first read, so there are two reads in time.
const READ_AHEAD_MIN = 20;
// The share of a happy hour's charging counted on to refill the battery: the
// battery details are estimates and charging slows near full.
const REFILL_SHARE = 0.9;
// Growatt clears export times at 23:30 and a slot can't cross midnight.
const LAST_END = 23 * 60 + 29;

// Booked happy hours that haven't ended, soonest first, with ones that touch
// or overlap joined.
const happyHourBlocks = (
  bookings: { startAt: Date; endAt: Date }[],
  now = new Date(),
): HappyBlock[] => {
  const blocks: HappyBlock[] = [];
  const upcoming = bookings
    .filter((b) => b.endAt > now && b.endAt > b.startAt)
    .sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  for (const b of upcoming) {
    const last = blocks.length > 0 ? blocks[blocks.length - 1] : null;
    if (last && b.startAt <= last.end) {
      if (b.endAt > last.end) last.end = b.endAt;
    } else {
      blocks.push({ start: b.startAt, end: b.endAt });
    }
  }
  return blocks;
};

// The blocks to charge in now: from CHARGE_LEAD_MIN before each starts until
// it ends, as charge plan periods.
const blocksToCharge = (blocks: HappyBlock[], now = new Date()): Dispatch[] =>
  blocks
    .filter(
      (b) => b.start.getTime() - CHARGE_LEAD_MIN * 60_000 <= now.getTime(),
    )
    .map((b) => ({
      startDt: b.start.toISOString(),
      endDt: b.end.toISOString(),
    }));

// e.g. "13:00-15:00, 16:00-17:00", for the activity log.
const describeBlocks = (charge: Dispatch[]) =>
  charge
    .map(
      (d) =>
        `${toUkClock(new Date(d.startDt))}-${toUkClock(new Date(d.endDt))}`,
    )
    .join(", ");

// The battery level to export down to before a block: what charging at the
// happy hour's power for its whole length can bring back up to its stop
// level, never below the export stop level. Charging is taken to be as fast
// as the battery's maximum discharge.
const exportTarget = (input: HappyExportInput, block: HappyBlock) => {
  const hours = (block.end.getTime() - block.start.getTime()) / 3_600_000;
  const refillKwh =
    (input.chargePowerRate / 100) * input.maxDischargeKw * hours * REFILL_SHARE;
  const refillPercent = (refillKwh / input.batteryKwh) * 100;
  return Math.max(
    input.exportStopSOC,
    Math.ceil(input.chargeStopSOC - refillPercent),
  );
};

// When the export before a block should start. It's on the block's own UK
// day, before it starts, from READ_AHEAD_MIN before the longest export it
// could need (from a full battery), until the time left is under
// MIN_EXPORT_MIN.
const happyExportStatus = (
  block: HappyBlock,
  input: HappyExportInput,
  now = new Date(),
): HappyExportStatus => {
  if (now >= block.start || ukDay(now) !== ukDay(block.start)) return "wait";
  const end = Math.min(toUkMinutes(block.start) - 1, LAST_END);
  const left = end - toUkMinutes(now);
  if (left < MIN_EXPORT_MIN) return "late";
  const longest = exportMinutes({
    soc: 100,
    powerRate: input.exportPowerRate,
    stopSOC: exportTarget(input, block),
    batteryKwh: input.batteryKwh,
    maxDischargeKw: input.maxDischargeKw,
  });
  return left > Math.max(longest, 0) + READ_AHEAD_MIN ? "wait" : "due";
};

// When an export before a block starts, from its "HH:MM" start (UK time, on
// the block's day, as planExportBefore gives it).
const exportStartAt = (block: HappyBlock, start: string) => {
  const minutes = Number(start.slice(0, 2)) * 60 + Number(start.slice(3, 5));
  return new Date(
    block.start.getTime() - (toUkMinutes(block.start) - minutes) * 60_000,
  );
};

// True when an export starting then should be written to the inverter now:
// it starts before the next read.
const isNearStart = (startAt: Date, now = new Date()) =>
  startAt.getTime() - now.getTime() <= READ_GAP_MIN * 60_000;

// True when this check reads the battery for the export before a happy hour:
// every other 5-minute check, by the clock, so nothing needs saving.
const isReadTurn = (now = new Date()) =>
  Math.floor(now.getTime() / (5 * 60_000)) % 2 === 0;

// The level at which the running export before a happy hour is ended: its
// stop level plus how far the battery drops before the next read, or before
// the slot ends if that's sooner (minutesLeft). Ended there, the home runs on
// the battery afterwards, not on the grid while the slot lasts.
const endEarlyLevel = (
  stopSOC: number,
  input: Pick<
    HappyExportInput,
    "exportPowerRate" | "batteryKwh" | "maxDischargeKw"
  >,
  minutesLeft: number,
) =>
  stopSOC +
  Math.ceil(
    (((input.exportPowerRate / 100) *
      input.maxDischargeKw *
      Math.min(Math.max(minutesLeft, 0), READ_GAP_MIN)) /
      60 /
      input.batteryKwh) *
      100,
  );

// The user's export times (as describePeriods writes them) to put back once
// the export before a block ends: all but those during the block, which would
// export what it charges.
const slotsToRestore = (described: string, block: HappyBlock) => {
  const DAY = 24 * 60;
  const toMinutes = (time: string) =>
    Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  const blockStart = toUkMinutes(block.start);
  let blockEnd = toUkMinutes(block.end);
  if (blockEnd <= blockStart) blockEnd += DAY;
  return described
    .split(", ")
    .filter(Boolean)
    .filter((slot) => {
      const [start, end] = slot.split("-").map(toMinutes);
      const slotEnd = end <= start ? end + DAY : end;
      return !(start < blockEnd && slotEnd > blockStart);
    })
    .join(", ");
};

// How many blocks automation_state.happy_bookings keeps (its column allows
// 500 characters).
const SAVED_BLOCKS = 8;

// The blocks as automation_state.happy_bookings keeps them: "start/end, …"
// in ISO form, soonest first.
const blocksToText = (blocks: HappyBlock[]) =>
  blocks
    .slice(0, SAVED_BLOCKS)
    .map((b) => `${b.start.toISOString()}/${b.end.toISOString()}`)
    .join(", ");

// Back from that, without the ones that have ended or don't read as dates.
const textToBlocks = (saved: string | null, now = new Date()) =>
  happyHourBlocks(
    (saved ?? "")
      .split(", ")
      .filter(Boolean)
      .map((part) => {
        const [start = "", end = ""] = part.split("/");
        return { startAt: new Date(start), endAt: new Date(end) };
      }),
    now,
  );

export {
  CHARGE_LEAD_MIN,
  happyHourBlocks,
  blocksToText,
  textToBlocks,
  blocksToCharge,
  describeBlocks,
  exportTarget,
  happyExportStatus,
  exportStartAt,
  isNearStart,
  isReadTurn,
  endEarlyLevel,
  slotsToRestore,
};
