import type { Metadata } from "next";
import { ExportHub } from "@/components/cloud/ExportHub";

export const metadata: Metadata = { title: "Share & sync" };

export default function ExportsPage() {
  return <ExportHub />;
}
