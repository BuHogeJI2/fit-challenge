import type { ReactNode } from "react";

export interface ISheetProps {
  open: boolean;
  dirty?: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}
