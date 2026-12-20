import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import type { ToastItem } from "../types";

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      aria-live="polite"
      aria-label="Notifications"
    >
      {toasts.map((toast) => {
        const toneClasses =
          toast.tone === "success"
            ? "border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            : toast.tone === "error"
              ? "border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              : toast.tone === "warning"
                ? "border-amber-200 dark:border-amber-900/60 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100";

        const Icon =
          toast.tone === "success"
            ? CheckCircle2
            : toast.tone === "error" || toast.tone === "warning"
              ? AlertCircle
              : Info;

        const iconColor =
          toast.tone === "success"
            ? "text-emerald-600 dark:text-emerald-400"
            : toast.tone === "error"
              ? "text-red-600 dark:text-red-400"
              : toast.tone === "warning"
                ? "text-amber-600 dark:text-amber-400"
                : "text-sky-600 dark:text-sky-400";

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-lg border shadow-sm transition-all duration-150 ${toneClasses}`}
          >
            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} aria-hidden="true" />
            <p className="text-sm leading-snug flex-1">{toast.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
