import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

function base(props: IconProps, path: React.ReactNode) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      width={18}
      height={18}
      {...props}
    >
      {path}
    </svg>
  );
}

export const PlusIcon = (p: IconProps) => base(p, <path d="M12 5v14M5 12h14" />);
export const SearchIcon = (p: IconProps) => base(p, <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>);
export const EditIcon = (p: IconProps) => base(p, <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></>);
export const TrashIcon = (p: IconProps) => base(p, <><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" /><path d="M10 11v6M14 11v6" /></>);
export const DownloadIcon = (p: IconProps) => base(p, <><path d="M12 3v12M7 10l5 5 5-5" /><path d="M5 21h14" /></>);
export const XIcon = (p: IconProps) => base(p, <path d="M18 6 6 18M6 6l12 12" />);
export const ChartIcon = (p: IconProps) => base(p, <><path d="M3 3v18h18" /><path d="M7 15l4-4 3 3 5-6" /></>);
export const ListIcon = (p: IconProps) => base(p, <><path d="M8 6h13M8 12h13M8 18h13" /><path d="M3 6h.01M3 12h.01M3 18h.01" /></>);
export const WalletIcon = (p: IconProps) => base(p, <><rect x="2" y="6" width="20" height="14" rx="2" /><path d="M2 10h20M16 15h2" /><path d="M6 6V4h12v2" /></>);
export const CalendarIcon = (p: IconProps) => base(p, <><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>);
export const TrendIcon = (p: IconProps) => base(p, <><path d="M3 17l6-6 4 4 8-8" /><path d="M14 7h7v7" /></>);
export const TagIcon = (p: IconProps) => base(p, <><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z" /><circle cx="7.5" cy="7.5" r="1.5" /></>);
export const FilterIcon = (p: IconProps) => base(p, <path d="M3 5h18l-7 8v6l-4 2v-8Z" />);
export const ArrowUpIcon = (p: IconProps) => base(p, <path d="M12 19V5M5 12l7-7 7 7" />);
export const ArrowDownIcon = (p: IconProps) => base(p, <path d="M12 5v14M19 12l-7 7-7-7" />);
export const SparkIcon = (p: IconProps) => base(p, <path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8" />);
export const CloudIcon = (p: IconProps) => base(p, <path d="M7 18a5 5 0 0 1-.6-9.96A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9Z" />);
export const CloudCheckIcon = (p: IconProps) => base(p, <><path d="M7 18a5 5 0 0 1-.6-9.96A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9Z" /><path d="m9.5 13 2 2 3.5-3.5" /></>);
export const CloudOffIcon = (p: IconProps) => base(p, <><path d="M7 18a5 5 0 0 1-.6-9.96M10 4.3A6 6 0 0 1 18 9a4.5 4.5 0 0 1 2.3 8.3" /><path d="m3 3 18 18" /></>);
export const RefreshIcon = (p: IconProps) => base(p, <><path d="M20 11a8 8 0 0 0-14.9-3M4 4v4h4" /><path d="M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4" /></>);
export const LinkIcon = (p: IconProps) => base(p, <><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>);
export const MailIcon = (p: IconProps) => base(p, <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>);
export const ClockIcon = (p: IconProps) => base(p, <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>);
export const HistoryIcon = (p: IconProps) => base(p, <><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5M12 7v5l3 2" /></>);
export const PlugIcon = (p: IconProps) => base(p, <><path d="M9 2v6M15 2v6M6 8h12v3a6 6 0 0 1-12 0Z" /><path d="M12 17v5" /></>);
export const CheckIcon = (p: IconProps) => base(p, <path d="m5 12 5 5 9-10" />);
export const LockIcon = (p: IconProps) => base(p, <><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>);
export const CopyIcon = (p: IconProps) => base(p, <><rect x="8" y="8" width="13" height="13" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></>);
export const UploadIcon = (p: IconProps) => base(p, <><path d="M12 21V9M7 14l5-5 5 5" /><path d="M5 3h14" /></>);
export const SendIcon = (p: IconProps) => base(p, <path d="M22 2 11 13M22 2l-7 20-4-9-9-4Z" />);
export const ChevronDownIcon = (p: IconProps) => base(p, <path d="m6 9 6 6 6-6" />);
export const EyeIcon = (p: IconProps) => base(p, <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>);
export const ShareIcon = (p: IconProps) => base(p, <><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></>);
