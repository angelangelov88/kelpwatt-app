import { selectClass } from "../growatt/slotOptions";
import type { PercentSelectProps } from "../../types/Automations";

// A labelled 5% dropdown, as on the dashboard's cards, for the happy hour
// forms.
const PercentSelect = ({
  id,
  label,
  value,
  options,
  isDisabled,
  error,
  onChange,
}: PercentSelectProps) => (
  <div className="flex flex-col gap-1.5">
    <label htmlFor={id} className="text-sm text-gray-300">
      {label}
    </label>
    <select
      id={id}
      value={value}
      onChange={(e) => {
        onChange(e.target.value);
      }}
      disabled={isDisabled}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${id}-error` : undefined}
      className={`${selectClass} disabled:opacity-50 disabled:cursor-not-allowed`}
    >
      {options.map((v) => (
        <option key={v} value={v}>
          {v}%
        </option>
      ))}
    </select>
    {error && (
      <p id={`${id}-error`} className="text-xs text-red-400">
        {error}
      </p>
    )}
  </div>
);

export default PercentSelect;
