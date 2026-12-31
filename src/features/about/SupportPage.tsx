import { Link } from "react-router";
import { KOFI_URL } from "../../lib/contactInfo";
import LegalPage from "../legal/LegalPage";
import LegalSection from "../legal/LegalSection";

// How people can support Kelpwatt: a plain link to Ko-fi (no widget or
// script, so nothing is sent to Ko-fi until someone clicks it) and ways to
// help that cost nothing.
const SupportPage = () => (
  <LegalPage title="Support Kelpwatt" showUpdated={false}>
    <p>
      Kelpwatt is free and has no ads. I build and run it myself in my spare
      time. If it saves you money and you&apos;d like to help keep it going, you
      can buy me a coffee on Ko-fi.
    </p>
    <p>
      <a
        href={KOFI_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-sm font-medium text-white bg-violet-600 hover:bg-violet-500 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
      >
        Buy me a coffee on Ko-fi{" "}
        <span className="sr-only">(opens in new tab)</span>
      </a>
    </p>

    <LegalSection title="What it pays for">
      <ul className="list-disc pl-5 flex flex-col gap-2">
        <li>Hosting the website, its server and the database.</li>
        <li>
          Keeping up when Growatt or Octopus change something on their side.
        </li>
        <li>Adding support for more Growatt inverters, such as the SPA.</li>
      </ul>
    </LegalSection>

    <LegalSection title="Other ways to help">
      <ul className="list-disc pl-5 flex flex-col gap-2">
        <li>
          <Link to="/contact" className="text-violet-400 hover:underline">
            Tell me
          </Link>{" "}
          about bugs, or ideas that would make Kelpwatt more useful.
        </li>
        <li>Tell other Growatt and Octopus owners about it.</li>
        <li>
          Have a Growatt inverter Kelpwatt doesn&apos;t support yet? Get in
          touch if you&apos;d like to help test it.
        </li>
      </ul>
    </LegalSection>

    <LegalSection title="Your payment details">
      <p>
        Payments are handled by Ko-fi, so Kelpwatt never sees your card or
        payment details. Ko-fi&apos;s own{" "}
        <a
          href="https://more.ko-fi.com/privacy"
          target="_blank"
          rel="noopener noreferrer"
          className="text-violet-400 hover:underline"
        >
          privacy policy <span className="sr-only">(opens in new tab)</span>
        </a>{" "}
        applies there.
      </p>
    </LegalSection>
  </LegalPage>
);

export default SupportPage;
