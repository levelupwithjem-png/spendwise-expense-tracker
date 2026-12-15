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
