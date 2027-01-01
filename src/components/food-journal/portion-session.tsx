import { useRef, useState, useEffect } from "react";
import { saveFood } from "../../lib/db/food.repo";
import { same } from "../../lib/nutrition/corrections";
import { usePortionDraft } from "../../lib/nutrition/use-portion-draft";
import { setResolved } from "../../lib/nutrition/portion-value";
import { startPortion } from "../../lib/nutrition/entry";
import { servingText, foodTitle } from "../../lib/nutrition/serving";
import { formatFullDate } from "../../lib/dates";
import type { TCorrection, TFood, TFoodEntry } from "../../lib/nutrition/food.types";
import { CorrectionUndo } from "../food-details/change-history";
import { Button, Sheet, useToast } from "../ui";
import { FoodEditor } from "./food-editor";
import { Portions } from "./portions";
import type { IPortionSessionProps } from "./food-journal.types";
import { foodJournalClasses as c } from "./food-journal.styles";

export function PortionSession({
  row,
  foods,
  recent,
  today,
  generation,
  restored,
  repeat,
  remove,
  close,
}: IPortionSessionProps) {
  const food = foods.find((f) => f.id === row.ref);
  const current = recent.find((entry) => entry.id === row.id);
  const { draft, change, finish, failure, flush } = usePortionDraft(row, food, restored, generation);
  const [source, edit] = useState<TFood>();
  const [dirty, mark] = useState(false);
  const [correction, corrected] = useState<TCorrection | "undone">();
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const pending = useRef(false);
  const restoreScroll = useRef(restored?.scroll);
  const focus = useRef(restored?.focus ?? "Portion");
  const toast = useToast();
  const { original, value } = draft;
  const conflict = current && !same(current, original);
  const factor = food?.gramsPerUnit ?? null;
  const factorChanged = draft.sourceFactor !== factor;
  const conversion = value.unit === "pc" && factorChanged;
  const displayDraft = factorChanged && !conversion ? { ...draft, value: { ...value, factor } } : draft;
  const count = value.resolved && value.factor ? value.resolved / value.factor : null;

  useEffect(() => {
    const scroll = restoreScroll.current;
    if (source || scroll === undefined) return;
    const frame = requestAnimationFrame(() => {
      const dialog = document.querySelector("dialog[open]");
      if (!dialog) return;
      const fields = dialog.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input,select");
      const target = Array.from(fields).find((field) =>
        field.labels?.[0]?.textContent?.trim().startsWith(focus.current),
      );
      target?.focus({ preventScroll: true });
      dialog.scrollTop = scroll;
    });
    return () => cancelAnimationFrame(frame);
  }, [source, correction]);

  async function run(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    wait(true);
    fail("");
    try {
      await action();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      pending.current = false;
      wait(false);
    }
  }

  function returnToPortion(record?: TCorrection) {
    if (record) {
      const before = record.before.foodLog.find((r) => r.id === row.id);
      const after = record.after.foodLog.find((r) => r.id === row.id);
      if (after && same(before, original)) change({ original: after });
      corrected(record);
    }
    mark(false);
    edit(undefined);
    fail("");
  }

  function openSource() {
    restoreScroll.current = document.querySelector("dialog[open]")?.scrollTop ?? 0;
    change({ scroll: restoreScroll.current, focus: focus.current });
    void run(async () => {
      await flush();
      edit(food);
    });
  }

  async function save([entry]: TFoodEntry[]) {
    await run(async () => {
      const next = current ? entry : startPortion([entry], entry.date, entry.section)[0];
      await finish(next);
      toast.show({ message: current ? "Portion updated." : "Entry added." });
      close();
    });
  }

  const cancel = () =>
    void run(async () => {
      await finish();
      close();
    });
  const title = source
    ? (source.revision ? "Edit " : "New ") + foodTitle(source).toLowerCase()
    : "Edit portion";

  return (
    <Sheet
      open
      title={title}
      dirty={!!source && dirty}
      onClose={() => {
        if (!busy) {
          if (source) returnToPortion();
          else close();
        }
      }}
    >
      {error && (
        <p role="alert" className={c.error}>
          {error}
        </p>
      )}
      {failure && (
        <div role="alert" className={c.error}>
          {failure}
          <Button variant="quiet" onClick={() => change({})}>
            Retry
          </Button>
        </div>
      )}
      <div className={!source && correction ? c.correction : c.silent}>
        <span role="status" aria-atomic="true">
          {correction === "undone"
            ? "Correction undone"
            : correction && (
                <>
                  Source updated · {correction.after.foodLog.length}{" "}
                  {correction.after.foodLog.length === 1 ? "entry" : "entries"}
                </>
              )}
        </span>
        {!source && correction && correction !== "undone" && (
          <CorrectionUndo
            record={correction}
            generation={generation}
            onUndo={() => {
              const prior = correction.before.foodLog.find((r) => r.id === original.id);
              const after = correction.after.foodLog.find((r) => r.id === original.id);
              if (prior && same(after, original))
                change({ original: { ...prior, revision: prior.revision + 2 } });
              corrected("undone");
            }}
          />
        )}
      </div>
      {source ? (
        <div
          onChange={() => mark(true)}
          onClickCapture={(e) => {
            if (
              (e.target as Element).closest(
                "button[aria-label^=Increase],button[aria-label^=Decrease],button[aria-pressed]",
              )
            )
              mark(true);
          }}
        >
          <FoodEditor
            key={source.id}
            food={source}
            items={foods}
            busy={busy}
            generation={generation}
            corrected={returnToPortion}
            duplicate={(f) =>
              edit({
                ...f,
                id: crypto.randomUUID(),
                name: f.name + " copy",
                pinned: false,
                archived: false,
                revision: 0,
              })
            }
            save={(f) =>
              run(async () => {
                await saveFood(f, generation);
                returnToPortion();
              })
            }
            cancel={() => {
              if (!dirty || confirm("Discard unsaved food changes?")) returnToPortion();
            }}
          />
        </div>
      ) : (
        <>
          {conflict && (
            <div className={c.panel} role="alert">
              Saved entry changed · {formatFullDate(current.date)} · {current.section} ·{" "}
              {servingText(current)}
              <Button variant="outline" onClick={() => change({ original: current })}>
                Keep draft over this version
              </Button>
            </div>
          )}
          {!current && <p role="alert">This entry was deleted. Your draft is still available.</p>}
          {conversion && (
            <div className={c.panel}>
              <strong>Amount per piece changed</strong>
              <Button
                disabled={!value.resolved}
                onClick={() =>
                  change({
                    sourceFactor: factor,
                    value: setResolved({ ...value, factor }, value.resolved!, value.basis),
                  })
                }
              >
                Keep {value.resolved} {value.basis}{" "}
                {factor && value.resolved
                  ? " · " + Number((value.resolved / factor).toFixed(2)) + " pcs"
                  : ""}{" "}
                · recommended
              </Button>
              {factor && count && (
                <Button
                  variant="outline"
                  onClick={() =>
                    change({ sourceFactor: factor, value: setResolved({ ...value, factor }, count * factor) })
                  }
                >
                  Keep {Number(count.toFixed(2))} pcs · {Number((count * factor).toFixed(2))} {value.basis}
                </Button>
              )}
            </div>
          )}
          <div
            onFocusCapture={(event) => {
              const field = event.target;
              if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement)
                focus.current = field.labels?.[0]?.textContent?.trim().split(/\s/)[0] || "Portion";
            }}
          >
            <Portions
              rows={[original]}
              foods={foods}
              today={today}
              busy={busy}
              session={{
                draft: displayDraft,
                change: (patch) =>
                  change({
                    ...patch,
                    ...(factorChanged && patch.value && (!conversion || patch.value.unit !== "pc")
                      ? { value: { ...patch.value, factor }, sourceFactor: factor }
                      : {}),
                    focus: focus.current,
                    scroll: document.querySelector("dialog[open]")?.scrollTop ?? 0,
                  }),
                onSource: openSource,
                blocked: !!conflict || conversion || !!failure,
                deleted: !current,
              }}
              save={save}
              cancel={cancel}
            />
          </div>
          {current && (
            <div className={c.row}>
              <Button disabled={busy || !!conflict} variant="quiet" onClick={() => repeat(original)}>
                Repeat entry
              </Button>
              {remove && (
                <Button
                  disabled={busy || !!conflict}
                  variant="quiet"
                  className={c.error}
                  onClick={() =>
                    void run(async () => {
                      if (draft.revision && !confirm("Discard the draft and delete this entry?")) return;
                      await finish();
                      await remove(original);
                    })
                  }
                >
                  Delete entry
                </Button>
              )}
            </div>
          )}
        </>
      )}
    </Sheet>
  );
}
