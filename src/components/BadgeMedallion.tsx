import { useId } from "react";
import {
  Award,
  FileText,
  GraduationCap,
  NotebookPen,
  ShieldCheck,
  Trophy,
} from "lucide-react";
import type { BadgeId } from "../types";

interface BadgeMedallionProps {
  badgeId: BadgeId;
  earned: boolean;
  accentHex?: string;
  size?: "sm" | "lg";
}

function buildScallopPath(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  lobes: number
): string {
  const points: string[] = [];
  const total = lobes * 2;
  for (let i = 0; i < total; i++) {
    const angle = (Math.PI * 2 * i) / total - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    points.push(`${i === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return `${points.join(" ")} Z`;
}

const SCALLOP_PATH = buildScallopPath(90, 90, 82, 73, 20);

function BadgeCenterIcon({
  badgeId,
  className,
}: {
  badgeId: BadgeId;
  className: string;
}) {
  switch (badgeId) {
    case "note-taker":
      return <NotebookPen className={className} aria-hidden="true" />;
    case "verified-curator":
      return <ShieldCheck className={className} aria-hidden="true" />;
    case "transcript-grounded":
      return <FileText className={className} aria-hidden="true" />;
    case "quiz-scholar":
      return <Award className={className} aria-hidden="true" />;
    case "course-finisher":
      return <GraduationCap className={className} aria-hidden="true" />;
    case "first-lesson":
    default:
      return <Trophy className={className} aria-hidden="true" />;
  }
}

export function BadgeMedallion({
  badgeId,
  earned,
  accentHex = "#373A9B",
  size = "lg",
}: BadgeMedallionProps) {
  const arcId = useId().replace(/:/g, "");
  const dimClass = size === "lg" ? "w-40 h-40 sm:w-44 sm:h-44" : "w-14 h-14";
  const iconClass =
    size === "lg"
      ? "w-12 h-12 sm:w-14 sm:h-14 text-white drop-shadow-sm"
      : "w-5 h-5 text-white";

  const fillColor = earned ? accentHex : "#CBD5E1";
  const ringColor = earned ? "rgba(255,255,255,0.88)" : "rgba(100,116,139,0.5)";

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${dimClass} ${
        earned ? "" : "opacity-55 grayscale"
      }`}
    >
      <svg
        viewBox="0 0 180 180"
        className="w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <path
            id={arcId}
            d="M 42,92 A 48,48 0 1,1 138,92"
            fill="none"
          />
        </defs>

        {/* Scalloped outer seal matching the achievement badge silhouette */}
        <path
          d={SCALLOP_PATH}
          fill={fillColor}
          stroke={earned ? "#FFFFFF" : "#E2E8F0"}
          strokeWidth={size === "lg" ? 1.5 : 2}
        />

        {/* Crisp inner solid ring */}
        <circle
          cx="90"
          cy="90"
          r="66"
          fill="none"
          stroke={ringColor}
          strokeWidth={size === "lg" ? 1.5 : 2.5}
        />

        {/* Inner dashed ring */}
        <circle
          cx="90"
          cy="90"
          r="60"
          fill="none"
          stroke={ringColor}
          strokeWidth={size === "lg" ? 2 : 3}
          strokeDasharray={size === "lg" ? "5 4" : "8 6"}
        />

        {/* Curved Congratulations arc label for large modal centerpiece */}
        {size === "lg" && (
          <text
            fill="#FFFFFF"
            fontSize="12.5"
            fontWeight="700"
            letterSpacing="2.2"
          >
            <textPath
              href={`#${arcId}`}
              startOffset="50%"
              textAnchor="middle"
            >
              {earned ? "CONGRATULATIONS" : "LOCKED BADGE"}
            </textPath>
          </text>
        )}
      </svg>

      {/* Center crisp icon */}
      <div
        className={`absolute inset-0 flex items-center justify-center ${
          size === "lg" ? "pt-3" : ""
        }`}
      >
        <BadgeCenterIcon
          badgeId={badgeId}
          className={earned ? iconClass : `${iconClass} text-slate-600`}
        />
      </div>
    </div>
  );
}
