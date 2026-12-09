import Spinner from "./Spinner";
import type { PageLoadingProps } from "../types/Common";

// A spinner in the middle of the page, while what decides the page loads.
const PageLoading = ({ label }: PageLoadingProps) => (
  <div
    role="status"
    className="flex-1 flex items-center justify-center gap-2 text-sm text-gray-400"
  >
    <Spinner />
    {label}
  </div>
);

export default PageLoading;
