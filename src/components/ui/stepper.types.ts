export interface IStepperProps {
  label: string;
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
