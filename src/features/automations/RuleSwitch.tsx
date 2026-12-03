import type { RuleSwitchProps } from "../../types/Automations";

// A rule's on/off switch.
const RuleSwitch = ({
  isOn,
  isDisabled,
  labelledBy,
  describedBy,
  onToggle,
}: RuleSwitchProps) => (
  <button
    type="button"
    role="switch"
    aria-checked={isOn}
    aria-labelledby={labelledBy}
    aria-describedby={describedBy}
    disabled={isDisabled}
    onClick={onToggle}
    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400 disabled:opacity-40 disabled:cursor-not-allowed ${
      isOn ? "bg-violet-600" : "bg-gray-700"
    }`}
  >
    <span
      aria-hidden="true"
      className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
        isOn ? "translate-x-5" : "translate-x-0.5"
      }`}
    />
  </button>
);

export default RuleSwitch;
