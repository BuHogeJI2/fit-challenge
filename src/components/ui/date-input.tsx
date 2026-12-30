import { Icon } from "./icon";
import { forwardRef, type InputHTMLAttributes } from "react";
import clsx from "clsx";
import { formatFullDate } from "../../lib/dates";
import { fieldClasses as c } from "./field.styles";

export const DateInput = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & { display?: string }
>(({ className, display, ...props }, ref) => (
  <span className={clsx(c.date, className)}>
    <span aria-hidden>
      {display ?? (props.value ? formatFullDate(String(props.value)) : "Choose date")} <Icon name="Down" />
    </span>
    <input
      {...props}
      type="date"
      ref={ref}
      className={c.native}
      onClick={(e) => {
        try {
          e.currentTarget.showPicker?.();
        } catch {
          e.currentTarget.focus();
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.currentTarget.click();
        }
      }}
    />
  </span>
));
DateInput.displayName = "DateInput";
