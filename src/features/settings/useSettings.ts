import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "../../lib/apiClient";
import type { Settings } from "../../types/Api";

const SETTINGS_KEY = ["settings"];

// The overnight charge window, power rate, stop SOC and automation switch.
// Fresh for a minute, so the cards that mount once the dashboard has them
// don't each fetch them again. Saves update the cache themselves.
const useSettings = () =>
  useQuery({
    queryKey: SETTINGS_KEY,
    queryFn: () => apiRequest<Settings>("settings"),
    staleTime: 60_000,
  });

export default useSettings;
export { SETTINGS_KEY };
