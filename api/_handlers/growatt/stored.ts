import type { StoredSettings } from "../../../src/types/Api";
import type { Handler } from "../../../src/types/Server";
import { checkOrigin } from "../../_lib/csrf";
import { allowMethods, sendError } from "../../_lib/http";
import { rateLimit } from "../../_lib/rateLimit";
import { requireUser } from "../../_lib/session";
import { loadGrowatt } from "../../_lib/userConfig";
import { growattMessage } from "./periods";

// TEST: GET → StoredSettings: the charge and export times Growatt keeps, from
// the page its own settings dialog opens with. Quick, and no command to the
// inverter, but it may not match the inverter; the dashboard's test card
// compares the two. Passed on, never stored or logged.
const handler: Handler = async (req, res) => {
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
      "Add your Growatt details on the Account page first",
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
      "Couldn't log in to Growatt. If you changed your Growatt password, update it on the Account page",
    );
    return;
  }
  try {
    const body: StoredSettings = await client.fetchStoredSettings(serial);
    res.json(body);
  } catch (err) {
    console.error("growatt stored read failed:", growattMessage(err));
    sendError(res, 502, "growatt_failed", growattMessage(err));
  }
};

export default handler;
