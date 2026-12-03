export type PageKind = "invoice" | "inventory" | "report";
export type Density = "compact" | "comfortable" | "spacious";
export type PageSize = "A4" | "Letter";

export interface PrintSettings {
  pageSize: PageSize;
  density: Density;
  repeatHeaders: boolean;
  expandLinks: boolean;
  showClipped: boolean;
  avoidOrphans: boolean;
}

export interface DocumentRow {
  id: string;
  title: string;
  secondary: string;
  tertiary: string;
  value: string;
  tone?: "neutral" | "success" | "warning";
  clipped?: boolean;
}

export interface PageProfile {
  kind: PageKind;
  label: string;
  shortLabel: string;
  documentTitle: string;
  documentNumber: string;
  description: string;
  accent: string;
  actions: string[];
  hiddenControls: Array<{ label: string; detail: string }>;
  columns: [string, string, string, string];
}

export interface PagePlan {
  index: number;
  rows: DocumentRow[];
  continuation: boolean;
  totalPages: number;
}
