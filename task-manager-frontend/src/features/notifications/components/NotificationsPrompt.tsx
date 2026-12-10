import { useEffect, useState } from "react";

import {
  checkSubscriptionStatus,
  ensureServiceWorker,
  registerAndSubscribe,
} from "../utils";
import useSubscribe from "../hooks/useSubscribe";
import { trackEvent } from "../../../services/analytics";
import { useToast } from "../../../context/ToastContext";

export default function NotificationsPrompt() {
  const [showPrompt, setShowPrompt] = useState(false);
  const { mutateAsync: subscribe } = useSubscribe();
  const { showError } = useToast();

  useEffect(() => {
    const initialiseNotifications = async () => {
      try {
        await ensureServiceWorker();
        const isSubscribed = await checkSubscriptionStatus();
        setShowPrompt(!isSubscribed);
      } catch (error) {
        console.error("Failed to initialise notification checks:", error);
      }
    };

    initialiseNotifications();
  }, []);

  if (!showPrompt) {
    return null;
  }

  const handleSubscribe = async () => {
    try {
      const subscriptionData = await registerAndSubscribe();
      await subscribe(subscriptionData);
      trackEvent("notifications_prompt_responded", { result: "granted" });
      setShowPrompt(false);
    } catch {
      trackEvent("notifications_prompt_responded", { result: "failed" });
      showError("Could not turn on notifications.");
    }
  };

  return (
    <div className="card p-4 fixed top-4 right-4 z-50">
      <header className="text-sm font-bold mb-2">
        <h1 className="w-max">Want notifications?</h1>
      </header>
      <div className="flex gap-4 text-xs">
        <button className="btn-primary" onClick={handleSubscribe}>
          Subscribe
        </button>
        <button
          className="btn-secondary"
          onClick={() => {
            trackEvent("notifications_prompt_responded", {
              result: "dismissed",
            });
            setShowPrompt(false);
          }}
        >
          Maybe later
        </button>
      </div>
    </div>
  );
}
