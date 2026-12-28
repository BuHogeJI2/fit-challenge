import { Link } from "wouter";
import {
  navigateApp,
  getProgressPath,
  getSectionPath,
  useAppLocation,
  useAppSearch,
} from "../../lib/navigation";
import { modeNavClasses as c } from "./mode-nav.styles";

const icons = {
  Today: "M3 10 12 3 21 10 M5 9v12h5v-7h4v7h5V9",
  Train: "M2 10v4m3-8v12m3-10v8m0-4h8m0-4v8m3-10v12m3-8v4",
  Food: "M5 3v6a3 3 0 0 0 6 0V3M8 3v18M19 21V3c-3 3-4 7-4 11h4",
  Progress: "M3 3v17h18M6 15l4-6 4 3 6-8",
  Log: "M5 12h14M12 5v14",
};

function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg className={c.icon} viewBox="0 0 24 24" aria-hidden="true">
      <path d={icons[name]} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ModeNav() {
  const [path] = useAppLocation();
  const search = useAppSearch();
  const onLog = () => {
    const params = new URLSearchParams(search);
    params.set("log", "choose");
    navigateApp(path + "?" + params, { state: { journal: true } });
  };
  const item = (name: Exclude<keyof typeof icons, "Log">, href: string, active: boolean) => (
    <Link href={href} aria-current={active ? "page" : undefined} className={c.link}>
      <Icon name={name} />
      {name}
    </Link>
  );
  return (
    <nav aria-label="Mode" className={c.nav}>
      {item("Today", "/today", path === "/today")}
      {item(
        "Train",
        getSectionPath("/exercises"),
        path === "/train/timer" ||
          path === "/workout" ||
          path === "/exercises" ||
          path.startsWith("/trainings/"),
      )}
      <button className={c.action} onClick={onLog}>
        <span className={c.plus}>
          <Icon name="Log" />
        </span>
        Log
      </button>
      {item("Food", getSectionPath("/food"), path === "/food")}
      {item(
        "Progress",
        getProgressPath(),
        path === "/weight" || path.startsWith("/progress/") || path.startsWith("/exercises/"),
      )}
    </nav>
  );
}
