import type { FlowLineProps } from "../../types/Dashboard";

// A faint line with dashes running along it while power flows. The dashes
// stand still under prefers-reduced-motion (.flow-dash in index.css).
const FlowLine = ({
  path,
  color,
  isFlowing,
  isReversed = false,
}: FlowLineProps) => (
  <>
    <path className="flow-line" d={path} stroke={color} strokeOpacity={0.3} />
    {isFlowing && (
      <path
        className={`flow-line flow-dash ${isReversed ? "flow-dash-reverse" : ""}`}
        d={path}
        stroke={color}
      />
    )}
  </>
);

export default FlowLine;
