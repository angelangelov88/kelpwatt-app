import { queryOptions, useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "../../lib/apiClient";
import type {
  CancelResult,
  HappyHourJson,
  HappyHours,
  JoinBody,
} from "../../types/Api";
import type { HappyHour, HappyHoursData } from "../../types/Octopus";

// The server sends the dates as ISO strings.
const toHappyHour = (h: HappyHourJson): HappyHour => ({
  ...h,
  startAt: new Date(h.startAt),
  endAt: new Date(h.endAt),
});

const fetchHappyHours = async (): Promise<HappyHoursData> => {
  const data = await apiRequest<HappyHours>("octopus/happyHours");
  return {
    region: data.region,
    tokenBalance: data.tokenBalance,
    bookingsKnown: data.bookingsKnown,
    events: data.events.map(toHappyHour),
    bookings: data.bookings.map((b) => ({
      ...b,
      startAt: new Date(b.startAt),
      endAt: new Date(b.endAt),
    })),
  };
};

// Loaded when the dashboard opens, like the Power Down card. Shared with the
// status strip.
const happyHoursQueryOptions = queryOptions({
  queryKey: ["octopus", "happyHours"],
  queryFn: fetchHappyHours,
  retry: false,
  staleTime: 60_000,
  refetchOnWindowFocus: false,
});

const useHappyHours = () => useQuery(happyHoursQueryOptions);

// The caller reloads the happy hours on success.
const useBookHappyHour = () =>
  useMutation({
    mutationFn: (eventCode: string) =>
      apiRequest("octopus/book", {
        method: "POST",
        body: { eventCode } satisfies JoinBody,
      }),
  });

// Resolves with whether Octopus confirmed the booking is gone.
const useCancelHappyHour = () =>
  useMutation({
    mutationFn: (eventCode: string) =>
      apiRequest<CancelResult>("octopus/cancel", {
        method: "POST",
        body: { eventCode } satisfies JoinBody,
      }),
  });

export { happyHoursQueryOptions, useBookHappyHour, useCancelHappyHour };
export default useHappyHours;
