import {
  AlertTriangle,
  BookOpen,
  Info,
  ShieldCheck,
  ShieldOff,
} from "lucide-react";
import type { LicenseStatus } from "../types";
import { getLicenseLabel, getShortLicenseLabel } from "../utils/youtube";

interface LicenseBadgeProps {
  status: LicenseStatus;
  embeddable?: boolean;
  compact?: boolean;
}

export function LicenseBadge({
  status,
  embeddable = true,
  compact = false,
}: LicenseBadgeProps) {
  if (!embeddable) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400">
        <ShieldOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="whitespace-nowrap">
          {compact ? "Embed Disabled" : "Embed Disabled by Creator"}
        </span>
      </span>
    );
  }

  if (status === "creativeCommon") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="whitespace-nowrap">
          {compact ? getShortLicenseLabel(status) : getLicenseLabel(status)}
        </span>
      </span>
    );
  }

  if (status === "youtube") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="whitespace-nowrap">
          {compact ? getShortLicenseLabel(status) : getLicenseLabel(status)}
        </span>
      </span>
    );
  }

  if (status === "orientation") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 dark:text-sky-400">
        <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="whitespace-nowrap">
          {compact ? getShortLicenseLabel(status) : getLicenseLabel(status)}
        </span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
      <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span className="whitespace-nowrap">
        {compact ? getShortLicenseLabel(status) : getLicenseLabel(status)}
      </span>
    </span>
  );
}
