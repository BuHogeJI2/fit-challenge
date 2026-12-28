import { Field } from "../ui";
import { exerciseFiltersClasses as c } from "./exercise-filters.styles";
import type { IExerciseFiltersProps } from "./exercise-filters.types";

export function ExerciseFilters({ query, group, onFilter }: IExerciseFiltersProps) {
  return (
    <div className={c.bar}>
      <Field
        type="search"
        label="Search exercises"
        value={query}
        onChange={(event) => onFilter(event.target.value, group)}
      />
      <label className={c.group}>
        Group
        <select className={c.select} value={group} onChange={(event) => onFilter(query, event.target.value)}>
          <option value="">All</option>
          {["Chest", "Back", "Legs", "Shoulders", "Arms", "Core", "Activity/Cardio", "Unclassified"].map(
            (name) => (
              <option key={name}>{name}</option>
            ),
          )}
        </select>
      </label>
    </div>
  );
}
