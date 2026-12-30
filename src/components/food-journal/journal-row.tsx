import { Icon } from "../ui/icon";
import { useState, useRef } from "react";
import { servingText } from "../../lib/nutrition/serving";
import { displayAmount, sumPortions } from "../../lib/nutrition/nutrients";
import { Button } from "../ui";
import { foodJournalClasses as c } from "./food-journal.styles";
import type { IJournalRowProps } from "./food-journal.types";

export function JournalRow({ row, edit, repeat, group, remove }: IJournalRowProps) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const [show, setShow] = useState(false);
  const values = sumPortions([row]);

  return (
    <>
      <div className={c.meal}>
        <button
          className={c.portion}
          aria-expanded={show}
          onClick={() => (show ? setShow(false) : edit())}
          onTouchStart={(e) => {
            const t = e.touches[0];
            start.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchEnd={(e) => {
            const t = e.changedTouches[0];
            const from = start.current;
            start.current = null;
            if (from && Math.abs(t.clientY - from.y) < 30 && Math.abs(t.clientX - from.x) > 50)
              setShow(t.clientX < from.x);
          }}
        >
          <span>
            <strong>{row.name}</strong>
            <span className={c.detail}>
              {servingText(row)} · {displayAmount(values.protein)} g protein
            </span>
          </span>
          <span>
            {displayAmount(values.kcal)} kcal <Icon name="Right" />
          </span>
        </button>
      </div>
      {show && (
        <div className={c.choices}>
          <Button variant="quiet" onClick={repeat}>
            Repeat
          </Button>
          <Button variant="quiet" onClick={remove}>
            Delete
          </Button>
        </div>
      )}
      {group && (
        <Button variant="quiet" size="sm" onClick={group}>
          Repeat meal
        </Button>
      )}
    </>
  );
}
