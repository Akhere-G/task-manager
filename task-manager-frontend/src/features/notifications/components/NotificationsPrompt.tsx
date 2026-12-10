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
    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-b border-border bg-surface px-4 py-2">
      <p className="text-sm font-semibold">Want notifications?</p>
      <div className="flex gap-2 text-xs">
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
