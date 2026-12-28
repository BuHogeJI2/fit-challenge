export interface IActivityLogProps {
  close: () => void;
  seconds?: number;
  afterSave?: () => void;
}
