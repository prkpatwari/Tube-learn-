import { useState } from "react";
import { Eye, EyeOff, KeyRound, Moon, ShieldCheck, Sun, Trash2 } from "lucide-react";
import type { AppSettings, LanguageMode, YouTubeHostMode } from "../types";

interface SettingsViewProps {
  settings: AppSettings;
  storageEngine: "localStorage" | "IndexedDB";
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onNotify: (message: string, tone?: "success" | "info" | "warning") => void;
}

export function SettingsView({
  settings,
  storageEngine,
  onUpdateSettings,
  onNotify,
}: SettingsViewProps) {
  const [keyDraft, setKeyDraft] = useState(settings.youtubeApiKey);
  const [showKey, setShowKey] = useState(false);

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings({ youtubeApiKey: keyDraft.trim() });
    onNotify(
      keyDraft.trim()
        ? "YouTube Data API v3 key saved locally for Tier A verification."
        : "YouTube Data API v3 key cleared. Using zero-key oEmbed fallback.",
      "success"
    );
  };

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      <div className="pb-6 border-b border-slate-200 dark:border-slate-800">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Settings & Verification Keys
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Configure YouTube license verification, embed host compatibility, voice tutor language,
          and classroom defaults. Preferences save automatically in your browser.
        </p>
      </div>

      {/* Optional YouTube Data API v3 Key */}
      <section className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <div className="flex items-start gap-3">
          <KeyRound className="w-5 h-5 text-[#0369A1] dark:text-sky-400 mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              YouTube Data API v3 Key (Optional — Tier A Verification)
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Without a key, OpenLearn runs Tier B zero-key oEmbed checks and marks videos as{" "}
              <span className="font-medium text-amber-700 dark:text-amber-400">
                License Unverified — Stream Only
              </span>
              . Add your own YouTube Data API v3 key to verify Creative Commons CC-BY status,
              embeddable permissions, privacy status, captions, region restrictions, and age ratings.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveKey} className="space-y-3 pt-1">
          <label htmlFor="yt-api-key-input" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Stored locally in browser localStorage only
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <input
                id="yt-api-key-input"
                type={showKey ? "text" : "password"}
                value={keyDraft}
                onChange={(e) => setKeyDraft(e.target.value)}
                placeholder="AIza..."
                autoComplete="off"
                className="w-full px-3.5 py-2 pr-10 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-600/40 focus:border-sky-600"
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                aria-label={showKey ? "Hide API key" : "Show API key"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium rounded-lg bg-[#0369A1] hover:bg-[#0284C7] dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 transition-colors whitespace-nowrap"
            >
              Save Key
            </button>
            {settings.youtubeApiKey && (
              <button
                type="button"
                onClick={() => {
                  setKeyDraft("");
                  onUpdateSettings({ youtubeApiKey: "" });
                  onNotify("YouTube API key removed.", "info");
                }}
                aria-label="Clear saved YouTube API key"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                Clear
              </button>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Active verification tier:{" "}
            <span className="font-medium text-slate-800 dark:text-slate-200">
              {settings.youtubeApiKey
                ? "Tier A — YouTube Data API v3 (with Tier B oEmbed fallback)"
                : "Tier B — Zero-Key oEmbed Fallback"}
            </span>
          </p>
        </form>
      </section>

      {/* Compliance & Playback */}
      <section className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
        {/* Strict CC-BY Only */}
        <div className="flex items-start justify-between gap-4 pb-5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              Strict CC-BY Only Mode
            </h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              When enabled, blocks adding any video unless verified via Data API v3 as{" "}
              <code className="font-mono text-xs">creativeCommon</code>, embeddable, and public.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.strictCcByOnly}
            aria-label="Toggle Strict CC-BY Only mode"
            onClick={() =>
              onUpdateSettings({ strictCcByOnly: !settings.strictCcByOnly })
            }
            className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
              settings.strictCcByOnly
                ? "bg-[#0369A1] dark:bg-sky-500"
                : "bg-slate-200 dark:bg-slate-700"
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                settings.strictCcByOnly ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {/* YouTube Host Mode */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 py-5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              YouTube Player Host Mode
            </h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Switch between standard and privacy-enhanced embed domains if a browser or network triggers Error 153.
            </p>
          </div>
          <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800 shrink-0 self-start">
            {(["www.youtube.com", "www.youtube-nocookie.com"] as YouTubeHostMode[]).map(
              (host) => (
                <button
                  key={host}
                  type="button"
                  onClick={() => onUpdateSettings({ youtubeHostMode: host })}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    settings.youtubeHostMode === host
                      ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                  }`}
                >
                  {host === "www.youtube.com" ? "youtube.com" : "youtube-nocookie.com"}
                </button>
              )
            )}
          </div>
        </div>

        {/* Language Mode */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 py-5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              AI Voice Tutor Language Mode
            </h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Choose English (EN), natural Telugu (TE), or Bilingual summaries and quiz explanations.
            </p>
          </div>
          <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800 shrink-0 self-start">
            {(["EN", "TE", "Bilingual"] as LanguageMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onUpdateSettings({ languageMode: mode })}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  settings.languageMode === mode
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Theme */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 py-5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Appearance
            </h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Switch between light and dark studio palettes.
            </p>
          </div>
          <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800 shrink-0 self-start">
            <button
              type="button"
              onClick={() => onUpdateSettings({ themeMode: "light" })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                settings.themeMode === "light"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
              }`}
            >
              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              Light
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ themeMode: "dark" })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                settings.themeMode === "dark"
                  ? "bg-slate-900 text-slate-100 shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
              }`}
            >
              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              Dark
            </button>
          </div>
        </div>

        {/* Strict Transcript Grounding */}
        <div className="flex items-start justify-between gap-4 pt-5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Strict Lesson Transcript Grounding
            </h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Prevents the AI Tutor from answering video-specific questions when no transcript or notes are loaded.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.strictGrounding}
            aria-label="Toggle Strict Transcript Grounding"
            onClick={() =>
              onUpdateSettings({ strictGrounding: !settings.strictGrounding })
            }
            className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
              settings.strictGrounding
                ? "bg-[#0369A1] dark:bg-sky-500"
                : "bg-slate-200 dark:bg-slate-700"
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                settings.strictGrounding ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>
      </section>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        Active browser persistence engine:{" "}
        <span className="font-mono text-slate-700 dark:text-slate-300">
          {storageEngine}
        </span>{" "}
        (transcripts automatically offload to IndexedDB when your library grows large).
      </p>
    </main>
  );
}
