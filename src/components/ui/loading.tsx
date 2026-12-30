import { loadingClasses as c } from "./loading.styles";

export function Loading({ label, compact = false }: { label: string; compact?: boolean }) {
  return (
    <div role="status" className={c.container}>
      <span className={c.label}>Loading {label}…</span>
      <div aria-hidden className={c.bar} />
      <div aria-hidden className={compact ? c.compact : c.panel} />
    </div>
  );
}
