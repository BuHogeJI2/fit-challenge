import { useReducer, useRef, useState } from "react";
import { finishPortionDraft, storePortionDraft } from "../db/portion-drafts.repo";
import { portionValue } from "./portion-value";
import { sections } from "./entry";
import type { TFood, TFoodEntry, TPortionDraft } from "./food.types";

function initialDraft(original: TFoodEntry, food?: TFood): TPortionDraft {
  return {
    id: original.id,
    original,
    revision: 0,
    value: portionValue(original, food),
    sourceFactor: food?.gramsPerUnit ?? null,
    date: original.date,
    section: original.section,
    custom: sections.includes(original.section) ? "" : original.section,
    scroll: 0,
    focus: "Portion",
    route: location.hash,
  };
}

type TEdit = Partial<Omit<TPortionDraft, "id" | "revision">>;

function revise(current: TPortionDraft, change: TEdit) {
  return { ...current, ...change, revision: current.revision + 1 };
}

export function usePortionDraft(
  row: TFoodEntry,
  food: TFood | undefined,
  restored: TPortionDraft | undefined,
  generation: number,
) {
  const [draft, dispatch] = useReducer(revise, restored ?? initialDraft(row, food));
  const latest = useRef(draft);
  const stored = useRef(restored);
  const writes = useRef(Promise.resolve());
  const [failure, fail] = useState("");

  function change(patch: TEdit) {
    const next = revise(latest.current, patch);
    latest.current = next;
    dispatch(patch);
    writes.current = writes.current.then(async () => {
      try {
        await storePortionDraft(next, stored.current, generation);
        stored.current = next;
        fail("");
      } catch (e) {
        fail((e as Error).message);
      }
    });
  }

  async function flush() {
    await writes.current;
    if (latest.current.revision && stored.current !== latest.current)
      throw Error("Draft not saved. Retry before continuing.");
  }

  async function finish(entry?: TFoodEntry) {
    if (entry) await flush();
    else await writes.current;
    await finishPortionDraft(latest.current.original, stored.current, generation, entry);
  }

  return { draft, change, flush, finish, failure };
}
