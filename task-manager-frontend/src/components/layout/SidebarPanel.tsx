import { useCookieConsent } from "../../context/CookieConsentContext";
import { SidebarNav } from "./SidebarNav";

interface SidebarPanelProps {
  onNavigate?: () => void;
}

export function SidebarPanel({ onNavigate }: SidebarPanelProps) {
  const { openPreferences } = useCookieConsent();

  const handleCookieSettings = () => {
    openPreferences();
    onNavigate?.();
  };

  return (
    <>
      <p className="px-4 pt-4 text-lg font-semibold text-brand">
        Task<span className="text-text-main">Flow</span>
      </p>
      <SidebarNav onNavigate={onNavigate} />
      <button
        type="button"
        onClick={handleCookieSettings}
        className="mx-5 mb-3 self-start rounded-md px-1 text-xs text-text-sub hover:text-text-main hover:underline"
      >
        Cookie settings
      </button>
    </>
  );
}
