import { useEffect, useRef, useState } from "react";
import {
  POINTS_PER_HOUR,
  POWER_SERIES,
  SOC_SERIES,
  hourStep,
  kwScale,
  linePath,
  pointTime,
} from "../../lib/dayChart";
import type { DayChartPlotProps } from "../../types/Dashboard";

const HEIGHT = 200;
// Room for the kW labels on the left, the % labels on the right and the
// times underneath.
const PAD = { left: 40, right: 34, top: 8, bottom: 20 };
// Below this width, half the kW labels and wider gaps between times.
const NARROW_PX = 420;

// kW with at most two decimals and no trailing zeros: 0.5, 1, 2.5.
const formatTick = (kw: number) => String(Number(kw.toFixed(2)));

// Today's lines on one kW axis, with the battery % dashed on a right-hand
// axis, from midnight to the latest reading so the chart is always full
// width. Drawn at the box's real pixel size and again when it changes size,
// so text and lines stay sharp and the same size at any width.
const DayChartPlot = ({ chart, shown }: DayChartPlotProps) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.round(entry.contentRect.width));
    });
    observer.observe(box);
    return () => {
      observer.disconnect();
    };
  }, []);

  const last = chart.soc.length - 1;
  const isNarrow = width < NARROW_PX;
  const plotWidth = Math.max(width - PAD.left - PAD.right, 0);
  const bottom = HEIGHT - PAD.bottom;
  const plotHeight = bottom - PAD.top;
  const x = (i: number) => PAD.left + (i / last) * plotWidth;

  const shownPower = POWER_SERIES.filter(({ key }) => shown[key]);
  const { top, step } = kwScale(shownPower.map(({ key }) => chart.power[key]));
  const yKw = (kw: number) => bottom - (Math.min(kw, top) / top) * plotHeight;
  const ySoc = (soc: number) => bottom - (soc / 100) * plotHeight;
  const kwTicks = [0, 1, 2, 3, 4]
    .filter((n) => !isNarrow || n % 2 === 0)
    .map((n) => n * step);

  const hours = hourStep(
    (plotWidth / last) * POINTS_PER_HOUR,
    isNarrow ? 52 : 44,
  );
  const hourTicks: number[] = [];
  for (let i = 0; i <= last; i += hours * POINTS_PER_HOUR) hourTicks.push(i);

  return (
    <div ref={boxRef} className="w-full" style={{ height: HEIGHT }}>
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          viewBox={`0 0 ${String(width)} ${String(HEIGHT)}`}
          role="img"
          aria-label={`Today's power in kW from 00:00 to ${pointTime(last)}, with the battery % on the right. Today's totals are on the buttons below.`}
          className="block text-[10px]"
        >
          {kwTicks.map((kw) => (
            <g key={kw}>
              <line
                x1={PAD.left}
                x2={PAD.left + plotWidth}
                y1={yKw(kw)}
                y2={yKw(kw)}
                className="stroke-gray-800"
              />
              <text
                x={PAD.left - 4}
                y={yKw(kw)}
                textAnchor="end"
                dominantBaseline="middle"
                className="fill-gray-400"
              >
                {formatTick(kw)} kW
              </text>
            </g>
          ))}
          {shown.soc &&
            [0, 50, 100].map((soc) => (
              <text
                key={soc}
                x={PAD.left + plotWidth + 4}
                y={ySoc(soc)}
                dominantBaseline="middle"
                className="fill-gray-400"
              >
                {soc}%
              </text>
            ))}
          {hourTicks.map((i) => (
            <text
              key={i}
              x={x(i)}
              y={HEIGHT - 4}
              textAnchor="middle"
              className="fill-gray-400"
            >
              {pointTime(i)}
            </text>
          ))}

          {shownPower.map(({ key, color }) => {
            const line = linePath(
              chart.power[key].map((kw, i) => [x(i), yKw(kw)]),
            );
            return (
              <g key={key}>
                <path
                  d={`${line}L${x(last).toFixed(1)},${String(bottom)}L${String(PAD.left)},${String(bottom)}Z`}
                  fill={color}
                  fillOpacity={0.12}
                />
                <path
                  d={line}
                  fill="none"
                  stroke={color}
                  strokeWidth={1.5}
                  strokeLinejoin="round"
                />
              </g>
            );
          })}
          {shown.soc && (
            <path
              d={linePath(
                chart.soc.map((soc, i) =>
                  soc === null ? null : [x(i), ySoc(soc)],
                ),
              )}
              fill="none"
              stroke={SOC_SERIES.color}
              strokeWidth={1.5}
              strokeDasharray="4 3"
            />
          )}
        </svg>
      )}
    </div>
  );
};

export default DayChartPlot;
