import { Link } from "react-router";
import useSettings from "../features/settings/useSettings";
import { RULE_TITLES, isRuleOn } from "../lib/automationRules";
import type { RuleFooterProps } from "../types/Common";

// The end of a dashboard card: whether its rules are on, and a link to them
// on the Automations page. Nothing until the settings load.
const RuleFooter = ({ rules }: RuleFooterProps) => {
  const { data: settings } = useSettings();
  if (!settings || rules.length === 0) return null;
  const [first] = rules;

  return (
    <div className="mt-4 pt-3 border-t border-gray-800 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-gray-400">
      <p className="flex flex-wrap gap-x-3 gap-y-1">
        {rules.map((rule) => {
          const isOn = isRuleOn(settings, rule);
          return (
            <span key={rule}>
              {RULE_TITLES[rule]}:{" "}
              <span
                className={`font-medium ${isOn ? "text-emerald-400" : "text-gray-300"}`}
              >
                {isOn ? "On" : "Off"}
              </span>
            </span>
          );
        })}
      </p>
      <Link
        to={`/automations#${first}`}
        className="text-violet-400 hover:underline"
      >
        Automate… <span className="sr-only">{RULE_TITLES[first]}</span>
      </Link>
    </div>
  );
};

export default RuleFooter;
