export interface IExerciseFiltersProps {
  query: string;
  group: string;
  onFilter: (query: string, group: string) => void;
}
