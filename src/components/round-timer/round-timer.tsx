import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Link } from "wouter";
import { getSettings, savePresets } from "../../lib/db";
import {
  clockText,
  cue,
  defaults,
  elapsedAt,
  readClock,
  readFrame,
  totalSeconds,
  validPreset,
  type TClock,
  type TFrame,
  type TPreset,
} from "../../lib/timer/rounds";
import { enableAudio, signal } from "../../lib/timer/signals";
import { ActivityLog } from "../activity-log";
import { Button, Field, Sheet } from "../ui";
import { TimerTile } from "./timer-tile";
import { roundTimerClasses as c } from "./round-timer.styles";

const initialClock: TClock = { elapsed: 0, since: null };
const ready = (setup: TPreset) => ({
  rounds: String(setup.rounds),
  work: clockText(setup.work),
  rest: clockText(setup.rest),
  prepare: clockText(setup.prepare),
});

export function RoundTimer() {
  const settings = useLiveQuery(getSettings, []);
  const [tile, change] = useState(ready(defaults));
  const [name, rename] = useState(defaults.name);
  const [active, activate] = useState<TPreset | null>(null);
  const [clock, adjust] = useState(initialClock);
  const [frame, setFrame] = useState<TFrame>({ stage: "Prepare", left: 0, round: 1 });
  const [sound, setSound] = useState(true);
  const [buzz, setBuzz] = useState(false);
  const [error, setError] = useState("");
  const [preset, edit] = useState(false);
  const [busy, wait] = useState(false);
  const [log, record] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const previous = useRef<TFrame | null>(null);
  const view = useRef<HTMLDivElement>(null);
  const stopped = clock.since === null;
  const complete = frame.stage === "Complete";
  useEffect(() => {
    if (!active || stopped || complete) return;
    const tick = () => {
      const next = readFrame(active, elapsedAt(clock, Date.now()));
      const tone = cue(previous.current, next, active);
      previous.current = next;
      if (tone && !document.hidden) signal(sound ? audio.current : null, tone, buzz);
      setFrame(next);
    };
    tick();
    const id = window.setInterval(tick, 100);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("pageshow", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("pageshow", tick);
    };
  }, [active, clock, stopped, complete, buzz, sound]);
  useEffect(
    () => () => {
      void audio.current?.close().catch(() => undefined);
    },
    [],
  );
  const setup = {
    name: name.trim() || "Custom",
    rounds: /^\d+$/.test(tile.rounds) ? Number(tile.rounds) : NaN,
    work: readClock(tile.work),
    rest: readClock(tile.rest),
    prepare: readClock(tile.prepare),
  };
  const reset = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    previous.current = null;
    adjust(initialClock);
    activate(null);
    record(false);
    setError("");
  };
  if (!settings) return <p>Loading presets…</p>;
  const presets = [...settings.presets];
  const options = [
    defaults,
    { ...defaults, name: "Pads", rounds: 4, work: 120, rest: 30 },
    { ...defaults, name: "Sparring", rounds: 3 },
    ...presets,
  ].filter((row, i) => i >= 3 || !presets.some((p) => p.name.toLowerCase() === row.name.toLowerCase()));
  const save = async (remove = false) => {
    if (busy) return;
    const without = presets.filter((item) => item.name.toLowerCase() !== setup.name.toLowerCase());
    if (!remove && without.length !== presets.length && !confirm("Replace " + name + "?")) return;
    wait(true);
    try {
      await savePresets(remove ? without : [...without, setup]);
      edit(false);
      setError("");
    } catch {
      setError("Could not save presets. Retry.");
    } finally {
      wait(false);
    }
  };
  const cell = (key: keyof typeof tile, label: string) => (
    <TimerTile
      label={label}
      count={key === "rounds"}
      value={tile[key]}
      onValue={(value) => change({ ...tile, [key]: value })}
    />
  );
  if (active)
    return (
      <div ref={view} className={c.run}>
        <p className={c.kicker}>
          {active.name} · Round {frame.round} / {active.rounds}
        </p>
        <p className={c.phase} aria-live="polite">
          {complete ? "Complete" : stopped ? "Paused · " + frame.stage : frame.stage}
        </p>
        <output className={c.timer} aria-live="off">
          {clockText(frame.left)}
        </output>
        <p>
          {frame.stage === "Work" && frame.left <= 10 && active.work > 10
            ? "Final seconds"
            : "Total " + clockText(totalSeconds(active))}
        </p>
        {complete ? (
          <>
            <Button onClick={() => record(true)}>Save activity</Button>
            <Button variant="outline" onClick={reset}>
              Skip
            </Button>
          </>
        ) : (
          <>
            <Button
              onClick={() => {
                const current = Date.now();
                if (stopped) {
                  if (sound && audio.current?.state === "suspended")
                    void audio.current.resume().catch(() => undefined);
                  adjust({ ...clock, since: current });
                } else {
                  const elapsed = elapsedAt(clock, current);
                  setFrame(readFrame(active, elapsed));
                  adjust({ elapsed, since: null });
                }
              }}
            >
              {stopped ? "Resume" : "Pause"}
            </Button>
            <div className={c.row}>
              <Button variant="quiet" onClick={reset}>
                Reset
              </Button>
              {document.fullscreenEnabled && (
                <Button
                  variant="quiet"
                  onClick={() => {
                    void (
                      document.fullscreenElement
                        ? document.exitFullscreen()
                        : view.current!.requestFullscreen()
                    ).catch(() => setError("Using screen view. Fullscreen unavailable."));
                  }}
                >
                  Fullscreen
                </Button>
              )}
            </div>
          </>
        )}
        {error && <p role="status">{error}</p>}
        {log && <ActivityLog seconds={totalSeconds(active)} close={() => record(false)} afterSave={reset} />}
      </div>
    );
  const valid = validPreset(setup);
  return (
    <section className={c.stack}>
      <Link href="/exercises" className={c.back}>
        ‹ Training
      </Link>
      <h1 className={c.heading}>Round timer</h1>
      <div className={c.face}>
        <p className={c.kicker}>Round 1 / {tile.rounds || "—"}</p>
        <p className={c.clock}>{Number.isFinite(setup.work) ? clockText(setup.work) : "—"}</p>
        <strong>Ready</strong>
      </div>
      <div className={c.tiles}>
        {cell("rounds", "Rounds")}
        {cell("work", "Round")}
        {cell("rest", "Rest")}
      </div>
      {valid ? (
        <div className={c.row}>
          <span>Total duration</span>
          <strong>{clockText(totalSeconds(setup))}</strong>
        </div>
      ) : (
        <p className={c.error}>Use 1–999 rounds and mm:ss, up to 99:59. Work must exceed zero.</p>
      )}
      <Button
        disabled={!valid}
        onClick={() => {
          if (sound) audio.current ??= enableAudio();
          activate(setup);
          adjust({ elapsed: 0, since: Date.now() });
          setFrame(readFrame(setup, 0));
        }}
      >
        Start timer
      </Button>
      <div className={c.panel}>
        <div className={c.row}>
          <h2 className={c.title}>Presets</h2>
          <Button
            variant="quiet"
            size="sm"
            disabled={!valid}
            onClick={() => {
              setError("");
              edit(true);
            }}
          >
            Save preset
          </Button>
        </div>
        <div className={c.picks}>
          {options.map((row) => (
            <Button
              variant="soft"
              key={row.name}
              size="sm"
              onClick={() => {
                change(ready(row));
                rename(row.name);
              }}
            >
              {row.name}
            </Button>
          ))}
        </div>
        <div className={c.row}>
          {cell("prepare", "Preparation")}
          <label className={c.check}>
            <input type="checkbox" checked={sound} onChange={() => setSound(!sound)} /> Sound
          </label>
          {typeof navigator.vibrate === "function" && (
            <label className={c.check}>
              <input type="checkbox" checked={buzz} onChange={() => setBuzz(!buzz)} /> Vibration
            </label>
          )}
        </div>
        <p className={c.hint}>
          Keep this view open. Preparation is extra. Sound and vibration may stop with the screen locked.
        </p>
      </div>
      <Sheet title="Timer preset" open={preset} onClose={() => edit(false)}>
        <div data-guard-edit>
          <Field
            label="Preset name"
            maxLength={60}
            value={name}
            onChange={(event) => rename(event.target.value)}
          />
        </div>
        {error && (
          <p role="alert" className={c.error}>
            {error}
          </p>
        )}
        <Button disabled={busy || !valid || !name.trim()} onClick={() => void save()}>
          Save preset
        </Button>
        {presets.some((row) => row.name === name) && (
          <Button variant="outline" disabled={busy} onClick={() => void save(true)}>
            Remove preset
          </Button>
        )}
      </Sheet>
    </section>
  );
}
