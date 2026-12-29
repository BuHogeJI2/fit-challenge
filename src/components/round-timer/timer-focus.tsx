import { useLayoutEffect, useRef, useState } from "react";
import { useUnsavedChanges } from "../../lib/navigation";
import { clockText, nextInterval, totalSeconds } from "../../lib/timer/rounds";
import { ActivityLog } from "../activity-log";
import type { ITimerFocusProps } from "./round-timer.types";
import { roundTimerClasses as c } from "./round-timer.styles";

export function TimerFocus({ setup, frame, stopped, toggle, reset }: ITimerFocusProps) {
  const modal = useRef<HTMLDialogElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const [log, record] = useState(false);
  const [error, setError] = useState("");
  const [operationId] = useState(() => crypto.randomUUID());
  const complete = frame.stage === "Complete";
  const warning = !stopped && frame.stage === "Work" && frame.left <= 10 && setup.work > 10;
  const next = nextInterval(setup, frame);
  const length = frame.stage === "Prepare" ? setup.prepare : frame.stage === "Rest" ? setup.rest : setup.work;
  useUnsavedChanges(!complete, "End the timer without logging an activity?");
  useLayoutEffect(() => {
    const dialog = modal.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const end = () => {
    if (!complete && confirm("End the timer without logging an activity?")) reset();
  };
  const fullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await view.current!.requestFullscreen();
    } catch {
      setError("Fullscreen unavailable. Timer still running in this view.");
    }
  };

  return (
    <dialog
      aria-label="Round timer"
      className={c.modal}
      ref={modal}
      onCancel={(event) => {
        event.preventDefault();
        end();
      }}
    >
      <div className={c.run} ref={view}>
        <p className={c.kicker}>
          {setup.name} · Round {frame.round} / {setup.rounds}
        </p>
        <div className={c.focus}>
          <p className={warning ? c.warning : c.phase} aria-live="polite">
            {complete
              ? "Complete"
              : stopped
                ? "Paused · " + frame.stage
                : warning
                  ? "Work · Final seconds"
                  : frame.stage}
          </p>
          <output className={c.timer} aria-live="off">
            {clockText(frame.left)}
          </output>
          <div className={c.progress}>
            <div className={c.remaining} style={{ width: (frame.left / length) * 100 + "%" }} />
          </div>
          <strong>{next ? "Next · " + next : "Activity · " + clockText(totalSeconds(setup))}</strong>
        </div>
        {error && <p role="status">{error}</p>}
        <div className={c.controls}>
          {complete ? (
            <>
              <button className={c.action} onClick={() => record(true)}>
                Save activity
              </button>
              <button className={c.option} onClick={reset}>
                Skip
              </button>
            </>
          ) : (
            <>
              <button className={c.action} onClick={toggle}>
                {stopped ? "Resume" : "Pause"}
              </button>
              <div className={c.row}>
                {stopped && (
                  <button className={c.option} onClick={reset}>
                    Reset
                  </button>
                )}
                <button className={c.option} onClick={end}>
                  End session
                </button>
                {document.fullscreenEnabled && (
                  <button className={c.option} onClick={fullscreen}>
                    Fullscreen
                  </button>
                )}
              </div>
            </>
          )}
        </div>
        {log && (
          <ActivityLog
            operationId={operationId}
            seconds={totalSeconds(setup)}
            close={() => record(false)}
            afterSave={reset}
          />
        )}
      </div>
    </dialog>
  );
}
