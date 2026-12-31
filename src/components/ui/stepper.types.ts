export interface IStepperProps {
  label: string;
  hideLabel?: boolean;
  approximate?: boolean;
  adjustments?: { increase?: () => void; decrease?: () => void };
  value: string;
  onValue: (text: string) => void;
  onCommit?: (text: string) => void;
  unit?: string;
  hint?: string;
  error?: string | null;
  placeholder?: string;
  step?: number;
  min?: number;
  max?: number;
  precision?: number;
  disabled?: boolean;
}
