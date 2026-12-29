import type { TPreset, TFrame } from "../../lib/timer/rounds";
export interface ITimerFocusProps {
  setup: TPreset;
  frame: TFrame;
  stopped: boolean;
  soundUnavailable: boolean;
  toggle: () => void;
  reset: () => void;
}

export interface ITimerTileProps {
  count: boolean;
  value: string;
  onValue: (value: string) => void;
  label: string;
}
