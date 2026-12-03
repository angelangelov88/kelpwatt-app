import { useMutation, useQueryClient } from "@tanstack/react-query";
import useSettings, { SETTINGS_KEY } from "../settings/useSettings";
import useToast from "../../contexts/useToast";
import { apiRequest } from "../../lib/apiClient";
import type {
  DashboardSection,
  DashboardSections,
  Settings,
} from "../../types/Api";

const DASHBOARD_KEY = ["settings", "dashboard"];

// Which parts of the status strip are shown, saved in the user's settings so
// every device follows. A change shows straight away and is put back if the
// save fails. sections: undefined until the settings have loaded.
const useDashboardSections = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { data: settings } = useSettings();

  const { mutate } = useMutation({
    mutationKey: DASHBOARD_KEY,
    mutationFn: (dashboard: DashboardSections) =>
      apiRequest<Settings>("settings?part=dashboard", {
        method: "PUT",
        body: dashboard,
      }),
    onMutate: async (dashboard) => {
      await queryClient.cancelQueries({ queryKey: SETTINGS_KEY });
      const before = queryClient.getQueryData<Settings>(SETTINGS_KEY);
      queryClient.setQueryData<Settings>(
        SETTINGS_KEY,
        (old) => old && { ...old, dashboard },
      );
      return { before };
    },
    // Only the latest change's reply, so a quick Hide then Show isn't undone
    // by the first reply arriving.
    onSuccess: (saved) => {
      if (queryClient.isMutating({ mutationKey: DASHBOARD_KEY }) === 1)
        queryClient.setQueryData(SETTINGS_KEY, saved);
    },
    onError: (_error, _dashboard, context) => {
      if (context?.before)
        queryClient.setQueryData(SETTINGS_KEY, context.before);
      showToast("Couldn't save that change, try again", "error");
    },
  });

  const sections = settings?.dashboard;

  const setShown = (section: DashboardSection, isShown: boolean) => {
    if (!sections) return;
    const updated = { ...sections, [section]: isShown };
    mutate(updated);
  };

  return { sections, setShown };
};

export default useDashboardSections;
