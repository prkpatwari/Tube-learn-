import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import {
  AlertTriangle,
  ExternalLink,
  Link2,
  Pause,
  Play,
  SkipForward,
} from "lucide-react";
import type { Lesson, YouTubeHostMode } from "../types";
import { ORIENTATION_STAGE_ART } from "../data/demoCourse";
import {
  formatTimestamp,
  getPlayerErrorDiagnostic,
  isSafeYouTubeUrl,
} from "../utils/youtube";

export interface PlayerStageHandle {
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  seekTo: (seconds: number) => void;
  skipBy: (deltaSeconds: number) => void;
  setPlaybackRate: (rate: number) => void;
  toggleFullscreen: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
}

interface YouTubePlayerStageProps {
  lesson: Lesson;
  hostMode: YouTubeHostMode;
  playbackRate: number;
  hasNextLesson: boolean;
  onTimeUpdate: (seconds: number, duration: number) => void;
  onPlayStateChange: (isPlaying: boolean) => void;
  onEnded: () => void;
  onSkipNext: () => void;
  onOpenVerifyForSlot: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement,
        config: {
          host?: string;
          videoId: string;
          width?: string;
          height?: string;
          playerVars?: Record<string, string | number | undefined>;
          events?: {
            onReady?: (event: { target: YTPlayerInstance }) => void;
            onStateChange?: (event: { data: number; target: YTPlayerInstance }) => void;
            onError?: (event: { data: number }) => void;
          };
        }
      ) => YTPlayerInstance;
      PlayerState?: {
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setPlaybackRate: (rate: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getIframe?: () => HTMLIFrameElement;
  destroy: () => void;
}

let ytApiPromise: Promise<void> | null = null;

function loadYouTubeIframeApi(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevCallback === "function") prevCallback();
      resolve();
    };
    if (!existing) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () => {
        ytApiPromise = null;
        reject(new Error("Failed to load YouTube IFrame Player API script."));
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

export const YouTubePlayerStage = forwardRef<
  PlayerStageHandle,
  YouTubePlayerStageProps
>(function YouTubePlayerStage(
  {
    lesson,
    hostMode,
    playbackRate,
    hasNextLesson,
    onTimeUpdate,
    onPlayStateChange,
    onEnded,
    onSkipNext,
    onOpenVerifyForSlot,
  },
  ref
) {
  const stageWrapperRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const [errorCode, setErrorCode] = useState<number | null>(null);
  const [apiLoadError, setApiLoadError] = useState<string | null>(null);

  // Local orientation simulated clock so demo lesson responds to Play/Pause/Seek/Notes!
  const [simPlaying, setSimPlaying] = useState(false);
  const [simTime, setSimTime] = useState(lesson.lastTimestampSeconds || 0);
  const simDuration = lesson.durationSeconds || 180;
  const simTimeRef = useRef(simTime);
  simTimeRef.current = simTime;

  const callbacksRef = useRef({ onTimeUpdate, onPlayStateChange, onEnded });
  callbacksRef.current = { onTimeUpdate, onPlayStateChange, onEnded };

  // Reset simulated state when lesson changes
  useEffect(() => {
    setSimPlaying(false);
    setSimTime(lesson.lastTimestampSeconds || 0);
    setErrorCode(null);
    setApiLoadError(null);
  }, [lesson.id, lesson.lastTimestampSeconds]);

  // Local orientation timer
  useEffect(() => {
    if (lesson.sourceType !== "orientation" || !simPlaying) return;
    const id = window.setInterval(() => {
      setSimTime((prev) => {
        const next = prev + 1 * playbackRate;
        if (next >= simDuration) {
          setSimPlaying(false);
          callbacksRef.current.onPlayStateChange(false);
          callbacksRef.current.onTimeUpdate(simDuration, simDuration);
          callbacksRef.current.onEnded();
          return simDuration;
        }
        callbacksRef.current.onTimeUpdate(next, simDuration);
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [lesson.sourceType, simPlaying, playbackRate, simDuration]);

  // Official YouTube IFrame Player API lifecycle
  useEffect(() => {
    if (lesson.sourceType !== "youtube" || !lesson.videoId) return;

    let cancelled = false;
    let pollTimer: number | null = null;

    loadYouTubeIframeApi()
      .then(() => {
        if (cancelled || !containerRef.current || !window.YT?.Player) return;

        // Destroy any existing instance
        if (playerRef.current) {
          try {
            playerRef.current.destroy();
          } catch {
            // ignore
          }
          playerRef.current = null;
        }

        containerRef.current.innerHTML = "";
        const mountNode = document.createElement("div");
        mountNode.style.width = "100%";
        mountNode.style.height = "100%";
        containerRef.current.appendChild(mountNode);

        const origin =
          typeof window !== "undefined" &&
          window.location.origin.startsWith("http")
            ? window.location.origin
            : undefined;

        const player = new window.YT.Player(mountNode, {
          host: `https://${hostMode}`,
          videoId: lesson.videoId!,
          width: "100%",
          height: "100%",
          playerVars: {
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            enablejsapi: 1,
            origin,
          },
          events: {
            onReady: (e) => {
              if (cancelled) return;
              // Explicitly enforce referrerPolicy="strict-origin-when-cross-origin" on iframe
              try {
                const iframe = e.target.getIframe?.();
                if (iframe) {
                  iframe.setAttribute(
                    "referrerpolicy",
                    "strict-origin-when-cross-origin"
                  );
                  iframe.setAttribute(
                    "allow",
                    "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  );
                  iframe.setAttribute("allowfullscreen", "true");
                  iframe.title = lesson.title;
                }
              } catch {
                // ignore
              }
              try {
                e.target.setPlaybackRate(playbackRate);
              } catch {
                // ignore
              }
              if (lesson.lastTimestampSeconds > 2) {
                try {
                  e.target.seekTo(lesson.lastTimestampSeconds, true);
                } catch {
                  // ignore
                }
              }
              pollTimer = window.setInterval(() => {
                if (cancelled || !playerRef.current) return;
                try {
                  const t = playerRef.current.getCurrentTime() || 0;
                  const d =
                    playerRef.current.getDuration() ||
                    lesson.durationSeconds ||
                    0;
                  callbacksRef.current.onTimeUpdate(t, d);
                } catch {
                  // ignore
                }
              }, 1000);
            },
            onStateChange: (e) => {
              if (cancelled) return;
              if (e.data === 1) {
                callbacksRef.current.onPlayStateChange(true);
              } else if (e.data === 2) {
                callbacksRef.current.onPlayStateChange(false);
              } else if (e.data === 0) {
                callbacksRef.current.onPlayStateChange(false);
                callbacksRef.current.onEnded();
              }
            },
            onError: (e) => {
              if (cancelled) return;
              setErrorCode(Number(e.data));
              callbacksRef.current.onPlayStateChange(false);
            },
          },
        });

        playerRef.current = player;
      })
      .catch((err) => {
        if (!cancelled) {
          setApiLoadError(
            err instanceof Error
              ? err.message
              : "Could not load YouTube IFrame API."
          );
        }
      });

    return () => {
      cancelled = true;
      if (pollTimer !== null) window.clearInterval(pollTimer);
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // ignore
        }
        playerRef.current = null;
      }
    };
    // Intentionally keyed on lesson.id + hostMode + videoId so rate changes do not remount iframe
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id, lesson.videoId, hostMode, lesson.sourceType]);

  // Sync playback rate without rebuilding iframe
  useEffect(() => {
    if (playerRef.current) {
      try {
        playerRef.current.setPlaybackRate(playbackRate);
      } catch {
        // ignore
      }
    }
  }, [playbackRate]);

  useImperativeHandle(
    ref,
    () => ({
      play: () => {
        if (lesson.sourceType === "orientation") {
          setSimPlaying(true);
          onPlayStateChange(true);
        } else {
          playerRef.current?.playVideo?.();
        }
      },
      pause: () => {
        if (lesson.sourceType === "orientation") {
          setSimPlaying(false);
          onPlayStateChange(false);
        } else {
          playerRef.current?.pauseVideo?.();
        }
      },
      togglePlay: () => {
        if (lesson.sourceType === "orientation") {
          setSimPlaying((prev) => {
            const next = !prev;
            onPlayStateChange(next);
            return next;
          });
        } else {
          playerRef.current?.playVideo?.();
        }
      },
      seekTo: (seconds: number) => {
        const clamped = Math.max(0, Math.floor(seconds));
        if (lesson.sourceType === "orientation") {
          const bounded = Math.min(clamped, simDuration);
          setSimTime(bounded);
          onTimeUpdate(bounded, simDuration);
        } else {
          playerRef.current?.seekTo?.(clamped, true);
          onTimeUpdate(clamped, playerRef.current?.getDuration?.() || 0);
        }
      },
      skipBy: (deltaSeconds: number) => {
        if (lesson.sourceType === "orientation") {
          const next = Math.min(
            simDuration,
            Math.max(0, simTimeRef.current + deltaSeconds)
          );
          setSimTime(next);
          onTimeUpdate(next, simDuration);
        } else {
          const cur = playerRef.current?.getCurrentTime?.() || 0;
          const next = Math.max(0, cur + deltaSeconds);
          playerRef.current?.seekTo?.(next, true);
          onTimeUpdate(next, playerRef.current?.getDuration?.() || 0);
        }
      },
      setPlaybackRate: (rate: number) => {
        if (lesson.sourceType !== "orientation") {
          try {
            playerRef.current?.setPlaybackRate?.(rate);
          } catch {
            // ignore
          }
        }
      },
      toggleFullscreen: () => {
        if (typeof document === "undefined") return;
        if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => {});
          return;
        }
        const target =
          (lesson.sourceType === "youtube"
            ? playerRef.current?.getIframe?.()
            : null) || stageWrapperRef.current;
        if (target && typeof target.requestFullscreen === "function") {
          void target.requestFullscreen().catch(() => {});
        }
      },
      getCurrentTime: () => {
        if (lesson.sourceType === "orientation") return simTimeRef.current;
        return playerRef.current?.getCurrentTime?.() || 0;
      },
      getDuration: () => {
        if (lesson.sourceType === "orientation") return simDuration;
        return playerRef.current?.getDuration?.() || lesson.durationSeconds || 0;
      },
    }),
    [lesson.sourceType, lesson.durationSeconds, simDuration, onPlayStateChange, onTimeUpdate]
  );

  // Sample Slot (No hardcoded external video ID)
  if (lesson.sourceType === "sample-slot") {
    return (
      <div className="relative aspect-video w-full rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 flex flex-col items-center justify-center p-6 sm:p-10 text-center">
        <Link2 className="w-9 h-9 text-[#0369A1] dark:text-sky-400 mb-3" aria-hidden="true" />
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
          Add Your First Verified YouTube Video
        </h2>
        <p className="mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          This sample slot intentionally avoids hardcoded external video IDs so you never hit
          stale embeds or Error 153. Paste any public YouTube URL to run a live access and
          license check.
        </p>
        <button
          type="button"
          onClick={onOpenVerifyForSlot}
          className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-[#0369A1] hover:bg-[#0284C7] dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 transition-colors"
        >
          <Link2 className="w-4 h-4" aria-hidden="true" />
          Add URL / Verify Access
        </button>
      </div>
    );
  }

  // Local Orientation Stage
  if (lesson.sourceType === "orientation") {
    const activeChapter = [...lesson.chapters]
      .reverse()
      .find((ch) => simTime >= ch.seconds);

    return (
      <div
        ref={stageWrapperRef}
        className="relative aspect-video w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 overflow-hidden"
      >
        <img
          src={lesson.thumbnailUrl || ORIENTATION_STAGE_ART}
          alt={lesson.title}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/75 to-slate-950/60 flex flex-col justify-between p-4 sm:p-7 text-white">
          <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs font-medium text-sky-100">
            <span className="truncate">
              <span className="sm:hidden">Orientation Demo</span>
              <span className="hidden sm:inline">Local Orientation Module · Interactive Demo Clock</span>
            </span>
            <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
              {formatTimestamp(simTime)} / {formatTimestamp(simDuration)}
            </span>
          </div>

          <div className="max-w-xl">
            <p className="hidden sm:block text-xs font-semibold text-sky-200">
              {activeChapter
                ? `Current Chapter (${activeChapter.label}): ${activeChapter.title}`
                : "Ready to explore"}
            </p>
            <h2 className="mt-0.5 sm:mt-1 text-base sm:text-2xl font-bold leading-snug text-white line-clamp-2">
              {lesson.title}
            </h2>
            {lesson.orientationBody?.[0] && (
              <p className="mt-2 hidden sm:block text-sm text-slate-200/95 leading-relaxed">
                {lesson.orientationBody[0]}
              </p>
            )}
            <div className="mt-3 sm:mt-4 flex flex-wrap items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => {
                  const next = !simPlaying;
                  setSimPlaying(next);
                  onPlayStateChange(next);
                }}
                className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs font-semibold rounded-lg bg-white text-slate-950 hover:bg-sky-50 transition-colors whitespace-nowrap"
              >
                {simPlaying ? (
                  <>
                    <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                    Pause Orientation
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    Play Orientation
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onOpenVerifyForSlot}
                className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-white/30 bg-white/10 text-white hover:bg-white/20 transition-colors whitespace-nowrap"
              >
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                Add a YouTube URL
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Graceful diagnostic card for YouTube IFrame error codes 2, 5, 100, 101, 150, 153
  if (errorCode !== null || apiLoadError) {
    const diagnostic =
      errorCode !== null
        ? getPlayerErrorDiagnostic(errorCode)
        : {
            code: 0,
            title: "YouTube Player API Unavailable",
            explanation: apiLoadError || "Unable to initialize the YouTube embed.",
            suggestions: [
              "Check your network connection or content blockers.",
              "Open the video directly on YouTube to continue studying.",
            ],
          };
    const safeWatchUrl = isSafeYouTubeUrl(lesson.url)
      ? lesson.url
      : lesson.videoId
        ? `https://www.youtube.com/watch?v=${lesson.videoId}`
        : "https://www.youtube.com";

    return (
      <div
        role="alert"
        className="aspect-video w-full rounded-xl border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-900 p-6 sm:p-8 flex flex-col items-center justify-center text-center"
      >
        <AlertTriangle
          className="w-8 h-8 text-red-600 dark:text-red-400 mb-3"
          aria-hidden="true"
        />
        <h2 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-100">
          {diagnostic.title}
        </h2>
        <p className="mt-2 max-w-lg text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          {diagnostic.explanation}
        </p>
        <ul className="mt-3 max-w-lg text-xs text-slate-500 dark:text-slate-400 space-y-1 text-left list-disc pl-5">
          {diagnostic.suggestions.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <a
            href={safeWatchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#0369A1] hover:bg-[#0284C7] text-white transition-colors"
          >
            Watch Directly on YouTube
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </a>
          {hasNextLesson && (
            <button
              type="button"
              onClick={onSkipNext}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              Skip to Next Lesson
              <SkipForward className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={stageWrapperRef}
      className="relative aspect-video w-full rounded-xl overflow-hidden bg-slate-950 border border-slate-200 dark:border-slate-800"
      data-testid="youtube-player-stage"
    >
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
});
