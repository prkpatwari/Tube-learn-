import type {
  BadgeDefinition,
  BadgeId,
  BadgeStatus,
  Course,
  EarnedBadgeRecord,
} from "../types";
import { computeCourseStats } from "./youtube";

export const BADGE_DEFINITIONS: BadgeDefinition[] = [
  {
    id: "first-lesson",
    title: "First Step",
    criteria: "Complete your first lesson",
    encouragement: "Well learnt!",
    accentHex: "#373A9B",
  },
  {
    id: "note-taker",
    title: "Active Listener",
    criteria: "Save 3 timestamped notes",
    encouragement: "Sharp notes!",
    accentHex: "#0369A1",
  },
  {
    id: "verified-curator",
    title: "Source Verifier",
    criteria: "Add a verified YouTube lesson",
    encouragement: "Verified & ready!",
    accentHex: "#047857",
  },
  {
    id: "transcript-grounded",
    title: "Context Builder",
    criteria: "Load 250+ transcript words",
    encouragement: "Well grounded!",
    accentHex: "#4338CA",
  },
  {
    id: "quiz-scholar",
    title: "Quiz Scholar",
    criteria: "Score 75%+ on a Quick Quiz",
    encouragement: "Great recall!",
    accentHex: "#B45309",
  },
  {
    id: "course-finisher",
    title: "Course Finisher",
    criteria: "Complete 100% of any course",
    encouragement: "Mastery achieved!",
    accentHex: "#1D4ED8",
  },
];

export function evaluateLearningBadges(
  courses: Course[],
  existingEarned: EarnedBadgeRecord[],
  nowIso = new Date().toISOString()
): {
  statuses: BadgeStatus[];
  newlyEarned: BadgeStatus[];
  updatedEarned: EarnedBadgeRecord[];
} {
  const earnedMap = new Map<BadgeId, string>();
  for (const rec of existingEarned) {
    if (rec && rec.id && rec.earnedAt) {
      earnedMap.set(rec.id, rec.earnedAt);
    }
  }

  const allLessons = courses.flatMap((c) => c.modules.flatMap((m) => m.lessons));
  const trackableLessons = allLessons.filter((l) => l.sourceType !== "sample-slot");

  const completedCount = trackableLessons.filter((l) => l.completed).length;
  const totalNotes = trackableLessons.reduce((sum, l) => sum + l.notes.length, 0);
  const verifiedYtCount = trackableLessons.filter(
    (l) => l.sourceType === "youtube"
  ).length;
  const transcriptWords = trackableLessons.reduce((sum, l) => {
    const trimmed = (l.transcript || "").trim();
    if (!trimmed) return sum;
    return sum + trimmed.split(/\s+/).length;
  }, 0);
  const bestQuizPercent = trackableLessons.reduce((best, l) => {
    if (!l.quiz || !l.quiz.completedAt || l.quiz.total <= 0) return best;
    const pct = Math.round((l.quiz.score / l.quiz.total) * 100);
    return Math.max(best, pct);
  }, 0);
  const anyCourseFinished = courses.some((c) => {
    const s = computeCourseStats(c);
    return s.totalLessons > 0 && s.completedLessons === s.totalLessons;
  });

  const checks: Record<BadgeId, { met: boolean; progressLabel: string }> = {
    "first-lesson": {
      met: completedCount >= 1,
      progressLabel: `${Math.min(completedCount, 1)}/1 lesson`,
    },
    "note-taker": {
      met: totalNotes >= 3,
      progressLabel: `${Math.min(totalNotes, 3)}/3 notes`,
    },
    "verified-curator": {
      met: verifiedYtCount >= 1,
      progressLabel: `${Math.min(verifiedYtCount, 1)}/1 video`,
    },
    "transcript-grounded": {
      met: transcriptWords >= 250,
      progressLabel: `${Math.min(transcriptWords, 250)}/250 words`,
    },
    "quiz-scholar": {
      met: bestQuizPercent >= 75,
      progressLabel: bestQuizPercent > 0 ? `Best ${bestQuizPercent}%` : "No quiz yet",
    },
    "course-finisher": {
      met: anyCourseFinished,
      progressLabel: anyCourseFinished ? "Course complete" : "Finish a course",
    },
  };

  const newlyEarned: BadgeStatus[] = [];
  const updatedMap = new Map<BadgeId, string>(earnedMap);

  const statuses: BadgeStatus[] = BADGE_DEFINITIONS.map((def) => {
    const check = checks[def.id];
    const alreadyEarnedAt = earnedMap.get(def.id) || null;
    const isNowEarned = Boolean(alreadyEarnedAt) || check.met;
    const earnedAt = alreadyEarnedAt || (check.met ? nowIso : null);

    const status: BadgeStatus = {
      ...def,
      earned: isNowEarned,
      earnedAt,
      progressLabel: isNowEarned ? "Earned" : check.progressLabel,
    };

    if (!alreadyEarnedAt && check.met && earnedAt) {
      updatedMap.set(def.id, earnedAt);
      newlyEarned.push(status);
    }

    return status;
  });

  const updatedEarned: EarnedBadgeRecord[] = Array.from(updatedMap.entries()).map(
    ([id, earnedAt]) => ({ id, earnedAt })
  );

  return { statuses, newlyEarned, updatedEarned };
}
