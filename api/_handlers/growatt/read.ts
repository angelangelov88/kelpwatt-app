import type { BatteryStatus, DayChartReply } from "../../../src/types/Api";
import type { Handler } from "../../../src/types/Server";
import type { GrowattClient } from "../../../src/types/Growatt";
import { checkOrigin } from "../../_lib/csrf";
import { allowMethods, sendError } from "../../_lib/http";
import { rateLimit } from "../../_lib/rateLimit";
import { requireUser } from "../../_lib/session";
import { loadGrowatt } from "../../_lib/userConfig";
import { growattMessage } from "./periods";

// A GET that passes on Growatt's copy of the inverter's figures, which it
// updates about every 5 minutes. They are never stored or logged. name: for
// the error log.
const readHandler =
  (
    name: string,
    read: (client: GrowattClient, serial: string) => Promise<unknown>,
  ): Handler =>
  async (req, res) => {
    if (!allowMethods(req, res, ["GET"]) || !checkOrigin(req, res)) return;
    const user = await requireUser(req, res);
    if (!user) return;
    if (!(await rateLimit(res, "growattRead", user.userId))) return;
    const growatt = await loadGrowatt(user.userId);
    if (!growatt) {
      sendError(
        res,
        409,
        "growatt_not_set_up",
        "Add your Growatt details in Settings first",
      );
      return;
    }
    const { client, serial } = growatt;
    try {
      await client.login();
    } catch {
      sendError(
        res,
        502,
        "growatt_login_failed",
        "Couldn't log in to Growatt. If you changed your Growatt password, update it in Settings",
      );
      return;
    }
    try {
      res.json(await read(client, serial));
    } catch (err) {
      console.error(`growatt ${name} read failed:`, growattMessage(err));
      sendError(res, 502, "growatt_failed", growattMessage(err));
    }
  };

// GET → BatteryStatus: the battery % (for Export until battery % and the
// status strip) and the power flowing now.
const battery = readHandler(
  "battery",
  (client, serial): Promise<BatteryStatus> =>
    client.fetchMixStatus(serial, true),
);

// GET → DayChartReply: today's 5-minute power readings and battery %, for the
// dashboard's chart.
const day = readHandler(
  "day",
  (client, serial): Promise<DayChartReply> => client.fetchDayChart(serial),
);

export { battery, day };
