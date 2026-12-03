import { useLocation } from "react-router";
import AuthenticatorSection from "./AuthenticatorSection";
import PasswordSection from "./PasswordSection";

// How the user logs in: the password and the authenticator app together.
// Outlined when a link opened the page at it (#sign-in).
const SignInCard = () => {
  const { hash } = useLocation();
  return (
    <section
      id="sign-in"
      aria-labelledby="sign-in-heading"
      className={`scroll-mt-20 rounded-2xl bg-gray-900 border p-6 flex flex-col gap-6 ${hash === "#sign-in" ? "border-violet-400" : "border-gray-800"}`}
    >
      <h2
        id="sign-in-heading"
        tabIndex={-1}
        className="text-base font-semibold text-strong focus:outline-none"
      >
        Sign-in
      </h2>
      <PasswordSection />
      <div className="border-t border-gray-800 pt-6">
        <AuthenticatorSection />
      </div>
    </section>
  );
};

export default SignInCard;
