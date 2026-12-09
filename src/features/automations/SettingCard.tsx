import { useLocation } from "react-router";
import InfoTip from "../../components/InfoTip";
import type { SettingCardProps } from "../../types/Automations";

// Saved values the rules and the dashboard use, with their form. Outlined
// when a link opened the page at it (#id).
const SettingCard = ({
  id,
  title,
  description,
  tip,
  children,
}: SettingCardProps) => {
  const { hash } = useLocation();
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={`scroll-mt-20 rounded-2xl bg-gray-900 border p-5 flex flex-col gap-4 ${hash === `#${id}` ? "border-violet-400" : "border-gray-800"}`}
    >
      <div className="flex flex-col gap-1">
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
        <p className="text-sm text-gray-400">{description}</p>
      </div>
      {children}
    </section>
  );
};

export default SettingCard;
