import { clockText, readClock } from "../../lib/timer/rounds";
import type { ITimerTileProps } from "./round-timer.types";
import { roundTimerClasses as c } from "./round-timer.styles";

export function TimerTile({ value, count, label, onValue }: ITimerTileProps) {
  const amount = count ? Number(value) : readClock(value);
  const step = count ? 1 : 5;
  const min = count || label === "Round" ? 1 : 0;
  const max = count ? 999 : 5999;
  const adjust = (direction: number) => {
    const next = Number.isFinite(amount) ? Math.min(max, Math.max(min, amount + step * direction)) : min;
    onValue(count ? String(next) : clockText(next));
  };
  const inline = label === "Preparation";
  const stepper = (direction: number) => (
    <button
      className={inline ? c.adjust : c.tap}
      aria-label={(direction < 0 ? "Decrease " : "Increase ") + label}
      onClick={() => adjust(direction)}
    >
      {direction < 0 ? "−" : "+"}
    </button>
  );
  return (
    <div className={inline ? c.prepare : c.tile}>
      <label htmlFor={"timer-" + label}>{label}</label>
      {inline && stepper(-1)}
      <input
        id={"timer-" + label}
        className={inline ? c.inline : c.value}
        value={value}
        inputMode={count ? "numeric" : "text"}
        placeholder={count ? "6" : "mm:ss"}
        maxLength={count ? 3 : 5}
        onFocus={(e) => e.target.select()}
        onChange={(e) => onValue(e.target.value)}
        onBlur={() => {
          if (!count && Number.isFinite(amount)) onValue(clockText(amount));
        }}
      />
      {inline ? (
        stepper(1)
      ) : (
        <div className={c.pair}>
          {stepper(-1)}
          {stepper(1)}
        </div>
      )}
    </div>
  );
}
