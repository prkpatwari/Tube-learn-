import { useEffect } from "react";
import { X } from "lucide-react";
import type { BadgeStatus } from "../types";
import { BadgeMedallion } from "./BadgeMedallion";

interface BadgeEarnedModalProps {
  badge: BadgeStatus | null;
  queueCount?: number;
  onClose: () => void;
  onViewAll?: () => void;
}

export function BadgeEarnedModal({
  badge,
  queueCount = 0,
  onClose,
  onViewAll,
}: BadgeEarnedModalProps) {
  useEffect(() => {
    if (!badge) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [badge, onClose]);

  if (!badge) return null;

  const formattedDate = badge.earnedAt
    ? new Date(badge.earnedAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="badge-earned-header"
      aria-describedby="badge-earned-subtitle"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        {/* Top Modal Bar matching reference layout */}
        <div className="flex items-center justify-between px-6 sm:px-8 pt-6 pb-2">
          <span
            id="badge-earned-header"
            className="text-lg font-semibold text-slate-700 dark:text-slate-300"
          >
            Badge Earned
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close badge earned modal"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Centered Celebration Content */}
        <div className="px-6 sm:px-8 pt-4 pb-10 flex flex-col items-center text-center">
          <h2 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Congratulations!
          </h2>
          <p
            id="badge-earned-subtitle"
            className="mt-2 text-lg sm:text-xl text-slate-600 dark:text-slate-300"
          >
            You have earned a new Badge.
          </p>

          <div className="my-7">
            <BadgeMedallion
              badgeId={badge.id}
              earned={badge.earned}
              accentHex={badge.accentHex}
              size="lg"
            />
          </div>

          <p className="text-xl sm:text-2xl font-medium text-slate-900 dark:text-slate-100">
            {badge.encouragement}
          </p>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            {badge.title}
            <span aria-hidden="true" className="mx-2">·</span>
            {badge.criteria}
            {formattedDate && (
              <>
                <span aria-hidden="true" className="mx-2">·</span>
                {formattedDate}
              </>
            )}
          </p>

          {queueCount > 0 && (
            <p className="mt-2 text-xs font-medium text-[#0369A1] dark:text-sky-400">
              +{queueCount} more badge{queueCount === 1 ? "" : "s"} unlocked
            </p>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-w-[148px] px-8 py-3 text-base font-semibold rounded-lg border border-slate-500 dark:border-slate-500 text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Close
            </button>
            {onViewAll && (
              <button
                type="button"
                onClick={onViewAll}
                className="px-5 py-3 text-sm font-medium rounded-lg text-[#0369A1] dark:text-sky-400 hover:underline transition-colors"
              >
                View all badges
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
