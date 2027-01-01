import { useEffect, useState } from "react";
import { getDateKey } from "./dates";

const REFRESH_INTERVAL_MS = 60_000;

export const useToday = () => {
  const [todayKey, setTodayKey] = useState(() => getDateKey(new Date()));

  useEffect(() => {
    const refresh = () => setTodayKey(getDateKey(new Date()));
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refresh();
      }
    };

    let timer: number;
    function schedule() {
      refresh();
      const now = new Date();
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = window.setTimeout(schedule, Math.min(REFRESH_INTERVAL_MS, midnight.getTime() - now.getTime()));
    }
    schedule();
    window.addEventListener("pageshow", refresh);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  return todayKey;
};
