import {
  fetchPlannedDispatches,
  fetchSmartDevices,
  fetchTariffName,
} from "../../../src/lib/octopusApi";
import type { OctopusSlots } from "../../../src/types/Api";
import type { Handler } from "../../../src/types/Server";
import { allowMethods, sendError } from "../../_lib/http";
import { rateLimit } from "../../_lib/rateLimit";
import { requireUser } from "../../_lib/session";
import { connectOctopus, octopusMessage } from "./connect";

// GET → OctopusSlots: Intelligent Octopus's planned charging slots, whether
// the car is plugged in and its make and model, and the tariff's name for the
// dashboard and the Automations page. Accounts without a smart device aren't asked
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
    const [devices, tariffName] = await Promise.all([
      fetchSmartDevices(octopus.token, octopus.account),
      fetchTariffName(octopus.token, octopus.account),
    ]);
    const slots: OctopusSlots = {
      plannedDispatches: devices.hasDevice
        ? await fetchPlannedDispatches(octopus.token, octopus.account)
        : [],
      hasSmartDevice: devices.hasDevice,
      carPluggedIn:
        devices.carState === null ? null : devices.carState === "plugged_in",
      deviceName: devices.deviceName,
      tariffName,
    };
    res.json(slots);
  } catch (err) {
    console.error("octopus slots failed:", octopusMessage(err));
    sendError(res, 502, "octopus_failed", octopusMessage(err));
  }
};

export default handler;
