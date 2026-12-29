export interface IActivityLogProps {
  close: () => void;
  operationId?: string;
  seconds?: number;
  afterSave?: () => void;
}
