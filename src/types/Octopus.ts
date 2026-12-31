import type { AutomationStatus, Settings } from "./Api";
import type { SlotParam } from "./Growatt";

// Octopus types. Kept free of React: the server imports them.

type Dispatch = { startDt: string; endDt: string };

// Whether Octopus says the car is plugged in: null if it didn't say.
type CarState = "plugged_in" | "unplugged" | null;

// The account's devices on Intelligent Octopus. hasDevice: it has a car or
// charger, not counting the smart meter (assumed true if Octopus won't say).
// deviceName: the car's or charger's make and model, e.g. "Myenergi Zappi
// smart EV"; null if Octopus didn't say.
type SmartDevices = {
  hasDevice: boolean;
  carState: CarState;
  deviceName: string | null;
};

type Slots = [SlotParam, SlotParam, SlotParam, SlotParam, SlotParam, SlotParam];

// The saved settings the charge plan is built from.
type ChargeSettings = Pick<
  Settings,
  | "windowEnabled"
  | "chargeStart"
  | "chargeEnd"
  | "powerRate"
  | "slotPowerRate"
  | "stopSOC"
>;

type ChargePlan = {
  powerRate: string;
  stopSOC: string;
  // The overnight window first (if the user has one), then Octopus periods,
  // padded with null.
  slots: Slots;
  // Octopus periods left out because the inverter only has 6 slots.
  skipped: number;
};

// A period in minutes past midnight, within a single day (0 to DAY).
// `firstStart` is the earliest real start time it came from, for "soonest first".
type Piece = { start: number; end: number; firstStart: number };

// What automatic charging set the inverter to, and when, for the morning
// summary. slots: as describePlan writes them. beforeNight: set before 18:00,
// so it was what the inverter had when the night started.
// A time in the night, in minutes from 18:00 UK (src/lib/chargingSummary.ts).
type Span = { start: number; end: number };

type NightPlan = { at: Date; slots: string; beforeNight: boolean };

type SlotsData = { plannedDispatches: Dispatch[] } | undefined;

type PowerDownSession = {
  id: string;
  code: string | null;
  startAt: Date;
  endAt: Date;
  rewardPerKwh: number | null;
  // Empty means every region.
  regions: number[];
  joined: boolean;
  pointsAwarded: number | null;
};

type SavingSessionsData = {
  region: number | null;
  // Every Power Down event Octopus currently lists, with your joined status.
  events: PowerDownSession[];
  // Every Power Down event you joined, including older ones no longer listed.
  joined: PowerDownSession[];
};

type RawEvent = {
  id: string | number;
  code: string;
  rewardPerKwhInOctoPoints: number | null;
  startAt: string;
  endAt: string;
  eventType: string;
  targetRegion: { regionId: number }[] | null;
};

type RawJoined = {
  eventId: string | number;
  startAt: string;
  endAt: string;
  rewardGivenInOctoPoints: number | null;
  eventType: string;
};

type RawSavingSessions = {
  savingSessions: {
    events: RawEvent[] | null;
    account: {
      signedUpMeterPoint: { regionId: number } | null;
      joinedEvents: RawJoined[] | null;
    } | null;
  } | null;
};

// Whether a happy hour still has places, as Octopus reports it.
type HappyHourCapacity = "AVAILABLE" | "LOW" | "FULL";

// An Octopus weekend happy hour (eventType WEEKEND_HAPPY_HOUR). Booking one
// costs tokens.
type HappyHour = {
  id: string;
  code: string;
  startAt: Date;
  endAt: Date;
  // null when Octopus doesn't say.
  tokenCost: number | null;
  capacity: HappyHourCapacity | null;
  // Empty means every region.
  regions: number[];
  booked: boolean;
};

// A happy hour you booked, from Octopus's joined events. energyUsedKwh and
// creditPence are null until Octopus sets the results.
type HappyHourBooking = {
  id: string;
  startAt: Date;
  endAt: Date;
  energyUsedKwh: number | null;
  creditPence: number | null;
};

