import type { TPeriod } from "../../lib/stats/trend";

export interface ITrendProps {
  points: { date: string; value: number; mean?: number }[];
  start: string;
  end: string;
  metric: string;
  unit: string;
  compact?: boolean;
  plotHeight?: number;
  picked?: string | null;
  includeGoal?: boolean;
  onInspect?: (date: string) => void;
  goal?: number | null;
  gapDays?: boolean;
  bars?: boolean;
  precision?: number;
}

export interface IRangeProps {
  value: TPeriod;
  onChange: (value: TPeriod) => void;
}

export interface IPeriodNavProps {
  start: string;
  end: string;
  today: string;
  previous?: string;
  next?: string;
  onEnd: (end: string) => void;
  label?: string;
}
