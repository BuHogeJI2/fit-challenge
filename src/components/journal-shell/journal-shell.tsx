import { Icon } from "../ui/icon";
import { useLayoutEffect } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Link } from "wouter";
import { formatFullDate, useToday } from "../../lib/dates";
import { getSettings, listWeightEntries, restoreWeightEntry, deleteWeightEntry } from "../../lib/db";
import {
  appHref,
  getAppPath,
  closeJournal,
  getSectionPath,
  navigateApp,
  useAppLocation,
  useAppSearch,
} from "../../lib/navigation";
import { Sheet, Button, useToast } from "../ui";
import { WeightEntrySheet } from "../weight-entry-sheet";

import { FoodLog } from "../food-journal";
import { ActivityLog } from "../activity-log";
import { WorkoutAction } from "../workout";
import { Today } from "../today";
import { journalShellClasses as c } from "./journal-shell.styles";

function JournalActions() {
  const today = useToday();
  const appearance = useLiveQuery(
    () =>
      getSettings()
        .then((settings) => settings.appearance)
        .catch(() => "system"),
    [],
  );
  useLayoutEffect(() => {
    const root = document.documentElement;
    const scheme = window.matchMedia?.("(prefers-color-scheme: dark)");
    const color = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const sync = () => {
      root.dataset.theme = appearance ?? "system";
      const ground = getComputedStyle(root).getPropertyValue("--color-ground").trim();
      if (color && ground) color.content = ground;
      const bar = document.querySelector<HTMLMetaElement>(
        'meta[name="apple-mobile-web-app-status-bar-style"]',
      );
      if (bar) bar.content = getComputedStyle(root).colorScheme === "dark" ? "black-translucent" : "default";
    };
    sync();
    scheme?.addEventListener?.("change", sync);
    window.addEventListener("pageshow", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      scheme?.removeEventListener?.("change", sync);
      window.removeEventListener("pageshow", sync);
      document.removeEventListener("visibilitychange", sync);
      delete root.dataset.theme;
    };
  }, [appearance]);

  const toast = useToast();
  const [path] = useAppLocation();
  const params = new URLSearchParams(useAppSearch());
  const log = params.get("log");
  const open = (action: string) => {
    params.set("log", action);
    navigateApp(path + "?" + params, { replace: Boolean(log), state: { journal: true } });
  };
  const close = () =>
    closeJournal(() => {
      params.delete("log");
      navigateApp(path + (params.size ? "?" + params : ""), { replace: true });
    });
  const entries = useLiveQuery(async () => (log === "weight" ? await listWeightEntries() : null), [log]);
  return (
    <>
      {path === "/today" && <Today log={() => open("weight")} />}

      <Sheet title="Log something" open={log === "choose"} onClose={close}>
        <Button variant="outline" onClick={() => open("weight")}>
          Weight
        </Button>
        <WorkoutAction />
        <Button variant="outline" onClick={() => open("food")}>
          Food
        </Button>
        <Button variant="outline" onClick={() => open("activity")}>
          Activity
        </Button>
      </Sheet>
      {log === "food" && path !== "/food" && <FoodLog today={today} date={today} close={close} />}
      {log === "activity" && <ActivityLog close={close} />}
      {entries && log === "weight" && (
        <WeightEntrySheet
          state={{ mode: "new" }}
          entries={entries}
          todayKey={today}
          onClose={close}
          onSaved={() => {
            close();
            toast.show({ message: "Weight saved." });
          }}
          onDelete={async (entry, generation) => {
            const undo = await deleteWeightEntry(entry.id, { record: entry, generation });
            close();
            if (undo)
              toast.show({
                message: "Weight deleted.",
                action: {
                  label: "Undo",
                  onAction: async () => {
                    if (!(await restoreWeightEntry(undo)))
                      toast.show({ message: "Undo is no longer available." });
                  },
                },
              });
          }}
        />
      )}
    </>
  );
}

export function Header() {
  const [path] = useAppLocation();
  const today = useToday();
  const foodParams = new URLSearchParams(useAppSearch());
  const title =
    path === "/food"
      ? "Food"
      : path === "/today"
        ? "Today"
        : path === "/weight" || path.startsWith("/progress/")
          ? "Progress"
          : path === "/exercises"
            ? "Training"
            : null;
  return (
    <header className={c.header}>
      <div className={c.row}>
        <Link href="/today" className={c.brand}>
          fit<span className={c.dot}>.</span>
        </Link>
        <Link href="/settings" aria-label="Settings" className={c.gear} title="Settings">
          <svg viewBox="0 0 24 24" className={c.icon} aria-hidden="true">
            <path d="M10 2h4l.6 2.4 2.1 1.2L19 5l2 3.4-1.6 1.8v3.6l1.6 1.8-2 3.4-2.3-.6-2.1 1.2L14 22h-4l-.6-2.4-2.1-1.2L5 19l-2-3.4 1.6-1.8v-3.6L3 8.4 5 5l2.3.6 2.1-1.2Z" />
            <circle cx="12" cy="12" r="3.5" />
          </svg>
        </Link>
      </div>
      {title && (
        <div className={c.titles}>
          <div className={c.row}>
            <h1 className={c.title}>{title}</h1>
            {title === "Progress" && path !== "/progress/weekly" && path !== "/progress/exercises" && (
              <Link className={c.overview} href={appHref("/progress/weekly", { from: getAppPath() })}>
                Weekly overview <Icon name="Right" />
              </Link>
            )}
            {path === "/today" && <p className={c.date}>{formatFullDate(today)}</p>}
            {path === "/food" && foodParams.has("library") && (
              <Button
                variant="quiet"
                aria-label="Create food"
                onClick={() => {
                  foodParams.set("log", "manage");
                  navigateApp("/food?" + foodParams, { state: { journal: true } });
                }}
              >
                <Icon name="Plus" />
              </Button>
            )}
          </div>
          {title === "Progress" && (
            <nav aria-label="Progress views" className={c.tabs}>
              <Link
                className={c.tab}
                href={getSectionPath("/weight")}
                aria-current={path === "/weight" ? "page" : undefined}
              >
                Weight
              </Link>
              <Link
                className={c.tab}
                href={getSectionPath("/progress/exercises")}
                aria-current={path === "/progress/exercises" ? "page" : undefined}
              >
                Exercises
              </Link>
              <Link
                className={c.tab}
                href={getSectionPath("/progress/nutrition")}
                aria-current={path === "/progress/nutrition" ? "page" : undefined}
              >
                Nutrition
              </Link>
            </nav>
          )}
        </div>
      )}
    </header>
  );
}

export { JournalActions };
