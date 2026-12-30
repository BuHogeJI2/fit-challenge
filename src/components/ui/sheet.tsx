import { useEffect, useId, useRef, useLayoutEffect } from "react";
import type { MouseEvent } from "react";
import { isClosingJournal } from "../../lib/navigation";
import { sheetClasses } from "./sheet.styles";
import type { ISheetProps } from "./sheet.types";

function snapshot(dialog: HTMLDialogElement | null) {
  const fields = dialog?.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
    "form input:not([type=search]), form select, form textarea, [data-guard-edit] input",
  );
  return Array.from(fields ?? []).map((field) => {
    const value =
      field instanceof HTMLInputElement && ["radio", "checkbox"].includes(field.type)
        ? String(field.checked)
        : field.value;
    return [field, value] as const;
  });
}
function remember(dialog: HTMLDialogElement | null, baseline: Map<Element, string>) {
  for (const [field, value] of snapshot(dialog)) {
    if (!baseline.has(field)) baseline.set(field, value);
  }
}

export function Sheet({ open, title, onClose, children, dirty }: ISheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const baseline = useRef(new Map<Element, string>());
  const capture = () => remember(dialogRef.current, baseline.current);
  const canDismiss = () => {
    const changed =
      dirty ??
      snapshot(dialogRef.current).some(
        ([field, value]) => baseline.current.has(field) && baseline.current.get(field) !== value,
      );
    return !changed || window.confirm("Discard your changes?") !== false;
  };
  const dismiss = () => {
    if (canDismiss()) onClose();
  };

  useLayoutEffect(() => {
    if (!open) {
      baseline.current.clear();
      return;
    }
    const caller = document.activeElement;
    const dialog = dialogRef.current;
    remember(dialog, baseline.current);
    return () => {
      if (dialog?.open) dialog.close();
      if (caller instanceof HTMLElement && caller.isConnected) caller.focus({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const url = location.href;
    const state = history.state;
    const navigation = "navigation" in window ? (window.navigation as EventTarget) : null;
    const back = (event: Event) => {
      if (!dialogRef.current?.open || location.href === url || isClosingJournal() || canDismiss()) return;
      event.stopImmediatePropagation();
      history.pushState(state, "", url);
    };
    navigation?.addEventListener("currententrychange", back, true);
    window.addEventListener("hashchange", back, true);
    window.addEventListener("popstate", back, true);
    return () => {
      navigation?.removeEventListener("currententrychange", back, true);
      window.removeEventListener("hashchange", back, true);
      window.removeEventListener("popstate", back, true);
    };
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    const dialog = dialogRef.current;
    if (!open || !viewport || !dialog) return;

    const resize = () => {
      if (viewport.scale !== 1) return;
      const bottom = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      dialog.style.setProperty("--sheet-height", viewport.height + "px");
      dialog.style.setProperty("--sheet-bottom", bottom + "px");
    };
    resize();
    viewport.addEventListener("resize", resize);
    viewport.addEventListener("scroll", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      viewport.removeEventListener("scroll", resize);
    };
  }, [open]);

  const handleClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) {
      dismiss();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className={sheetClasses.dialog}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      onFocusCapture={capture}
      onPointerDownCapture={capture}
      onKeyDownCapture={capture}
      onClick={handleClick}
    >
      {open ? (
        <div className={sheetClasses.panel}>
          <div className={sheetClasses.header}>
            <h2 id={titleId} className={sheetClasses.title}>
              {title}
            </h2>
            <button type="button" className={sheetClasses.close} onClick={dismiss}>
              Close
            </button>
          </div>
          {children}
        </div>
      ) : null}
    </dialog>
  );
}
