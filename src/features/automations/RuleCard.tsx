import { useState } from "react";
import { useLocation } from "react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import FormAlert from "../../components/FormAlert";
import InfoTip from "../../components/InfoTip";
import useToast from "../../contexts/useToast";
import { apiRequest } from "../../lib/apiClient";
import { RULE_TITLES } from "../../lib/automationRules";
import type { Settings } from "../../types/Api";
import type { RuleCardProps } from "../../types/Automations";
import { SETTINGS_KEY } from "../settings/useSettings";
import LastRun from "./LastRun";
import RuleSwitch from "./RuleSwitch";

// A rule that runs by itself: its switch, when it runs, its last result and
// its Edit form. The switch saves straight away, keeping the saved times and
// levels, so unsaved edits in the form stay unsaved. Outlined when a link
// opened the page at it (#id).
const RuleCard = ({
  id,
  when,
  blocker,
  isOn,
  request,
  lastRun,
  tip,
  children,
}: RuleCardProps) => {
  const title = RULE_TITLES[id];
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { hash } = useLocation();
  const [isEditing, setIsEditing] = useState(false);

  const toggle = useMutation({
    mutationFn: (turnOn: boolean) => {
      const { path, body } = request(turnOn);
      return apiRequest<Settings>(path, { method: "PUT", body });
    },
    onSuccess: (settings, turnOn) => {
      queryClient.setQueryData(SETTINGS_KEY, settings);
      showToast(`${title} turned ${turnOn ? "on" : "off"}`, "success");
    },
  });

  const handleToggle = () => {
    toggle.mutate(!isOn);
  };

  const handleEdit = () => {
    setIsEditing(!isEditing);
  };

  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={`scroll-mt-20 rounded-2xl bg-gray-900 border p-5 flex flex-col gap-3 ${hash === `#${id}` ? "border-violet-400" : "border-gray-800"}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex items-center gap-2">
            <h3
              id={`${id}-title`}
              tabIndex={-1}
              className="text-base font-semibold text-strong focus:outline-none"
            >
              {title}
            </h3>
            {tip && <InfoTip label={title}>{tip}</InfoTip>}
          </div>
          <p id={`${id}-when`} className="text-sm text-gray-400">
            {blocker ?? when}
          </p>
          <LastRun entry={lastRun} />
        </div>
        <RuleSwitch
          isOn={isOn}
          isDisabled={toggle.isPending || (!isOn && blocker !== null)}
          labelledBy={`${id}-title`}
          describedBy={`${id}-when`}
          onToggle={handleToggle}
        />
      </div>
      {toggle.error && <FormAlert message={toggle.error.message} />}
      {children && (
        <>
          <button
            type="button"
            onClick={handleEdit}
            aria-expanded={isEditing}
            aria-controls={`${id}-edit`}
            className="self-start text-sm text-violet-400 hover:underline"
          >
            {isEditing ? "Close" : "Edit"}{" "}
            <span className="sr-only">{title}</span>
          </button>
          {isEditing && (
            <div id={`${id}-edit`} className="border-t border-gray-800 pt-4">
              {children}
            </div>
          )}
        </>
      )}
    </section>
  );
};

export default RuleCard;
