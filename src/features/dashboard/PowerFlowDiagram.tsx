import FlowLine from "./FlowLine";
import FlowNode from "./FlowNode";
import { describePower, formatKw, isFlowing } from "../../lib/powerNow";
import type { PowerFlowDiagramProps } from "../../types/Dashboard";

// Solar at the top, the battery on the left, home on the right and the grid
// at the bottom, each joined to the middle. The lines are drawn towards the
// middle for what comes in (solar, battery discharge, grid import) and away
// from it for what goes out. Colours as in Growatt's day chart (--flow-* in
// index.css).
const PowerFlowDiagram = ({ power, soc }: PowerFlowDiagramProps) => {
  const isCharging = isFlowing(power.batteryCharge);
  const isDischarging = !isCharging && isFlowing(power.batteryDischarge);
  const isExporting = isFlowing(power.gridExport);
  const isImporting = !isExporting && isFlowing(power.gridImport);
  const batteryColor = isCharging
    ? "var(--flow-charge)"
    : "var(--flow-discharge)";
  const gridColor = isImporting ? "var(--flow-import)" : "var(--flow-export)";

  return (
    <svg
      viewBox="0 0 300 240"
      role="img"
      aria-label={describePower(power, soc)}
      className="power-now-figure block w-full h-auto"
    >
      <FlowLine
        path="M150 82 V120"
        color="var(--flow-solar)"
        isFlowing={isFlowing(power.solar)}
      />
      <FlowLine
        path="M82 120 H150"
        color={batteryColor}
        isFlowing={isCharging || isDischarging}
        isReversed={isCharging}
      />
      <FlowLine
        path="M150 120 H218"
        color="var(--flow-home)"
        isFlowing={isFlowing(power.home)}
      />
      <FlowLine
        path="M150 120 V158"
        color={gridColor}
        isFlowing={isExporting || isImporting}
        isReversed={isImporting}
      />
      <circle cx={150} cy={120} r={5} className="fill-gray-400" />
      <FlowNode
        x={150}
        y={42}
        color="var(--flow-solar)"
        value={formatKw(power.solar)}
        label="Solar"
      />
      <FlowNode
        x={42}
        y={120}
        color={batteryColor}
        value={formatKw(
          isCharging ? power.batteryCharge : power.batteryDischarge,
        )}
        label="Battery"
        extra={`${String(soc)}%`}
      />
      <FlowNode
        x={258}
        y={120}
        color="var(--flow-home)"
        value={formatKw(power.home)}
        label="Home"
      />
      <FlowNode
        x={150}
        y={198}
        color={gridColor}
        value={formatKw(isImporting ? power.gridImport : power.gridExport)}
        label="Grid"
        extra={isImporting ? "import" : isExporting ? "export" : undefined}
      />
    </svg>
  );
};

export default PowerFlowDiagram;
