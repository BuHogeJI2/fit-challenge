import { Loading } from "../ui/loading";
import { Icon } from "../ui/icon";
import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Link } from "wouter";
import { getSettings, savePresets } from "../../lib/db";
import {
  clockText,
  cue,
  defaults,
  elapsedAt,
  samePreset,
  readClock,
  readFrame,
  totalSeconds,
  validPreset,
  type TClock,
  type TFrame,
  type TPreset,
} from "../../lib/timer/rounds";
import { createTimerSignals } from "../../lib/timer/signals";
import { TimerFocus } from "./timer-focus";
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
  const [unavailable, setUnavailable] = useState(false);
  const [signals] = useState(() => createTimerSignals(setUnavailable));
  const previous = useRef<TFrame | null>(null);
  const stopped = clock.since === null;
  const complete = frame.stage === "Complete";
  useEffect(() => {
    if (!active || stopped || complete) return;
    const tick = () => {
      const next = readFrame(active, elapsedAt(clock, Date.now()));
      const last = previous.current;
      if (last?.stage === next.stage && last.round === next.round && last.left === next.left) return;
      const tone = cue(last, next, active);
      previous.current = next;
      if (tone && !document.hidden) signals.signal(tone, sound, buzz);
      setFrame(next);
    };
    const sync = () => {
      signals.stop();
      if (!document.hidden && sound) signals.enable();
      const current = readFrame(active, elapsedAt(clock, Date.now()));
      previous.current = current;
      setFrame(current);
    };
    tick();
    const id = window.setInterval(tick, 100);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, [active, clock, stopped, complete, buzz, sound, signals]);
  useEffect(() => signals.close, [signals]);
  const setup = {
    name: name.trim() || "Custom",
    rounds: /^\d+$/.test(tile.rounds) ? Number(tile.rounds) : NaN,
    work: readClock(tile.work),
    rest: readClock(tile.rest),
    prepare: readClock(tile.prepare),
  };
  const reset = () => {
    signals.stop();
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    previous.current = null;
    adjust(initialClock);
    activate(null);
    setError("");
  };
  if (!settings) return <Loading label="round timer" />;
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
  const toggle = () => {
    if (!active) return;
    const current = Date.now();
    if (stopped) {
      if (sound) signals.enable();
      adjust({ ...clock, since: current });
    } else {
      signals.stop();
      const elapsed = elapsedAt(clock, current);
      const paused = readFrame(active, elapsed);
      previous.current = paused;
      setFrame(paused);
      adjust({ elapsed, since: null });
    }
  };
  if (active)
    return (
      <TimerFocus
        setup={active}
        frame={frame}
        stopped={stopped}
        reset={reset}
        toggle={toggle}
        soundUnavailable={sound && unavailable}
      />
    );
  const valid = validPreset(setup);
  return (
    <section className={c.stack}>
      <Link href="/exercises" className={c.back}>
        <Icon name="Left" /> Training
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
          <span>Work + rest</span>
          <strong>{clockText(totalSeconds(setup))}</strong>
        </div>
      ) : (
        <p className={c.error}>Use 1–999 rounds and mm:ss, up to 99:59. Work must exceed zero.</p>
      )}
      <Button
        disabled={!valid}
        onClick={() => {
          signals.stop();
          if (sound) signals.enable();
          activate(setup);
          adjust({ elapsed: 0, since: Date.now() });
          setFrame(readFrame(setup, 0));
        }}
      >
        Start timer
      </Button>
      <div className={c.row}>
        <div className={c.picks}>
          {options.map((row) => (
            <Button
              variant={samePreset(row, setup) ? "filled" : "soft"}
              aria-pressed={samePreset(row, setup)}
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
      <div className={c.panel}>
        {cell("prepare", "Preparation")}
        <div className={c.row}>
          <label className={c.check}>
            <input
              type="checkbox"
              className={c.toggle}
              checked={sound}
              onChange={() => {
                signals.stop();
                setUnavailable(false);
                setSound(!sound);
              }}
            />{" "}
            Sound
          </label>
          {sound && (
            <Button
              variant="quiet"
              size="sm"
              onClick={() => {
                signals.enable();
                signals.signal("Work", true, false);
              }}
            >
              Test bell
            </Button>
          )}
          {typeof navigator.vibrate === "function" && (
            <label className={c.check}>
              <input type="checkbox" className={c.toggle} checked={buzz} onChange={() => setBuzz(!buzz)} />{" "}
              Vibration
            </label>
          )}
        </div>
        {sound && unavailable && (
          <p role="status" className={c.error}>
            Sound unavailable on this device.
          </p>
        )}
        <p className={c.hint}>
          {valid && <>With preparation · {clockText(totalSeconds(setup) + setup.prepare)}. </>}Keep this view
          open. Locking the screen may silence cues.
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
