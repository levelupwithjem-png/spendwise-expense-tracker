import type { Metadata } from "next";
import { SharedReport } from "@/components/cloud/SharedReport";

export const metadata: Metadata = { title: "Shared report", robots: { index: false, follow: false } };

export default function ViewPage() {
  return <SharedReport />;
}
