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
        // Ko-fi's own button colours. Its white text on this blue is too
        // faint for WCAG, so the text uses Ko-fi's dark outline colour.
        className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-bold text-[#202020] bg-[#72A4F2] hover:bg-[#8AB4F5] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#72A4F2]"
      >
        <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
          <path
            d="M4 7h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V7z"
            fill="white"
            stroke="#202020"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M16 9h1.5a2.5 2.5 0 0 1 0 5H16"
            fill="none"
            stroke="#202020"
            strokeWidth="1.5"
          />
          <path
            d="M10 15.2s-3-1.8-3-3.6a1.5 1.5 0 0 1 3-.4 1.5 1.5 0 0 1 3 .4c0 1.8-3 3.6-3 3.6z"
            fill="#FF5A16"
          />
        </svg>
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