type HappyHoursData = {
  region: number | null;
  // null when Octopus doesn't say.
  tokenBalance: number | null;
  // Every happy hour Octopus currently lists, with your booked status.
  events: HappyHour[];
  // Every happy hour you booked, including ones no longer listed.
  bookings: HappyHourBooking[];
  // false when Octopus sent no account data, so bookings is empty only
  // because it's unknown, not because nothing is booked.
  bookingsKnown: boolean;
};

type RawHappyHours = {
  savingSessions: {
    events:
      | (RawEvent & {
          tokenCost: number | null;
          capacityStatus: string | null;
        })[]
      | null;
    account: {
      signedUpMeterPoint: { regionId: number } | null;
      tokenBalance: number | null;
      joinedEvents:
        | {
            eventId: string | number;
            eventType: string;
            startAt: string;
            endAt: string;
            energyUsedInKwh: number | null;
            rewardGivenInPence: number | null;
          }[]
        | null;
    } | null;
  } | null;
};

// Booked happy hours that touch or overlap, joined into one stretch.
type HappyBlock = { start: Date; end: Date };

// Whether the export before a happy hour should start: due (read the battery
// now), late (too close to the happy hour to be worth it), or wait.
type HappyExportStatus = "due" | "late" | "wait";

// The settings and battery details the export before a happy hour uses.
type HappyExportInput = {
  chargePowerRate: number;
  chargeStopSOC: number;
  exportPowerRate: number;
  exportStopSOC: number;
  batteryKwh: number;
  maxDischargeKw: number;
};

type SessionStatus = "upcoming" | "in progress" | "ended";

type HistoryDays = 7 | 30 | 365;

// The History heading with its on/off switch and day buttons, shared by the
// Power Down and Happy Hours cards. label names the switch for screen readers.
type HistoryControlsProps = {
  label: string;
  showHistory: boolean;
  onToggle: () => void;
  days: HistoryDays;
  onDaysChange: (days: HistoryDays) => void;
};

type PowerDownSessionsProps = {
  // Adds the session window to Export times with the first preset's settings.
  // Left out when there's no Growatt login, which hides the button.
  onExportDuringSession?: (session: PowerDownSession) => void;
  exportDisabled: boolean;
};

type OctopusProps = { canApply: boolean };

// The dashboard's Octopus column. onExportDuringSession is left out without a
// Growatt login.
type OctopusColumnProps = {
  canApply: boolean;
  onExportDuringSession?: (session: PowerDownSession) => void;
  exportDisabled: boolean;
};

// onChecked runs after each check, e.g. to refresh the slots shown.
// showStatus: false while the Dispatch slots card shows its loading state
// in the status line's place.
type CheckNowProps = { onChecked: () => void; showStatus: boolean };

// withStatus: automatic charging is on, so the status lines are covered too.
type SlotsLoadingProps = { withStatus: boolean };

// undefined while loading.
type AutomationStatusLineProps = {
  status: AutomationStatus | undefined;
  isStale: boolean;
};

type SectionHeadingProps = { children: string };

export type {
  Dispatch,
  CarState,
  SmartDevices,
  HappyBlock,
  HappyExportStatus,
  HappyExportInput,
  Slots,
  ChargeSettings,
  ChargePlan,
  Piece,
  NightPlan,
  Span,
  SlotsData,
  PowerDownSession,
  SavingSessionsData,
  RawEvent,
  RawJoined,
  RawSavingSessions,
  HappyHourCapacity,
  HappyHour,
  HappyHourBooking,
  HappyHoursData,
  RawHappyHours,
  SessionStatus,
  HistoryDays,
  HistoryControlsProps,
  PowerDownSessionsProps,
  OctopusProps,
  OctopusColumnProps,
  CheckNowProps,
  SlotsLoadingProps,
  AutomationStatusLineProps,
  SectionHeadingProps,
};
