import type { RuleId, Settings } from "../types/Api";

// The names of the rules on the Automations page, as their cards and the
// dashboard's links to them show them.
const RULE_TITLES: Record<RuleId, string> = {
  "octopus-slots": "Charge in Octopus slots",
  "happy-charge": "Charge during happy hours",
  "export-evening": "Export every evening",
  "export-daily": "Export every day",
  "happy-export": "Export before happy hours",
  "car-pause": "Pause exports while the car is plugged in",
};

// Whether a rule is switched on in the saved settings.
const isRuleOn = (settings: Settings, rule: RuleId) => {
  switch (rule) {
    case "octopus-slots":
      return settings.automationEnabled;
    case "happy-charge":
      return settings.happyHours.chargeEnabled;
    case "export-evening":
      return settings.automaticExport.enabled;
    case "export-daily":
      return settings.exportEveryDay;
    case "happy-export":
      return settings.happyHours.exportEnabled;
    case "car-pause":
      return settings.pauseExportsForCar;
  }
};

export { RULE_TITLES, isRuleOn };
