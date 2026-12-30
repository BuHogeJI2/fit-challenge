import { Icon } from "../ui/icon";
import { Link } from "wouter";
import {
  navigateApp,
  getProgressPath,
  getSectionPath,
  useAppLocation,
  useAppSearch,
} from "../../lib/navigation";
import { modeNavClasses as c } from "./mode-nav.styles";

export function ModeNav() {
  const [path] = useAppLocation();
  const search = useAppSearch();
  const onLog = () => {
    const params = new URLSearchParams(search);
    params.set("log", "choose");
    navigateApp(path + "?" + params, { state: { journal: true } });
  };
  const item = (name: "Today" | "Train" | "Food" | "Progress", href: string, active: boolean) => (
    <Link href={href} aria-current={active ? "page" : undefined} className={c.link}>
      <Icon className={c.icon} name={name} />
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
          <Icon className={c.icon} name="Plus" />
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
