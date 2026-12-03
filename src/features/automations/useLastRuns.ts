import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "../../lib/apiClient";
import type { LastRuns } from "../../types/Api";

// Each rule's latest activity log entry. Fetched again whenever the page
// opens, so it shows what just happened.
const useLastRuns = () =>
  useQuery({
    queryKey: ["automation", "runs"],
    queryFn: () => apiRequest<LastRuns>("automation?view=runs"),
    staleTime: 0,
  });

export default useLastRuns;
