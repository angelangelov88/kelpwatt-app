import { STORED_COPY_RAW } from "./growattSchemas";
import type {
  ChargePeriod,
  ChargePeriods,
  DayChart,
  DischargePeriods,
  GrowattConfig,
  GrowattResponse,
  MixStatus,
  PowerFlow,
  SlotParam,
} from "../types/Growatt";

// Thrown instead of calling Growatt once the client's deadline is too close.
class GrowattDeadlineError extends Error {
  constructor() {
    super("Growatt took too long to respond");
    this.name = "GrowattDeadlineError";
  }
}

// Growatt refused the login with result -5: from what others report, it locks
// an account for a while (from about 30 minutes to a day) after too many
// logins. Not documented by Growatt.
class GrowattLockedError extends Error {
  constructor() {
    super("Growatt has locked the account for a while");
    this.name = "GrowattLockedError";
  }
}

// Growatt refused the login for any other reason: most likely a wrong or
// changed password. A reply that isn't a login result (an outage) isn't this.
class GrowattLoginError extends Error {
  constructor() {
    super("Growatt didn't accept the username and password");
    this.name = "GrowattLoginError";
  }
}

const GROWATT_LOCKED_RESULT = -5;

// The login's cookies that make up a session: Growatt's session id and its
// load balancer's choice of server.
const SESSION_COOKIES = ["JSESSIONID", "SERVERID", "SERVERCORSID"];

const REQUEST_TIMEOUT_MS = 20_000;
// Not worth starting a request with less time left than this.
const MIN_REQUEST_MS = 2_000;
// A write is two requests 3s apart, usually under 10s in all. Not started with
// less time left than this, so it isn't stopped halfway with slots 1–3 changed
// and 4–6 not.
const WRITE_NEEDS_MS = 20_000;
// Sent with every write, as Growatt's own settings dialog does (0 unless the
// inverter uses Austria's grid rules). Without it, Growatt seems to send the
// change to the inverter but not record it in its copy of the settings, so
// ShinePhone and its web site go on showing the old ones.
const MIX_DEVICE_TYPE = "0";
// Pages of a plant's device list to look through for an inverter.
const MAX_DEVICE_PAGES = 5;

// Growatt's failure codes, in words. Its replies aren't passed on as they are,
// so any other code gets the general message.
const GROWATT_FAILURES: Record<string, string> = {
  inv_set_failure:
    "The inverter didn't confirm the change. It sometimes makes it anyway, so it's worth checking again in a few minutes",
};
const describeFailure = (msg: string | undefined) =>
  (msg !== undefined && GROWATT_FAILURES[msg.trim().toLowerCase()]) ||
  "Growatt couldn't do that just now, try again in a few minutes";

// Whether Growatt gave every power figure.
const isComplete = (
  figures: Record<keyof PowerFlow, number | null>,
): figures is PowerFlow => Object.values(figures).every((v) => v !== null);

const ukParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

// Today in the UK, as YYYY-MM-DD.
const ukToday = () => {
  const p = Object.fromEntries(
    ukParts.formatToParts(Date.now()).map(({ type, value }) => [type, value]),
  );
  return `${p.year}-${p.month}-${p.day}`;
};

// Growatt's "YYYY-MM-DD HH:MM:SS" in UK time, as an ISO string. null if it
// isn't in that form, or is in the future.
const fromUkTime = (text: unknown) => {
  const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})(?::(\d{2}))?$/.exec(
    String(text),
  );
  if (!match) return null;
  const [y, mo, d, h, mi, s] = match
    .slice(1)
    // The seconds may be left out.
    .map((n) => (n ? Number(n) : 0));
  const asUtc = Date.UTC(y, mo - 1, d, h, mi, s);
  // The UK clock at that moment, read as UTC: the gap is the UK's offset.
  const p = Object.fromEntries(
    ukParts
      .formatToParts(asUtc)
      .map(({ type, value }) => [type, Number(value)]),
  );
  const ukAsUtc = Date.UTC(
    p.year,
    p.month - 1,
    p.day,
    p.hour,
    p.minute,
    p.second,
  );
  const at = asUtc - (ukAsUtc - asUtc);
  return Number.isFinite(at) && at <= Date.now() + 60_000
    ? new Date(at).toISOString()
    : null;
};

