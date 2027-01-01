import type { TDayFilter, TDayStatus } from "../../lib/nutrition/day-status";
import type { nutritionPeriod } from "../../lib/stats/overview";

export interface ICoverageProps {
  start: string;
  end: string;
  filter: TDayFilter;
  report: ReturnType<typeof nutritionPeriod>;
}

export interface ICompareProps {
  name: string;
  value: number | null;
  previous: number | null;
  unit: string;
  detail: string;
}

export interface IDailyPlotProps {
  start: string;
  end: string;
  selected: string;
  nutrition?: { filter: TDayFilter; status: TDayStatus; pauses: string[] };
  onSelect: (date: string) => void;
  series: {
    name: string;
    unit: string;
    points: { date: string; value: number; striped?: boolean; paused?: boolean; partial?: boolean }[];
    markers?: boolean;
    bars?: boolean;
    goal?: number | null;
    energy?: boolean;
  }[];
}
