import { PROVIDERS } from "@/lib/cloud/providers";
import type { DestinationConfig, ProviderId } from "@/lib/cloud/types";
import { DownloadIcon, MailIcon } from "../Icons";

/** Neutral monogram tiles stand in for third-party logos. */
export function ProviderLogo({ id, size = 36 }: { id: ProviderId; size?: number }) {
  const p = PROVIDERS[id];
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-xl font-bold text-white shadow-sm"
      style={{ width: size, height: size, fontSize: size * 0.34, background: `linear-gradient(135deg, ${p.color}, ${p.color}cc)` }}
    >
      {p.mark}
    </span>
  );
}

export function DestinationLogo({ destination, size = 32 }: { destination: DestinationConfig; size?: number }) {
  if (destination.type === "drive") return <ProviderLogo id={destination.provider} size={size} />;
  if (destination.type === "sheets") return <ProviderLogo id="google-sheets" size={size} />;
  if (destination.type === "slack") return <ProviderLogo id="slack" size={size} />;
  const Icon = destination.type === "email" ? MailIcon : DownloadIcon;
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"
      style={{ width: size, height: size }}
    >
      <Icon width={size * 0.5} height={size * 0.5} />
    </span>
  );
}