// ─── Factory ──────────────────────────────────────────────────────────────────
// Used by the server (one client per user) and the Node script. Each caller
// passes its own credentials and URL builder.

const createGrowattClient = ({
  user,
  passwordMd5,
  buildUrl,
  debug = false,
  deadline,
  session = "",
  onSession,
}: GrowattConfig) => {
  const timeLeft = () =>
    deadline === undefined ? Infinity : deadline - Date.now();

  // The session lives only in this client, so on the server one user's Growatt
  // session can never be used for another. It can start from a saved one.
  let sessionCookie = session;
  let loginPromise: Promise<void> | null = null;

  // Sends one request on the session and gives back the reply's text.
  const send = async (path: string, body?: Record<string, string>) => {
    const headers: Record<string, string> = {};
    if (body) headers["Content-Type"] = "application/x-www-form-urlencoded";
    // The session this request went out with, so that of two requests made
    // at once that both find it expired, only the first logs in again.
    const usedCookie = sessionCookie;
    if (usedCookie) headers.Cookie = usedCookie;

    const left = timeLeft();
    if (left < MIN_REQUEST_MS) throw new GrowattDeadlineError();
    // Cut short by the deadline rather than Growatt's usual timeout.
    const isCut = left < REQUEST_TIMEOUT_MS;
    try {
      const res = await fetch(buildUrl(path), {
        method: body ? "POST" : "GET",
        headers,
        body: body ? new URLSearchParams(body) : undefined,
        signal: AbortSignal.timeout(Math.min(left, REQUEST_TIMEOUT_MS)),
        // Logged out, Growatt redirects most requests to its login page.
        redirect: "manual",
      });

      // Only a login's cookies are a session: Growatt sends a new, logged-out
      // one with every reply to a request that isn't logged in. SERVERID and
      // SERVERCORSID pick the Growatt server that holds the session; without
      // them, a request from another IP address (each Vercel function can
      // have its own) may reach one that doesn't know it.
      if (path === "/login") {
        const cookies = res.headers
          .getSetCookie()
          .map((c) => c.split(";")[0])
          .filter((c) => SESSION_COOKIES.includes(c.split("=")[0]));
        if (cookies.some((c) => c.startsWith("JSESSIONID=")))
          sessionCookie = cookies.join("; ");
      }

      return {
        text: await res.text(),
        usedCookie,
        isRedirect: res.status >= 300 && res.status < 400,
      };
    } catch (err) {
      if (isCut && err instanceof Error && err.name === "TimeoutError")
        throw new GrowattDeadlineError();
      throw err;
    }
  };

  // Logs in again, unless another request already has since this one went.
  const renewSession = (usedCookie: string) => {
    if (sessionCookie === usedCookie) {
      sessionCookie = "";
      loginPromise = null;
    }
    return ensureLoggedIn();
  };

  const request = async (
    path: string,
    body?: Record<string, string>,
    isRetry = false,
  ): Promise<GrowattResponse> => {
    const { text, usedCookie, isRedirect } = await send(path, body);
    // Sent to the login page: the session has ended (Growatt ends them about
    // 15 minutes after the login). Log in again and retry once.
    if (isRedirect) {
      if (path === "/login" || isRetry)
        throw new Error("Unexpected response: Growatt sent its login page");
      await renewSession(usedCookie);
      return request(path, body, true);
    }
    // Never the login reply: it describes the account.
    if (debug && path !== "/login")
      console.log(`${body ? "POST" : "GET"} ${path}:`, text);
    let json: GrowattResponse;
    try {
      json = JSON.parse(text) as GrowattResponse;
    } catch {
      throw new Error(`Unexpected response: ${text.slice(0, 100)}`);
    }

    // Detect session expiry and retry once. Never for the login itself, which
    // would otherwise log in again and again.
    const msg = json.msg?.toLowerCase() ?? "";
    const isAuthError =
      path !== "/login" &&
      json.success === false &&
      (msg.includes("login") || msg.includes("session"));

    if (!isRetry && isAuthError) {
      await renewSession(usedCookie);
      return request(path, body, true);
    }

    if (json.success === false) throw new Error(describeFailure(json.msg));

    return json;
  };

  const ensureLoggedIn = () => {
    if (sessionCookie) return Promise.resolve();
    loginPromise ??= request("/login", {
      account: user,
      password: "",
      passwordCrc: passwordMd5,
      validateCode: "",
      isReadPact: "0",
      type: "1",
    })
      .then(async (data) => {
        loginPromise = null;
        if (data.result === GROWATT_LOCKED_RESULT)
          throw new GrowattLockedError();
        if (data.result !== 1) throw new GrowattLoginError();
        if (!sessionCookie)
          throw new Error("Unexpected response: no session after the login");
        await onSession?.(sessionCookie);
      })
      .catch((err: unknown) => {
        loginPromise = null;
        throw err;
      });
    return loginPromise;
  };

  const readDelay = () => new Promise((resolve) => setTimeout(resolve, 3000));
  // Between the two requests of a write (slots 1–3, then 4–6). Growatt only
  // replies to the first once the datalogger has passed it on, so this is the
  // same gap as between reads. It was 10s; if slots 4–6 ever don't stick,
  // raise it.
  const writeDelay = () => new Promise((resolve) => setTimeout(resolve, 3000));

  // The inverter can only handle one tcpSet call at a time, so every read/write
  // goes through this queue, with a gap before the next one starts. The datalogger
  // needs ~2-3s between commands, otherwise reads come back empty.
  const QUEUE_GAP_MS = 3000;
  let queue: Promise<unknown> = Promise.resolve();
  const enqueue = <T>(fn: () => Promise<T>): Promise<T> => {
    const run = queue.then(fn, fn);
    queue = run
      .catch(() => undefined)
      .then(() => new Promise((resolve) => setTimeout(resolve, QUEUE_GAP_MS)));
    return run;
  };

  const decodeTime = (n: number) => {
    const h = Math.floor(n / 256);
    const m = n % 256;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  };

  const safe = (v: number[], offset: number): ChargePeriod =>
    offset < v.length
      ? {
          start: decodeTime(v[offset]),
          end: decodeTime(v[offset + 1]),
          enabled: v[offset + 2] === 1,
        }
      : { start: "--", end: "--", enabled: false };

  const slotParams46 = (
    p4: SlotParam,
    p5: SlotParam,
    p6: SlotParam,
  ): Record<string, string> => ({
    param1: p4?.startHour ?? "00",
    param2: p4?.startMin ?? "00",
    param3: p4?.endHour ?? "00",
    param4: p4?.endMin ?? "00",
    param5: p4 ? "1" : "0",
    param6: p5?.startHour ?? "00",
    param7: p5?.startMin ?? "00",
    param8: p5?.endHour ?? "00",
    param9: p5?.endMin ?? "00",
    param10: p5 ? "1" : "0",
    param11: p6?.startHour ?? "00",
    param12: p6?.startMin ?? "00",
    param13: p6?.endHour ?? "00",
    param14: p6?.endMin ?? "00",
    param15: p6 ? "1" : "0",
  });

  // readMixParam sometimes returns {"success":true,"msg":""} when the datalogger is busy.
  // Treat a missing or short reply as a failure: retry, then throw, never return partial data.
  const READ_ATTEMPTS = 3;
  const READ_RETRY_MS = 3000;
  const readParam = async (
    serial: string,
    paramId: string,
    minLength: number,
  ) => {
    for (let attempt = 1; ; attempt++) {
      const data = await request("/tcpSet.do", {
        action: "readMixParam",
        paramId,
        serialNum: serial,
        startAddr: "-1",
        endAddr: "-1",
      });
      const msg = data.msg ?? "";
      const values = msg.split("-").filter(Boolean).map(Number);
      if (values.length >= minLength && !values.some(Number.isNaN))
        return { msg, values };
      if (attempt >= READ_ATTEMPTS)
        throw new Error(
          "The inverter didn't send its settings. It may be busy, try again in a few minutes",
        );
      console.warn(
        `${paramId}: empty reply (attempt ${String(attempt)}/${String(READ_ATTEMPTS)}), retrying in ${String(READ_RETRY_MS / 1000)}s`,
      );
      await new Promise((resolve) => setTimeout(resolve, READ_RETRY_MS));
    }
  };

  // Periods 1-3 plus rate/SOC come from the first param (19 values); 4-6 from the second (9 values),
  // which is only read when 1-3 are all enabled, or with all (to check 4-6 are off).
  const readPeriods = async (
    serial: string,
    paramId13: string,
    paramId46: string,
    all = false,
  ): Promise<ChargePeriods> => {
    await ensureLoggedIn();
    const first = await readParam(serial, paramId13, 19);
    const v1 = first.values;
    const p1 = safe(v1, 10),
      p2 = safe(v1, 13),
      p3 = safe(v1, 16);
    const hasMore = all || (p1.enabled && p2.enabled && p3.enabled);
    let v2: number[] = [];
    if (hasMore) {
      await readDelay();
      v2 = (await readParam(serial, paramId46, 9)).values;
    }
    return {
      powerRate: v1[0],
      stopSOC: v1[1],
      raw: `[1-3]: ${first.msg}`,
      period1: p1,
      period2: p2,
      period3: p3,
      period4: safe(v2, 0),
      period5: safe(v2, 3),
      period6: safe(v2, 6),
    };
  };

  // The ids of the account's plants (sites). Growatt's copy of the data, so
  // these calls don't use the inverter queue.
  const fetchPlantIds = async () => {
    const plants = (await request("/index/getPlantListTitle", {})) as unknown;
    return Array.isArray(plants)
      ? plants
          .map((p: unknown) =>
            typeof p === "object" && p !== null && "id" in p
              ? String(p.id)
              : "",
          )
          .filter((id) => /^\d+$/.test(id))
      : [];
  };

  // What kind of device Growatt lists the serial as: "mix" for SPH inverters,
  // whose commands this client sends, or "tlx", "spa", "max" and so on. null
  // when no plant lists it.
  // The serial's entry in a plant's device list, or null if it isn't there.
  const findDevice = async (plantId: string, serial: string) => {
    const wanted = serial.toUpperCase();
    for (let page = 1; page <= MAX_DEVICE_PAGES; page++) {
      const reply = (await request("/panel/getDevicesByPlantList", {
        plantId,
        currPage: String(page),
      })) as GrowattResponse & {
        obj?: { datas?: unknown; pages?: unknown };
      };
      const devices = Array.isArray(reply.obj?.datas) ? reply.obj.datas : [];
      for (const device of devices as unknown[]) {
        if (typeof device !== "object" || device === null) continue;
        const entry = device as Record<string, unknown>;
        if (String(entry.sn).toUpperCase() === wanted) return entry;
      }
      if (page >= Number(reply.obj?.pages ?? 1)) break;
    }
    return null;
  };

  const fetchDeviceType = async (serial: string) => {
    await ensureLoggedIn();
    for (const id of await fetchPlantIds()) {
      const device = await findDevice(id, serial);
      if (!device) continue;
      const { deviceTypeName, deviceType } = device;
      const name =
        typeof deviceTypeName === "string" ? deviceTypeName : deviceType;
      const type = typeof name === "string" ? name.toLowerCase() : "";
      return /^[a-z0-9_]{1,20}$/.test(type) ? type : null;
    }
    return null;
  };

  // Today's 5-minute power readings and battery % for a plant's inverter,
  // from midnight to the latest upload. Its lists run to midnight with null
  // for times still to come; they're cut after the latest solar reading. A
  // missing or odd power figure counts as 0 kW. The fields match
  // getMIXStatusData's: pcharge is chargePower, pacToUser pactouser. null if
  // Growatt gave no readings.
  const fetchDay = async (
    plantId: string,
    serial: string,
  ): Promise<DayChart | null> => {
    const date = ukToday();
    const form = { date, plantId, mixSn: serial };
    // Both at once, as Growatt's own dashboard asks for them.
    const [day, battery] = (await Promise.all([
      request("/panel/mix/getMIXEnergyDayChart", form),
      request("/panel/mix/getMIXBatChart", form),
    ])) as [
      GrowattResponse & { obj?: { charts?: Record<string, unknown> } },
      GrowattResponse & { obj?: { socChart?: { soc?: unknown } } },
    ];
    const charts = day.obj?.charts;
    if (day.result !== 1 || !charts) return null;

    const list = (value: unknown): unknown[] =>
      Array.isArray(value) ? value : [];
    const solar = list(charts.ppv);
    let length = solar.length;
    while (length > 0 && solar[length - 1] === null) length--;
    const read = (value: unknown, max: number) => {
      const n = value === null ? NaN : Number(value);
      return Number.isFinite(n) && n >= 0 && n <= max ? n : null;
    };
    const kw = (field: string) => {
      const values = list(charts[field]);
      return Array.from({ length }, (_, i) => read(values[i], 1000) ?? 0);
    };
    const soc = list(battery.obj?.socChart?.soc);
    return {
      date,
      power: {
        solar: kw("ppv"),
        batteryCharge: kw("pcharge"),
        batteryDischarge: kw("pdischarge"),
        gridImport: kw("pacToUser"),
        gridExport: kw("pacToGrid"),
        home: kw("elocalLoad"),
      },
      soc: Array.from({ length }, (_, i) => read(soc[i], 100)),
    };
  };

  // The battery % and power now. It's Growatt's copy, updated about every
  // 5 minutes, so it doesn't use the inverter queue. The status needs the
  // plant the inverter is in, so each of the account's plants is tried until
  // one knows the serial. power: null if any figure is missing or not a
  // number, so a part-filled picture is never shown. withTime: also ask when
  // the datalogger last uploaded (one more request). withDay: also today's
  // readings (two more), on the same login and plant. Either is null when
  // not asked for or if that part fails, so the figures are still shown.
  const fetchMixStatus = async (
    serial: string,
    { withTime = false, withDay = false } = {},
  ): Promise<MixStatus> => {
    await ensureLoggedIn();
    for (const id of await fetchPlantIds()) {
      const status = (await request(
        `/panel/mix/getMIXStatusData?plantId=${id}`,
        {
          mixSn: serial,
        },
      )) as GrowattResponse & { obj?: Record<string, unknown> };
      if (status.result !== 1 || !status.obj) continue;
      const { obj } = status;
      // "mix.status.normal" while the datalogger is online.
      if (String(obj.lost).toLowerCase().includes("lost"))
        throw new Error(
          "Your inverter is offline in Growatt, so its figures aren't up to date",
        );
      const soc = Number(obj.SOC);
      if (!Number.isInteger(soc) || soc < 0 || soc > 100) break;
      const kw = (field: string) => {
        const value = Number(obj[field]);
        return Number.isFinite(value) && value >= 0 ? value : null;
      };
      const figures = {
        solar: kw("ppv"),
        batteryCharge: kw("chargePower"),
        batteryDischarge: kw("pdisCharge1"),
        gridImport: kw("pactouser"),
        gridExport: kw("pactogrid"),
        home: kw("pLocalLoad"),
      };
      // The upload time and today's readings at the same time, as Growatt's
      // own dashboard asks for them. They're its stored copies, not commands
      // to the inverter, so they don't need the inverter queue.
      const readTime = async () => {
        try {
          const device = await findDevice(id, serial);
          return fromUkTime(device?.lastUpdateTime);
        } catch {
          // The figures are still worth showing without the time.
          return null;
        }
      };
      const readDay = async (): Promise<DayChart | null> => {
        try {
          return await fetchDay(id, serial);
        } catch {
          // Power now is still worth showing without the chart.
          return null;
        }
      };
      const [updatedAt, day] = await Promise.all([
        withTime ? readTime() : null,
        withDay ? readDay() : null,
      ]);
      return {
        soc,
        power: isComplete(figures) ? figures : null,
        updatedAt,
        day,
      };
    }
    throw new Error("Growatt didn't give your battery level, try again");
  };

  // How full the battery is now, in percent.
  const fetchBatterySoc = async (serial: string) =>
    (await fetchMixStatus(serial)).soc;

  // The charge and export times Growatt keeps, from the page its own settings
  // dialog opens with (under a second), instead of a read from the inverter
  // (readPeriods, 5s or more). Growatt updates it when it accepts a write,
  // even if the inverter then drops part of it, and not for changes made on
  // the inverter's screen. Not a command to the inverter, so it doesn't use
  // the queue. The settings are a JSON string in the page's
  // script; null if it isn't there.
  const readSettingsPage = async (serial: string, isRetry = false) => {
    await ensureLoggedIn();
    const { text, usedCookie } = await send(
      `/commonDeviceSetC/setMix?${new URLSearchParams({ mixSn: serial }).toString()}`,
    );
    const start = text.indexOf("function dialog_setMIX_init");
    const match =
      start < 0
        ? null
        : /JSON\.parse\('((?:[^'\\]|\\.)*)'\)/.exec(text.slice(start));
    if (!match) {
      // Logged out, Growatt sends its login page instead.
      if (isRetry) return null;
      await renewSession(usedCookie);
      return readSettingsPage(serial, true);
    }
    try {
      // The JSON is in a JS string in single quotes, so \' stands for '.
      const bean = JSON.parse(match[1].replace(/\\'/g, "'")) as unknown;
      return typeof bean === "object" && bean !== null
        ? (bean as Record<string, unknown>)
        : null;
    } catch {
      return null;
    }
  };

  const fetchStoredSettings = async (serial: string) => {
    const bean = await readSettingsPage(serial);
    if (!bean) throw new Error("Growatt didn't give its copy of the settings");
    // "0:5" → "00:05".
    const time = (value: unknown) => {
      const match = /^(\d{1,2}):(\d{1,2})$/.exec(String(value));
      return match
        ? `${match[1].padStart(2, "0")}:${match[2].padStart(2, "0")}`
        : "--";
    };
    const periods = (
      prefix: "Charge" | "Discharge",
      rate: string,
      stop: string,
    ) => {
      const period = (n: number): ChargePeriod => ({
        start: time(bean[`forced${prefix}TimeStart${String(n)}`]),
        end: time(bean[`forced${prefix}TimeStop${String(n)}`]),
        enabled: String(bean[`forced${prefix}StopSwitch${String(n)}`]) === "1",
      });
      return {
        powerRate: Number(bean[rate]),
        stopSOC: Number(bean[stop]),
        raw: STORED_COPY_RAW,
        period1: period(1),
        period2: period(2),
        period3: period(3),
        period4: period(4),
        period5: period(5),
        period6: period(6),
      };
    };
    return {
      charge: periods("Charge", "chargePowerCommand", "wchargeSOCLowLimit2"),
      discharge: periods(
        "Discharge",
        "disChargePowerCommand",
        "wdisChargeSOCLowLimit2",
      ),
      updatedAt: fromUkTime(bean.lastUpdateTime),
    };
  };

  return {
    // Throws if Growatt rejects the username or password.
    login: () => enqueue(ensureLoggedIn),

    fetchBatterySoc,

    fetchMixStatus,

    fetchDeviceType,

    fetchStoredSettings,

    // all: also read slots 4–6 when 1–3 aren't all on (3s slower).
    fetchChargePeriods: (serial: string, all = false): Promise<ChargePeriods> =>
      enqueue(() =>
        readPeriods(
          serial,
          "mix_ac_charge_time_multi",
          "mix_ac_charge_time_multi_1",
          all,
        ),
      ),

    fetchDischargePeriods: (serial: string): Promise<DischargePeriods> =>
      enqueue(() =>
        readPeriods(
          serial,
          "MIX_AC_DISCHARGE_TIME_MULTI",
          "mix_ac_discharge_time_multi_1",
        ),
      ),

    setChargePeriods: (
      serial: string,
      powerRate: string,
      stopSOC: string,
      p1: SlotParam,
      p2: SlotParam = null,
      p3: SlotParam = null,
      p4: SlotParam = null,
      p5: SlotParam = null,
      p6: SlotParam = null,
    ) =>
      enqueue(async () => {
        await ensureLoggedIn();
        if (timeLeft() < WRITE_NEEDS_MS) throw new GrowattDeadlineError();
        await request("/tcpSet.do", {
          action: "mixSet",
          deviceType: MIX_DEVICE_TYPE,
          serialNum: serial,
          type: "mix_ac_charge_time_period",
          param1: powerRate,
          param2: stopSOC,
          param3: "1",
          param4: p1?.startHour ?? "00",
          param5: p1?.startMin ?? "00",
          param6: p1?.endHour ?? "00",
          param7: p1?.endMin ?? "00",
          param8: p1 ? "1" : "0",
          param9: p2?.startHour ?? "00",
          param10: p2?.startMin ?? "00",
          param11: p2?.endHour ?? "00",
          param12: p2?.endMin ?? "00",
          param13: p2 ? "1" : "0",
          param14: p3?.startHour ?? "00",
          param15: p3?.startMin ?? "00",
          param16: p3?.endHour ?? "00",
          param17: p3?.endMin ?? "00",
          param18: p3 ? "1" : "0",
        });
        // Always, even with nothing in slots 4–6, to turn off what's there.
        await writeDelay();
        await request("/tcpSet.do", {
          action: "mixSet",
          deviceType: MIX_DEVICE_TYPE,
          serialNum: serial,
          type: "mix_ac_charge_time_multi_1",
          ...slotParams46(p4, p5, p6),
        });
      }),

    setDischargePeriods: (
      serial: string,
      powerRate: string,
      stopSOC: string,
      p1: SlotParam,
      p2: SlotParam = null,
      p3: SlotParam = null,
      p4: SlotParam = null,
      p5: SlotParam = null,
      p6: SlotParam = null,
    ) =>
      enqueue(async () => {
        await ensureLoggedIn();
        if (timeLeft() < WRITE_NEEDS_MS) throw new GrowattDeadlineError();
        await request("/tcpSet.do", {
          action: "mixSet",
          deviceType: MIX_DEVICE_TYPE,
          serialNum: serial,
          type: "mix_ac_discharge_time_period",
          param1: powerRate,
          param2: stopSOC,
          param3: p1?.startHour ?? "00",
          param4: p1?.startMin ?? "00",
          param5: p1?.endHour ?? "00",
          param6: p1?.endMin ?? "00",
          param7: p1 ? "1" : "0",
          param8: p2?.startHour ?? "00",
          param9: p2?.startMin ?? "00",
          param10: p2?.endHour ?? "00",
          param11: p2?.endMin ?? "00",
          param12: p2 ? "1" : "0",
          param13: p3?.startHour ?? "00",
          param14: p3?.startMin ?? "00",
          param15: p3?.endHour ?? "00",
          param16: p3?.endMin ?? "00",
          param17: p3 ? "1" : "0",
        });
        // Always, even with nothing in slots 4–6, to turn off what's there.
        await writeDelay();
        await request("/tcpSet.do", {
          action: "mixSet",
          deviceType: MIX_DEVICE_TYPE,
          serialNum: serial,
          type: "mix_ac_discharge_time_multi_1",
          ...slotParams46(p4, p5, p6),
        });
      }),
  };
};

export {
  GrowattDeadlineError,
  GrowattLockedError,
  GrowattLoginError,
  createGrowattClient,
};
