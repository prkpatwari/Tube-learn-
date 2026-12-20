import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-2 rounded-full bg-[#4E5E2A] text-[#F7F6F0] px-4 py-2 text-xs font-medium shadow-lg whitespace-nowrap"
    >
      <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
      Offline Mode — Saved courses &amp; notes ready
    </div>
  );
}
