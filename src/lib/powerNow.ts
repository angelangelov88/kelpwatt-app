import type { PowerFlow } from "../types/Growatt";

// Power now: when to read Growatt again, and the figures in words. Free of
// React, like the rest of src/lib.

const MINUTE_MS = 60_000;
// Growatt's dataloggers upload every 5 minutes unless set otherwise.
const DEFAULT_UPLOAD_MS = 5 * MINUTE_MS;
// Read this long after an upload is due, so it has landed.
const AFTER_UPLOAD_MS = 30_000;
// An upload that's late is looked for again this often.
const OVERDUE_WAIT_MS = 2 * MINUTE_MS;
// Upload times kept to work out how often the datalogger uploads.
const KEEP_UPLOADS = 5;
// Below this, a figure shows as 0.0 kW and its line doesn't move.
const FLOWING_KW = 0.05;

// How often the datalogger uploads: the shortest gap between the uploads seen,
// as reads can miss some. 1 to 5 minutes; 5 until two have been seen.
const uploadEvery = (uploads: number[]) => {
  let gap = DEFAULT_UPLOAD_MS;
  for (let i = 1; i < uploads.length; i++)
    gap = Math.min(gap, uploads[i] - uploads[i - 1]);
  return Math.max(MINUTE_MS, gap);
};

// The upload times with a new one added, oldest first. Unchanged if it's the
// latest already.
const addUpload = (uploads: number[], at: number) =>
  uploads.length > 0 && uploads[uploads.length - 1] === at
    ? uploads
    : [...uploads, at].slice(-KEEP_UPLOADS);

// When to read again, after a read at readAt: shortly after the next upload
// is due, but never within a minute of the last read. Without upload times,
// 5½ minutes after the read.
const nextReadAt = (readAt: number, uploads: number[]) => {
  if (uploads.length === 0) return readAt + DEFAULT_UPLOAD_MS + AFTER_UPLOAD_MS;
  const expected =
    uploads[uploads.length - 1] + uploadEvery(uploads) + AFTER_UPLOAD_MS;
  return expected > readAt
    ? Math.max(expected, readAt + MINUTE_MS)
    : readAt + OVERDUE_WAIT_MS;
};

const isFlowing = (kw: number) => kw >= FLOWING_KW;

const formatKw = (kw: number) => `${(isFlowing(kw) ? kw : 0).toFixed(1)} kW`;

// The picture in words, for screen readers.
const describePower = (power: PowerFlow, soc: number) => {
  const battery = isFlowing(power.batteryCharge)
    ? `battery charging ${formatKw(power.batteryCharge)}`
    : isFlowing(power.batteryDischarge)
      ? `battery discharging ${formatKw(power.batteryDischarge)}`
      : "battery idle";
  const grid = isFlowing(power.gridExport)
    ? `exporting ${formatKw(power.gridExport)} to the grid`
    : isFlowing(power.gridImport)
      ? `importing ${formatKw(power.gridImport)} from the grid`
      : "nothing to or from the grid";
  return `Solar ${formatKw(power.solar)}, ${battery} at ${String(soc)}%, home using ${formatKw(power.home)}, ${grid}`;
};

export {
  DEFAULT_UPLOAD_MS,
  addUpload,
  nextReadAt,
  isFlowing,
  formatKw,
  describePower,
};
