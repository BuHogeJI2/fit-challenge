import { useEffect, useRef, useState } from "react";
import { saveWorkout } from "../db/workout.repo";
import type { TDraft } from "./workout.types";

export function useDraft(original: TDraft, generation: number) {
  const [draft, setDraft] = useState(original);
  const [failure, setFailure] = useState("");
  const [pending, setPending] = useState(false);
  const pendingWrite = useRef(Promise.resolve(original));
  const current = useRef(original);
  const stopped = useRef(false);

  const update = (next: TDraft) => {
    current.current = next;
    setDraft(next);
    setPending(true);
    const task = pendingWrite.current.then(async (saved) => {
      if (stopped.current) return saved;
      try {
        return await saveWorkout({ ...next, revision: saved.revision }, generation);
      } catch (error) {
        stopped.current = true;
        setFailure(error instanceof Error ? error.message : "Could not save your workout.");
        return saved;
      }
    });
    pendingWrite.current = task;
    void task.then((saved) => {
      if (task === pendingWrite.current && !stopped.current) {
        setDraft(saved);
        setPending(false);
      }
    });
  };
  const retry = () => {
    stopped.current = false;
    setFailure("");
    update(current.current);
  };
  const flush = async () => {
    const result = await pendingWrite.current;
    if (stopped.current) throw Error("Resolve the save error first.");
    return result;
  };
  useEffect(() => {
    if (!pending) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [pending]);
  return { draft, update, pending, failure, retry, flush };
}
