import { useState } from "react";
import { Download, X } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#4E5E2A] hover:bg-[#3F4C22] dark:bg-[#8FA553] dark:hover:bg-[#A0B664] text-white dark:text-[#141612] font-semibold transition-colors whitespace-nowrap ${
          compact ? "min-h-[36px] px-3 text-xs" : "min-h-[44px] px-4 text-sm w-full"
        }`}
      >
        <Download className="w-4 h-4" aria-hidden="true" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#E5E4DC] dark:border-[#2C3127] bg-white dark:bg-[#1D201A] text-[#1E2019] dark:text-[#EEF0E5] font-medium hover:bg-[#EEF0E5] dark:hover:bg-[#262A22] transition-colors whitespace-nowrap ${
            compact ? "min-h-[36px] px-3 text-xs" : "min-h-[44px] px-4 text-sm w-full"
          }`}
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          Install on iOS
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm rounded-2xl border border-[#E5E4DC] dark:border-[#2C3127] bg-white dark:bg-[#1D201A] p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#1E2019] dark:text-[#EEF0E5]">
                  Install on iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install guide"
                  className="w-9 h-9 inline-flex items-center justify-center rounded-full hover:bg-[#EEF0E5] dark:hover:bg-[#262A22]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="text-sm text-[#626656] dark:text-[#A9B09E] space-y-2 list-decimal pl-5 leading-relaxed">
                <li>
                  Tap the <strong className="text-[#1E2019] dark:text-[#EEF0E5]">Share</strong> button in Safari.
                </li>
                <li>
                  Scroll down and tap <strong className="text-[#1E2019] dark:text-[#EEF0E5]">Add to Home Screen</strong>.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] rounded-xl bg-[#4E5E2A] text-white text-sm font-semibold"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
