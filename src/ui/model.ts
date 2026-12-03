import type {
  MigrationPreview,
  MigrationRecord,
  MigrationSummary,
  StoreSnapshot,
} from "../domain/types";

export type WizardView =
  | "overview"
  | "migrating"
  | "success"
  | "empty"
  | "latest";

export interface WizardModel {
  view: WizardView;
  snapshot: StoreSnapshot;
  preview: MigrationPreview | null;
  migration: MigrationRecord | null;
  progress: number;
  interrupted: boolean;
  toast: string | null;
  error: string | null;
}

export function modelSummary(model: WizardModel): MigrationSummary | null {
  if (model.view === "success" || model.view === "latest") {
    return model.migration?.summary ?? null;
  }
  return model.preview?.summary ?? null;
}
