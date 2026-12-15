"use client";

import { ConnectDialog } from "./ConnectDialog";
import { ExportComposer } from "./ExportComposer";
import { JobsTray } from "./JobsTray";
import { ResultViewer } from "./ResultViewer";
import { ShareDialog } from "./ShareDialog";

export function CloudLayer() {
  return (
    <>
      <ExportComposer />
      <ShareDialog />
      <ResultViewer />
      {/* Rendered last so it stacks above the composer when connecting mid-flow. */}
      <ConnectDialog />
      <JobsTray />
    </>
  );
}
