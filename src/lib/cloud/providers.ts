import type { DestinationConfig, ProviderId } from "./types";

export interface ProviderMeta {
  id: ProviderId;
  name: string;
  tagline: string;
  /** Short monogram used as a neutral logo stand-in. */
  mark: string;
  color: string;
  scopes: string[];
  kind: "sheets" | "drive" | "chat";
}

export const PROVIDERS: Record<ProviderId, ProviderMeta> = {
  "google-sheets": {
    id: "google-sheets",
    name: "Google Sheets",
    tagline: "Push expenses into a live spreadsheet",
    mark: "GS",
    color: "#0f9d58",
    scopes: ["Create spreadsheets", "Edit spreadsheets created by Spendwise"],
    kind: "sheets",
  },
  "google-drive": {
    id: "google-drive",
    name: "Google Drive",
    tagline: "Store reports and backups in a Drive folder",
    mark: "GD",
    color: "#f2a600",
    scopes: ["Create files in a Spendwise folder", "See files Spendwise created"],
    kind: "drive",
  },
  dropbox: {
    id: "dropbox",
    name: "Dropbox",
    tagline: "Sync exports to your Dropbox app folder",
    mark: "DB",
    color: "#2563eb",
    scopes: ["Write to /Apps/Spendwise", "Read files in /Apps/Spendwise"],
    kind: "drive",
  },
  onedrive: {
    id: "onedrive",
    name: "OneDrive",
    tagline: "Keep backups next to your Office files",
    mark: "OD",
    color: "#0ea5e9",
    scopes: ["Write to an app folder", "Read your basic profile"],
    kind: "drive",
  },
  slack: {
    id: "slack",
    name: "Slack",
    tagline: "Post spending digests to a channel",
    mark: "SL",
    color: "#7c3aed",
    scopes: ["Post messages to channels you choose", "Upload files"],
    kind: "chat",
  },
};

export const PROVIDER_ORDER: ProviderId[] = ["google-sheets", "google-drive", "dropbox", "onedrive", "slack"];

export function destinationProvider(d: DestinationConfig): ProviderId | null {
  if (d.type === "drive") return d.provider;
  if (d.type === "sheets") return "google-sheets";
  if (d.type === "slack") return "slack";
  return null;
}

export function describeDestination(d: DestinationConfig): string {
  switch (d.type) {
    case "download":
      return "Download";
    case "email":
      return d.to.length === 1 ? `Email to ${d.to[0]}` : `Email to ${d.to.length} people`;
    case "drive":
      return `${PROVIDERS[d.provider].name} · ${d.folder}`;
    case "sheets":
      return d.mode === "new" ? `Google Sheets · new sheet` : `Google Sheets · append to “${d.sheetName}”`;
    case "slack":
      return `Slack · ${d.channel}`;
  }
}

export function destinationShortName(d: DestinationConfig): string {
  switch (d.type) {
    case "download":
      return "Download";
    case "email":
      return "Email";
    case "drive":
      return PROVIDERS[d.provider].name;
    case "sheets":
      return "Google Sheets";
    case "slack":
      return "Slack";
  }
}
