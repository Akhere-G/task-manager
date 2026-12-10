import { Link } from "react-router-dom";
import { useCookieConsent } from "../../context/CookieConsentContext";

const scrollToTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

const Footer = () => {
  const { openPreferences } = useCookieConsent();
  const year = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t border-border bg-surface px-4 py-4 md:px-8">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 text-xs text-text-sub">
        <p>&copy; {year} TaskFlow</p>
        <div className="flex flex-wrap gap-6">
          <Link
            onClick={scrollToTop}
            to="/privacy"
            className="hover:text-brand"
          >
            Privacy
          </Link>
          <Link onClick={scrollToTop} to="/terms" className="hover:text-brand">
            Terms
          </Link>
          <button
            type="button"
            onClick={openPreferences}
            className="cursor-pointer hover:text-brand"
          >
            Cookie settings
          </button>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
