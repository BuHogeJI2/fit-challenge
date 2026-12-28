import type { TWeightEntry } from "../../lib/db";

export interface IWeightTrendProps {
  entries: TWeightEntry[];
  today: string;
  goal: number | null;
  params: URLSearchParams;
  update: (params: Record<string, string | null>) => void;
  edit: (entry: TWeightEntry) => void;
  log: () => void;
}
