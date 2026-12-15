import type { Category } from "../types";

export type TemplateId = "raw-csv" | "tax-report" | "monthly-summary" | "category-analysis" | "full-backup";

export type ProviderId = "google-sheets" | "google-drive" | "dropbox" | "onedrive" | "slack";
export type DriveProviderId = "google-drive" | "dropbox" | "onedrive";

export type ScopeKind =
  | "all"
  | "this-month"
  | "last-month"
  | "last-90"
  | "ytd"
  | "custom"
  | "since-last-run"
  | "previous-period";

export interface ScopeSpec {
  kind: ScopeKind;
  from?: string;
  to?: string;
  categories: Category[];
  search?: string;
  label?: string;
}

export type DestinationConfig =
  | { type: "download" }
  | { type: "email"; to: string[]; subject: string; message: string }
  | { type: "drive"; provider: DriveProviderId; folder: string }
  | { type: "sheets"; mode: "new" | "append"; sheetName: string }
  | { type: "slack"; channel: string };

export interface ExportSpec {
  templateId: TemplateId;
  scope: ScopeSpec;
  destination: DestinationConfig;
}

export type JobStatus = "queued" | "waiting" | "preparing" | "uploading" | "done" | "failed";
export type JobTrigger = "manual" | "scheduled" | "retry";

export interface ExportJob {
  id: string;
  spec: ExportSpec;
  trigger: JobTrigger;
  scheduleId?: string;
  scheduleName?: string;
  status: JobStatus;
  progress: number;
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
  scopeLabel?: string;
  rows?: number;
  bytes?: number;
  filename?: string;
  mime?: string;
  /** File content, kept for recent jobs so the exact snapshot can be downloaded again. */
  content?: string;
  error?: string;
  total?: number;
  insights?: string[];
  /** Hidden from the attention badge once the user has seen it. */
  dismissed?: boolean;
  /** Context for relative scopes ("since last run", "previous period"). */
  scopeCtx?: { lastRunAt?: string; frequency?: Frequency };
}

export interface ProviderState {
  connected: boolean;
  account?: string;
  connectedAt?: string;
  lastSyncAt?: string;
}

export type Frequency = "daily" | "weekly" | "monthly";

export interface Schedule {
  id: string;
  name: string;
  spec: ExportSpec;
  frequency: Frequency;
  weekday: number; // 0 = Sunday
  dayOfMonth: number; // 1-28
  time: string; // HH:MM
  enabled: boolean;
  createdAt: string;
  lastRunAt?: string;
  nextRunAt: string;
}

export interface SharedLinkRecord {
  id: string;
  title: string;
  url: string;
  createdAt: string;
  expiresAt: string | null;
  protected: boolean;
  mode: "summary" | "full";
  rows: number;
}
