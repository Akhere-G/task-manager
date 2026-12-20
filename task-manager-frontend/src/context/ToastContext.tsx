import { X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

const TOAST_DISMISS_MS = 5000;
const ACTION_TOAST_DISMISS_MS = 10_000;

interface ToastAction {
  label: string;
  onClick: () => void;
}

interface Toast {
  id: number;
  message: string;
  kind: "error" | "message";
  action?: ToastAction;
}

interface ToastContextType {
  showError: (message: string) => void;
  showMessage: (message: string, action?: ToastAction) => void;
}

const ToastContext = createContext<ToastContextType | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismiss = useCallback(
    (id: number) => setToasts((all) => all.filter((toast) => toast.id !== id)),
    [],
  );

  const show = useCallback(
    (toast: Omit<Toast, "id">) => {
      const id = Date.now() + Math.random();
      setToasts((all) => [...all, { ...toast, id }]);
      setTimeout(
        () => dismiss(id),
        toast.action ? ACTION_TOAST_DISMISS_MS : TOAST_DISMISS_MS,
      );
    },
    [dismiss],
  );

  const value = useMemo(
    () => ({
      showError: (message: string) => show({ message, kind: "error" }),
      showMessage: (message: string, action?: ToastAction) =>
        show({ message, kind: "message", action }),
    }),
    [show],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {createPortal(
        <div
          data-toast-region
          aria-live="polite"
          className="fixed bottom-5 right-5 z-120 flex flex-col gap-2"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              role={toast.kind === "error" ? "alert" : "status"}
              className={`card flex items-center gap-2 rounded-lg border-l-4 text-sm ${
                toast.kind === "error"
                  ? "border-l-failure text-failure"
                  : "border-l-brand text-text-main"
              }`}
            >
              <span>{toast.message}</span>
              {toast.action && (
                <button
                  type="button"
                  onClick={() => {
                    toast.action?.onClick();
                    dismiss(toast.id);
                  }}
                  className="btn-ghost py-0.5 px-2 font-semibold text-brand"
                >
                  {toast.action.label}
                </button>
              )}
              <button
                type="button"
                aria-label="Dismiss"
                onClick={() => dismiss(toast.id)}
                className="cursor-pointer rounded-md p-1 hover:bg-surface-muted"
              >
                <X aria-hidden size={14} />
              </button>
            </div>
          ))}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}
