import type { SectionHeadingProps } from "../../types/Octopus";

const SectionHeading = ({ children }: SectionHeadingProps) => (
  <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500">
    {children}
  </h4>
);

export default SectionHeading;
