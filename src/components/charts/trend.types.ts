import type { TPeriod } from "../../lib/stats/trend";

export interface ITrendProps {
  points: { date: string; value: number; mean?: number }[];
  start: string;
  end: string;
  metric: string;
  unit: string;
  compact?: boolean;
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
