import {
  fetchPlannedDispatches,
  fetchTariffName,
  hasSmartDevice,
} from "../../../src/lib/octopusApi";
import type { OctopusSlots } from "../../../src/types/Api";
import type { Handler } from "../../../src/types/Server";
import { allowMethods, sendError } from "../../_lib/http";
import { rateLimit } from "../../_lib/rateLimit";
import { requireUser } from "../../_lib/session";
import { connectOctopus, octopusMessage } from "./connect";

// GET → OctopusSlots: Intelligent Octopus's planned charging slots, and the
// tariff's name for the dashboard. Accounts without a smart device aren't asked
// for slots, so they get no error.
const handler: Handler = async (req, res) => {
  if (!allowMethods(req, res, ["GET"])) return;
  const user = await requireUser(req, res);
  if (!user) return;
  if (!(await rateLimit(res, "octopusRead", user.userId))) return;
  const octopus = await connectOctopus(user.userId, res);
  if (!octopus) return;
  try {
    // Neither throws: each falls back if Octopus won't say.
    const [hasDevice, tariffName] = await Promise.all([
      hasSmartDevice(octopus.token, octopus.account),
      fetchTariffName(octopus.token, octopus.account),
    ]);
    const slots: OctopusSlots = {
      plannedDispatches: hasDevice
        ? await fetchPlannedDispatches(octopus.token, octopus.account)
        : [],
      hasSmartDevice: hasDevice,
      tariffName,
    };
    res.json(slots);
  } catch (err) {
    console.error("octopus slots failed:", octopusMessage(err));
    sendError(res, 502, "octopus_failed", octopusMessage(err));
  }
};

export default handler;
