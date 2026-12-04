import { queryOptions, useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "../../lib/apiClient";
import type { JoinBody, SavingSessions, SessionJson } from "../../types/Api";
import type { PowerDownSession, SavingSessionsData } from "../../types/Octopus";

// The server sends the dates as ISO strings.
const toSession = (s: SessionJson): PowerDownSession => ({
  ...s,
  startAt: new Date(s.startAt),
  endAt: new Date(s.endAt),
});

const fetchSessions = async (): Promise<SavingSessionsData> => {
  const data = await apiRequest<SavingSessions>("octopus/sessions");
  return {
    region: data.region,
    events: data.events.map(toSession),
    joined: data.joined.map(toSession),
  };
};

// Loaded when the dashboard opens (it's only shown with an Octopus login),
// then again with Load or Refresh. Not on window focus, like the slots.
const savingSessionsQueryOptions = queryOptions({
  queryKey: ["octopus", "savingSessions"],
  queryFn: fetchSessions,
  retry: false,
  staleTime: 60_000,
  refetchOnWindowFocus: false,
});

const useSavingSessions = () => useQuery(savingSessionsQueryOptions);

// The caller reloads the sessions on success.
const useJoinSession = () =>
  useMutation({
    mutationFn: (eventCode: string) =>
      apiRequest("octopus/join", {
        method: "POST",
        body: { eventCode } satisfies JoinBody,
      }),
  });

export { savingSessionsQueryOptions, useJoinSession };
export default useSavingSessions;
