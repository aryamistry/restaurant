import type { ReactNode } from "react";

/** Yellow marker stroke behind a word. */
export function Marker({ children, delay = 0.3 }: { children: ReactNode; delay?: number }) {
  return (
    <span className="tb-marker" style={{ "--d": `${delay}s` } as React.CSSProperties}>
      <svg viewBox="0 0 200 50" preserveAspectRatio="none" aria-hidden>
        <path
          d="M3 9C40 4 92 5 128 2c25-1 48-1 68 1 2 13 0 27 2 40-30 1-62 0-94 3-34 2-68 1-100 3C6 36 1 22 3 9z"
          fill="var(--yellow)"
        />
      </svg>
      {children}
    </span>
  );
}

export function Star({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      <path
        d="M12 1.500c1.100 6.400 4 9.400 10.500 10.500C16 13.100 13.100 16 12 22.500 10.900 16 8 13.100 1.500 12 8 10.900 10.900 7.900 12 1.500z"
        fill="currentColor"
        stroke="var(--ink)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MotionLines({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden className={className} fill="none" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round">
      <path d="M6 26 3 12M18 20l1-16M30 25l7-12" />
    </svg>
  );
}

export function CurlyArrow({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 44" aria-hidden className={className} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 8c16-8 32 0 27 12-4 9-15 4-10-4 7-10 28-6 36 18" />
      <path d="m47 29 10 6 4-11" />
    </svg>
  );
}
