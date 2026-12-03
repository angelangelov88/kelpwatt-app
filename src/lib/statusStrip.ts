import type { Settings } from "../types/Api";
import type {
  NextChargeInput,
  NextExportInput,
  Planned,
} from "../types/Status";
import type { ChargePeriod, ChargePeriods } from "../types/Growatt";
import { toUkClock, toUkMinutes } from "./chargePlan";
import { ukDay } from "./dailyExport";

// What the dashboard's status strip says happens next: the next charge and the
// next export, worked out from data the app already has (the inverter's
// times, settings, Octopus slots and booked happy hours). Free of React, like
// the rest of src/lib.

const DAY = 24 * 60;
const MINUTE_MS = 60_000;

// "HH:MM" → minutes past midnight.
const toMinutes = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

const ukWeekday = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  timeZone: "Europe/London",
});

// "Today", "Tomorrow" or a weekday, in UK time.
const dayLabel = (date: Date, now: Date) => {
  if (ukDay(date) === ukDay(now)) return "Today";
  if (ukDay(date) === ukDay(new Date(now.getTime() + DAY * MINUTE_MS)))
    return "Tomorrow";
  return ukWeekday.format(date);
};

// A time the inverter repeats every day, HH:MM to HH:MM (it may cross
// midnight). todayOnly: export times Growatt clears at night, so a start
// tomorrow won't happen.
const daily = (
  { start, end }: ChargePeriod,
  source: string,
  stopSOC: number | null,
  now: Date,
  todayOnly = false,
): Planned | null => {
  const nowMin = toUkMinutes(now);
  const from = toMinutes(start);
  let to = toMinutes(end);
  if (to <= from) to += DAY;
  const isNow =
    (nowMin >= from && nowMin < to) ||
    (nowMin + DAY >= from && nowMin + DAY < to);
  const startsIn = isNow ? 0 : (from - nowMin + DAY) % DAY;
  const isTomorrow = !isNow && nowMin + startsIn >= DAY;
  if (todayOnly && isTomorrow) return null;
  return {
    isNow,
    startsIn,
    time: `${start}–${end}`,
    end,
    day: isTomorrow ? "Tomorrow" : "Today",
    source,
    stopSOC,
  };
};

// A one-off time, such as an Octopus slot or a happy hour. null once it's over.
const once = (
  startAt: Date,
  endAt: Date,
  source: string,
  stopSOC: number | null,
  now: Date,
): Planned | null => {
  if (endAt <= now) return null;
  const isNow = startAt <= now;
  return {
    isNow,
    startsIn: isNow ? 0 : (startAt.getTime() - now.getTime()) / MINUTE_MS,
    time: `${toUkClock(startAt)}–${toUkClock(endAt)}`,
    end: toUkClock(endAt),
    day: dayLabel(startAt, now),
    source,
    stopSOC,
  };
};

// What's running now, or else what starts first.
const soonest = (items: (Planned | null)[]): Planned | null => {
  const sorted = items
    .filter((item): item is Planned => item !== null)
    .sort((a, b) => a.startsIn - b.startsIn);
  return sorted.length > 0 ? sorted[0] : null;
};

const enabledPeriods = (periods: ChargePeriods) =>
  [
    periods.period1,
    periods.period2,
    periods.period3,
    periods.period4,
    periods.period5,
    periods.period6,
  ].filter((p) => p.enabled);

// Whether a UK time of day falls in a daily period (which may cross midnight).
const isInPeriod = ({ start, end }: ChargePeriod, at: Date) => {
  const from = toMinutes(start);
  let to = toMinutes(end);
  if (to <= from) to += DAY;
  const min = toUkMinutes(at);
  return (min >= from && min < to) || (min + DAY >= from && min + DAY < to);
};

// Why the inverter charges in this period: the user's window, an Octopus slot
// or a happy hour it was set for, or times set by hand.
const chargeSource = (
  period: ChargePeriod,
  settings: Settings,
  { dispatches, bookings }: Pick<NextChargeInput, "dispatches" | "bookings">,
) => {
  if (
    settings.windowEnabled &&
    period.start === settings.chargeStart &&
    period.end === settings.chargeEnd
  )
    return "Your window";
  if (dispatches.some((d) => isInPeriod(period, new Date(d.startDt))))
    return "Octopus slot";
  if (bookings.some((b) => isInPeriod(period, b.startAt))) return "Happy hour";
  return "Charge times";
};

// The inverter's charge times, plus, with automatic charging on, the Octopus
// slots and happy hours it will add within 5 minutes.
const nextCharge = (input: NextChargeInput, now = new Date()) => {
  const { periods, settings, dispatches, bookings } = input;
  const items: (Planned | null)[] = periods
    ? enabledPeriods(periods).map((p) =>
        daily(p, chargeSource(p, settings, input), periods.stopSOC, now),
      )
    : [];
  if (settings.automationEnabled) {
    for (const d of dispatches)
      items.push(
        once(new Date(d.startDt), new Date(d.endDt), "Octopus slot", null, now),
      );
    if (settings.happyHours.chargeEnabled)
      for (const b of bookings)
        items.push(
          once(
            b.startAt,
            b.endAt,
            "Happy hour",
            settings.happyHours.chargeStopSOC,
            now,
          ),
        );
  }
  return soonest(items);
};

// The inverter's export times (cleared at night unless Export every day is
// on), Automatic export, and the export before each booked happy hour.
const nextExport = (
  { periods, settings, bookings }: NextExportInput,
  now = new Date(),
) => {
  const { exportEveryDay, automaticExport, happyHours } = settings;
  const items: (Planned | null)[] = periods
    ? enabledPeriods(periods).map((p) =>
        daily(
          p,
          exportEveryDay ? "Export every day" : "Export times",
          periods.stopSOC,
          now,
          !exportEveryDay,
        ),
      )
    : [];
  if (automaticExport.enabled) {
    // It ends when the battery reaches the stop level, so there's no end time.
    const startsIn =
      (toMinutes(automaticExport.at) - toUkMinutes(now) + DAY) % DAY;
    items.push({
      isNow: false,
      startsIn,
      time: automaticExport.at,
      end: null,
      day: toUkMinutes(now) + startsIn >= DAY ? "Tomorrow" : "Today",
      source: "Automatic export",
      stopSOC: automaticExport.stopSOC,
    });
  }
  // It ends the minute before the happy hour, and starts as late as it can.
  if (settings.automationEnabled && happyHours.exportEnabled)
    for (const b of bookings)
      if (b.startAt > now)
        items.push({
          isNow: false,
          startsIn: (b.startAt.getTime() - now.getTime()) / MINUTE_MS,
          time: `Before ${toUkClock(b.startAt)}`,
          end: null,
          day: dayLabel(b.startAt, now),
          source: "Before a happy hour",
          stopSOC: happyHours.exportStopSOC,
        });
  return soonest(items);
};

// The Octopus slot running now, or else the next one: the Car tile.
const nextDispatch = (
  dispatches: NextChargeInput["dispatches"],
  now = new Date(),
) =>
  soonest(
    dispatches.map((d) =>
      once(new Date(d.startDt), new Date(d.endDt), "Octopus slot", null, now),
    ),
  );

export { nextCharge, nextExport, nextDispatch };
