import { useCallback, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import useGrowatt, {
  CHARGE_KEY,
  DISCHARGE_KEY,
  fetchGrowattCopy,
} from "./useGrowatt";
import { useSlotForm } from "./useSlotForm";
import useInverterRead from "./useInverterRead";
import useExportPresets from "./useExportPresets";
import useToast from "../../contexts/useToast";
import { sessionToSlot } from "../../lib/savingSessions";
import type { UseQueryResult } from "@tanstack/react-query";
import type { ChargePeriods, SlotState } from "../../types/Growatt";
import type { PowerDownSession } from "../../types/Octopus";

// A slot as [start, end) minutes, with end past midnight (above 1440) if it wraps.
const slotRange = (s: SlotState): [number, number] => {
  const start = Number(s.startHour) * 60 + Number(s.startMin);
  let end = Number(s.endHour) * 60 + Number(s.endMin);
  if (end <= start) end += 24 * 60;
  return [start, end];
};

const slotsOverlap = (a: SlotState, b: SlotState) => {
  const [aStart, aEnd] = slotRange(a);
  const [bStart, bEnd] = slotRange(b);
  // Also compare a day either side, for slots that wrap past midnight.
  return [-1440, 0, 1440].some(
    (shift) => aStart < bEnd + shift && bStart + shift < aEnd,
  );
};

const formatSlot = (s: SlotState) =>
  `${s.startHour}:${s.startMin}–${s.endHour}:${s.endMin}`;

// Opening the dashboard loads the settings again once they're older than
// this. Sooner, the cards show what's cached.
const CACHE_MS = 5 * 60_000;

const isFresh = (query: UseQueryResult<ChargePeriods>) =>
  query.data !== undefined && Date.now() - query.dataUpdatedAt < CACHE_MS;

// The Charge times and Export times forms. They live on the dashboard, not in
// the Growatt column, because "Export during this session" in the Octopus
// column fills the Export times form. hasGrowatt: the settings are loaded when
// the dashboard opens only once there's a Growatt login.
const useInverterForms = (hasGrowatt: boolean) => {
  const {
    setChargePeriodsMutation,
    chargePeriodsQuery,
    dischargePeriodsQuery,
    setDischargeMutation,
  } = useGrowatt();

  const chargeForm = useSlotForm("35", "95");
  const chargeReader = useInverterRead(chargePeriodsQuery, chargeForm);
  const dischargeForm = useSlotForm("95", "20");
  const dischargeReader = useInverterRead(dischargePeriodsQuery, dischargeForm);

  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { high } = useExportPresets();
  const exportTimesRef = useRef<HTMLDivElement>(null);
  // A session slot to add once Export times finishes loading. A ref, not state:
  // it doesn't affect rendering, it's just a pending action.
  const pendingSessionSlot = useRef<SlotState | null>(null);
  const hasAutoLoaded = useRef(false);

  // Fill both cards once when the dashboard opens, unless the cache is
  // fresh, from one read of Growatt's copy of the settings: under a second,
  // where the inverter takes about 5s a card. Load reads the inverter. If the
  // copy fails, each card reads the inverter instead (queued in useGrowatt,
  // Charge times first). No dependency list: the readers change on every
  // render, and the ref makes it run once.
  useEffect(() => {
    if (!hasGrowatt || hasAutoLoaded.current) return;
    hasAutoLoaded.current = true;
    const chargeIsFresh = isFresh(chargePeriodsQuery);
    const dischargeIsFresh = isFresh(dischargePeriodsQuery);
    if (chargeIsFresh && dischargeIsFresh) return;
    const copy = fetchGrowattCopy();
    if (!chargeIsFresh)
      void chargeReader.fill(async () => {
        const { charge } = await copy;
        queryClient.setQueryData(CHARGE_KEY, charge);
        return charge;
      });
    if (!dischargeIsFresh)
      void dischargeReader.fill(async () => {
        const { discharge } = await copy;
        queryClient.setQueryData(DISCHARGE_KEY, discharge);
        return discharge;
      });
  });

  // Fills the Export times form only; the user reviews it and presses Apply.
  // Memoised because the pending-slot effect below depends on it.
  const addSessionSlot = useCallback(
    (slot: SlotState) => {
      const clash = dischargeForm.slots.find((s) => slotsOverlap(s, slot));
      if (clash) {
        showToast(
          `Export times already has ${formatSlot(clash)}, which overlaps this session`,
          "error",
        );
        return;
      }
      if (!dischargeForm.canAddSlot) {
        showToast(
          "Export times already has 6 slots — remove one first",
          "error",
        );
        return;
      }
      // The session's own times, with the first preset's power and stop.
      dischargeForm.appendSlot(
        String(high.powerRate),
        String(high.stopSOC),
        slot,
      );
      showToast(
        `Added ${formatSlot(slot)} to Export times with ${high.name}'s power and stop level — review it and press Apply`,
        "info",
      );
      exportTimesRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    },
    [dischargeForm, showToast, high],
  );

  const exportDuringSession = (session: PowerDownSession) => {
    const slot = sessionToSlot(session);
    if (dischargeForm.isLoaded) {
      addSessionSlot(slot);
      return;
    }
    pendingSessionSlot.current = slot;
    dischargeReader.read();
  };

  // Once Export times has loaded, add the waiting slot; drop it if the load
  // failed (the card already shows the read error). This runs after the render
  // that loaded the form, so the overlap check sees the loaded slots.
  useEffect(() => {
    const slot = pendingSessionSlot.current;
    if (!slot || dischargeReader.isReading) return;
    pendingSessionSlot.current = null;
    if (dischargeForm.isLoaded) addSessionSlot(slot);
  }, [dischargeForm.isLoaded, dischargeReader.isReading, addSessionSlot]);

  return {
    chargeForm,
    chargeReader,
    setChargePeriodsMutation,
    dischargeForm,
    dischargeReader,
    setDischargeMutation,
    exportTimesRef,
    exportDuringSession,
    // The session button waits while Export times is busy.
    isExportBusy: dischargeReader.isReading || setDischargeMutation.isPending,
  };
};

export default useInverterForms;
