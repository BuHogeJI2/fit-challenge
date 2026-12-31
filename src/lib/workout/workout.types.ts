import type { TMetric } from "../db/db.types";

export type TDraftRow = {
  id: string;
  completed: boolean;
  reps: string;
  load: string;
  minutes: string;
  seconds: string;
  note: string;
};

export type TDraftBlock = {
  id: string;
  exerciseId: string;
  name: string;
  metric: TMetric;
  rows: TDraftRow[];
};

export type TDraft = {
  startTime?: string;
  key: "active";
  id: string;
  revision: number;
  date: string;
  name: string;
  note: string;
  blocks: TDraftBlock[];
};
