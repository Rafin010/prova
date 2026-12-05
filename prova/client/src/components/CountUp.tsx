import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "../lib/utils";

/**
 * Section 6.3: counts up from 0 to the real value over about 800ms when it
 * first becomes visible. Only ever fed real API values.
 */
export function CountUp({ value, suffix = "" }: { value: number | null; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [display, setDisplay] = useState(0);
  const started = useRef(false);

  useEffect(() => {
    if (value == null || started.current) return;
    started.current = true;
    if (prefersReducedMotion()) {
      setDisplay(value);
      return;
    }
    const durationMs = 800;
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / durationMs);
      setDisplay(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return (
    <span ref={ref}>
      {value == null ? "-" : display}
      {suffix}
    </span>
  );
}
