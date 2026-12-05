/**
 * Crisp 1.5px stroke marks used on the landing page. Hand drawn on a 24px
 * grid so they stay sharp at 15 to 18px, and inherit currentColor.
 */

type IconProps = { size?: number; className?: string; strokeWidth?: number };

const base = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  className,
  "aria-hidden": true,
});

export function TerminalIcon({ size = 16, className, strokeWidth = 1.5 }: IconProps) {
  return (
    <svg {...base(size, className)} strokeWidth={strokeWidth}>
      <rect x="2.75" y="4.25" width="18.5" height="15.5" rx="3" />
      <path d="M7 10.25 9.4 12.5 7 14.75" />
      <path d="M12.6 14.9h4.1" />
    </svg>
  );
}

export function ShieldIcon({ size = 16, className, strokeWidth = 1.5 }: IconProps) {
  return (
    <svg {...base(size, className)} strokeWidth={strokeWidth}>
      <path d="M12 3.2 19 6v5.4c0 4.35-2.9 8.05-7 9.4-4.1-1.35-7-5.05-7-9.4V6l7-2.8Z" />
      <path d="M9.1 12.1 11.2 14.2 15 10.4" />
    </svg>
  );
}

export function BotIcon({ size = 16, className, strokeWidth = 1.5 }: IconProps) {
  return (
    <svg {...base(size, className)} strokeWidth={strokeWidth}>
      <rect x="4.2" y="8" width="15.6" height="11.2" rx="3" />
      <path d="M12 4.2v3.8" />
      <path d="M2.4 12.2v3.4M21.6 12.2v3.4" />
      <path d="M9.4 13.4h.01M14.6 13.4h.01" strokeWidth={2.2} />
      <path d="M9.6 16.6h4.8" />
    </svg>
  );
}

export function CopyCheckIcon({ size = 16, className, strokeWidth = 1.5 }: IconProps) {
  return (
    <svg {...base(size, className)} strokeWidth={strokeWidth}>
      <rect x="9" y="9" width="11.2" height="11.2" rx="2.6" />
      <path d="M15.2 5.6A2.6 2.6 0 0 0 12.6 3H6.4A3.4 3.4 0 0 0 3 6.4v6.2a2.6 2.6 0 0 0 2.6 2.6" />
      <path d="M11.8 14.6 13.7 16.5 17 13.2" />
    </svg>
  );
}
