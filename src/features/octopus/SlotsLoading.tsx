import Spinner from "../../components/Spinner";
import type { SlotsLoadingProps } from "../../types/Octopus";

// The Dispatch slots card while it loads. It holds the text the card shows
// with no slots planned, the usual case, unseen, so the card is the same
// size at any width and doesn't jump when the slots come in. One spinner in
// the middle.
const SlotsLoading = ({ withStatus }: SlotsLoadingProps) => (
  <div role="status" className="relative mb-3">
    <div aria-hidden="true" className="invisible flex flex-col gap-3">
      <p className="text-sm">
        {withStatus
          ? "Octopus hasn't planned any slots yet. It can take a few minutes after you plug in. We'll keep checking every 5 minutes."
          : "No upcoming dispatch slots."}
      </p>
      {withStatus && (
        <div className="flex flex-col gap-1 text-xs">
          <p>Last checked 00:00. Checked again every 5 minutes.</p>
          <p>
            Inverter charge times (UK): 00:00-00:00, last changed 1 Dec 00:00
          </p>
        </div>
      )}
    </div>
    <p className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-gray-500">
      <Spinner /> Loading slots from Octopus…
    </p>
  </div>
);

export default SlotsLoading;
