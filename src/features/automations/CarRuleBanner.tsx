// With Octopus: the one rule every automatic export follows, and what Pause
// exports while the car is plugged in adds to it. The rules' own hints leave
// it out.
const CarRuleBanner = () => (
  <div
    role="note"
    className="rounded-2xl bg-gray-900 border border-violet-800/60 p-5 text-sm text-gray-400"
  >
    <p>
      <span className="font-medium text-gray-200">Your car comes first.</span>{" "}
      While Intelligent Octopus has charging planned, which we take to mean your
      car is plugged in, automatic exports don&apos;t start, and one that&apos;s
      running stops within 5 minutes. This covers Export every evening and
      Export before happy hours. With Pause exports while the car is plugged in
      on, they also pause whenever Octopus says your car is plugged in.
    </p>
  </div>
);

export default CarRuleBanner;
