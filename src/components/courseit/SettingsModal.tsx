import { useEffect, useState } from "react";
import { Download, RotateCcw, Upload, X } from "lucide-react";
import type {
  CourseItSettings,
  DailyPacingMinutes,
  StudyLanguage,
} from "../../types/courseit";
import { PWAInstallButton } from "../PWAInstallButton";

interface SettingsModalProps {
  open: boolean;
  settings: CourseItSettings;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<CourseItSettings>) => void;
  onExportAll: () => void;
  onImportJson: (raw: string) => void;
  onResetDemo: () => void;
}

export function SettingsModal({
  open,
  settings,
  onClose,
  onUpdateSettings,
  onExportAll,
  onImportJson,
  onResetDemo,
}: SettingsModalProps) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!open || !("speechSynthesis" in window)) return;
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.onvoiceschanged = load;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Settings and Profile"
        className="w-full sm:max-w-lg max-h-[90vh] bg-[#F7F6F0] dark:bg-[#141612] border border-[#E5E4DC] dark:border-[#2E3328] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="px-5 py-4 bg-white dark:bg-[#1D201A] border-b border-[#E5E4DC] dark:border-[#2E3328] flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#1E2019] dark:text-[#F2F2EC]">
            Settings &amp; Profile
          </h2>
          <button
            type="button"
            onClick={() => {
              setConfirmReset(false);
              onClose();
            }}
            aria-label="Close settings"
            className="w-11 h-11 rounded-full hover:bg-[#EEF0E5] dark:hover:bg-[#252A20] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 pb-safe">
          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-[#1E2019] dark:text-[#F2F2EC]">
              Learner Name
            </span>
            <input
              type="text"
              value={settings.learnerName}
              onChange={(e) => onUpdateSettings({ learnerName: e.target.value })}
              className="w-full min-h-[44px] rounded-2xl bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] px-3.5 text-sm text-[#1E2019] dark:text-[#F2F2EC]"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-[#1E2019] dark:text-[#F2F2EC]">
              Optional YouTube Data API v3 Key
            </span>
            <input
              type="password"
              value={settings.youtubeApiKey}
              onChange={(e) => onUpdateSettings({ youtubeApiKey: e.target.value.trim() })}
              placeholder="Stored locally for playlist imports & metadata checks"
              className="w-full min-h-[44px] rounded-2xl bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] px-3.5 text-sm text-[#1E2019] dark:text-[#F2F2EC]"
            />
          </label>

          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-[#1E2019] dark:text-[#F2F2EC]">
                Default Study Language
              </span>
              <select
                value={settings.defaultLanguage}
                onChange={(e) =>
                  onUpdateSettings({ defaultLanguage: e.target.value as StudyLanguage })
                }
                className="w-full min-h-[44px] rounded-2xl bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] px-3 text-sm text-[#1E2019] dark:text-[#F2F2EC]"
              >
                <option value="en">English</option>
                <option value="te">తెలుగు (Telugu)</option>
                <option value="hi">हिन्दी (Hindi)</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-[#1E2019] dark:text-[#F2F2EC]">
                Daily Learning Goal
              </span>
              <select
                value={settings.dailyPacingMinutes}
                onChange={(e) =>
                  onUpdateSettings({
                    dailyPacingMinutes: Number(e.target.value) as DailyPacingMinutes,
                  })
                }
                className="w-full min-h-[44px] rounded-2xl bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] px-3 text-sm text-[#1E2019] dark:text-[#F2F2EC]"
              >
                <option value={30}>30 minutes / day</option>
                <option value={60}>60 minutes / day</option>
                <option value={90}>90 minutes / day</option>
                <option value={120}>120 minutes / day</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-[#1E2019] dark:text-[#F2F2EC]">
              Read Aloud Voice
            </span>
            <select
              value={settings.ttsVoiceName}
              onChange={(e) => onUpdateSettings({ ttsVoiceName: e.target.value })}
              className="w-full min-h-[44px] rounded-2xl bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] px-3 text-sm text-[#1E2019] dark:text-[#F2F2EC]"
            >
              <option value="">System default voice</option>
              {voices.map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center justify-between gap-3 bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] rounded-2xl p-3.5 cursor-pointer">
            <span className="text-sm font-semibold text-[#1E2019] dark:text-[#F2F2EC]">
              Dark Mode
            </span>
            <input
              type="checkbox"
              checked={settings.darkMode}
              onChange={(e) => onUpdateSettings({ darkMode: e.target.checked })}
              className="w-5 h-5 accent-[#4E5E2A]"
            />
          </label>

          {/* Install App Card */}
          <div className="bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] rounded-2xl p-4 space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-[#4E5E2A] dark:text-[#8FA553]">
              Install App
            </p>
            <PWAInstallButton />
          </div>

          {/* Data Management */}
          <div className="bg-white dark:bg-[#1D201A] border border-[#E5E4DC] dark:border-[#2E3328] rounded-2xl p-4 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#4E5E2A] dark:text-[#8FA553]">
              Backup &amp; Local Data
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onExportAll}
                className="min-h-[42px] px-4 rounded-full bg-[#EEF0E5] dark:bg-[#252A20] text-[#1E2019] dark:text-[#F2F2EC] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                Export JSON
              </button>

              <label className="min-h-[42px] px-4 rounded-full bg-[#EEF0E5] dark:bg-[#252A20] text-[#1E2019] dark:text-[#F2F2EC] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-4 h-4" />
                Import JSON
                <input
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === "string") onImportJson(reader.result);
                    };
                    reader.readAsText(file);
                    e.target.value = "";
                  }}
                />
              </label>

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="min-h-[42px] px-4 rounded-full border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-4 h-4" />
                  Reset Demo Data
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetDemo();
                      setConfirmReset(false);
                      onClose();
                    }}
                    className="min-h-[42px] px-4 rounded-full bg-red-600 text-white text-xs font-bold"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[42px] px-3 rounded-full bg-[#EEF0E5] dark:bg-[#252A20] text-xs font-semibold"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
