import { Icon } from "../ui/icon";
import { ActivityShortcut } from "./activity-shortcut";
import { formatFullDate } from "../../lib/dates";
import { useLiveQuery } from "dexie-react-hooks";
import { navigateApp } from "../../lib/navigation";
import { Link } from "wouter";
import {
  addDays,
  formatShortDate,
  formatDateRange,
  formatDayOfMonth,
  getWeekStart,
  useToday,
} from "../../lib/dates";
import { listSets, listTrainings, listWeightEntries } from "../../lib/db";
import { formatSignedWeightValue, formatWeightValue } from "../../lib/numbers";
import { getTrainingDayCounts } from "../../lib/stats";
import { weightTrend } from "../../lib/stats/trend";
import { Trend } from "../charts/trend";
import { Loading } from "../ui/loading";
import { readSchedule } from "../../lib/db/food-days.repo";
import { FoodSummary } from "../food-journal";
import { WorkoutAction } from "../workout";
import { Button } from "../ui";
import { todayClasses as c } from "./today.styles";
import type { ITodayProps } from "./today.types";

export function Today({ log }: ITodayProps) {
  const today = useToday();
  const schedule = useLiveQuery(readSchedule, []);
  const weights = useLiveQuery(listWeightEntries, []);
  const trainings = useLiveQuery(listTrainings, []);
  const sets = useLiveQuery(listSets, []);
  const start = getWeekStart(today);
  const days = getTrainingDayCounts(trainings ?? [], sets ?? [], start);
  const count = days.reduce((sum, d) => sum + d.count, 0);
  const active = days.filter((d) => d.count).length;
  const { latest, change, ...plot } = weightTrend(weights ?? [], "1M", today);

  return (
    <section className={c.stack}>
      <div className={c.hero}>
        <div className={c.row}>
          <div>
            <p className={c.context}>Body weight</p>
            <p className={c.number}>
              {latest && formatWeightValue(latest.weightKg)}
              {latest && <span className={c.unit}> kg</span>}
            </p>
            {latest && <p className={c.context}>{formatFullDate(latest.date)}</p>}
          </div>
          {weights && (
            <button className={c.shortcut} onClick={log}>
              {latest ? "+ Log weight" : "Log your first weight"}
            </button>
          )}
        </div>
        {weights ? (
          <div className={c.plot}>
            {latest && (
              <p className={c.change}>
                {change == null ? "—" : formatSignedWeightValue(change) + " kg"} · 30 days
              </p>
            )}
            <Trend compact {...plot} metric="7-day weight trend" unit="kg" />
          </div>
        ) : (
          <p role="status">Loading weight…</p>
        )}
        <Link href="/weight?range=1M" className={c.trend} aria-label="View weight trend">
          <span>{formatShortDate(plot.start)}</span>
          <span>
            {formatShortDate(today)} <Icon name="Right" />
          </span>
        </Link>
      </div>
      {schedule ? (
        <FoodSummary
          key={today}
          schedule={schedule}
          compact
          date={today}
          log={() => navigateApp("/today?log=food", { state: { journal: true } })}
        />
      ) : (
        <Loading label="nutrition" compact />
      )}
      <div className={c.panel}>
        <Link className={c.row} href={"/exercises?week=" + start}>
          <h2 className={c.heading}>Training this week</h2>
          <strong>
            {sets && trainings ? count + " session" + (count === 1 ? "" : "s") : "…"} <Icon name="Right" />
          </strong>
        </Link>
        <div className={c.week}>
          {days.map((day, i) => (
            <div
              key={day.date}
              className={c.day}
              aria-label={
                formatFullDate(day.date) + ", " + day.count + (day.count === 1 ? " session" : " sessions")
              }
            >
              {"MTWTFSS"[i]}
              <span className={day.date === today ? c.today : day.count ? c.active : c.idle}>
                {formatDayOfMonth(day.date)}
              </span>
              {day.count || "·"}
            </div>
          ))}
        </div>
        <p className={c.meta}>
          {formatDateRange(start, addDays(start, 6), today)} · {active} active {active === 1 ? "day" : "days"}
        </p>
      </div>
      <div className={c.buttons}>
        <WorkoutAction />
        {sets && <ActivityShortcut today={today} sets={sets} />}
      </div>
      <Button
        variant="outline"
        onClick={() => navigateApp("/today?log=activity", { state: { journal: true } })}
      >
        Log activity
      </Button>
    </section>
  );
}
