import type { FlowNodeProps } from "../../types/Dashboard";

// One circle in Power now: the figure, with its name (and the extra line, if
// any) under it.
const FlowNode = ({ x, y, color, value, label, extra }: FlowNodeProps) => (
  <>
    <circle
      cx={x}
      cy={y}
      r={40}
      className="fill-gray-900"
      stroke={color}
      strokeWidth={3}
    />
    <text
      x={x}
      y={y + (extra ? -5 : 2)}
      textAnchor="middle"
      className="fill-strong text-[17px] font-bold"
    >
      {value}
    </text>
    <text
      x={x}
      y={y + (extra ? 11 : 18)}
      textAnchor="middle"
      className="fill-gray-400 text-[13.5px] font-medium"
    >
      {label}
    </text>
    {extra && (
      <text
        x={x}
        y={y + 25}
        textAnchor="middle"
        className="fill-gray-400 text-[13.5px] font-medium"
      >
        {extra}
      </text>
    )}
  </>
);

export default FlowNode;
