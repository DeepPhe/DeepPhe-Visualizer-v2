import { useEffect, useRef } from "react";
import { createMeasurementConvergenceGuard } from "../utils/measurementConvergence";

// Stable convergence guard for a layout effect that re-triggers itself. The
// burst counter resets one animation frame after the first changing pass, so
// a layout that settles normally never notices the guard.
export function useMeasurementConvergenceGuard(label = "measurement") {
  const guardRef = useRef(null);
  const frameRef = useRef(null);
  const timeoutRef = useRef(null);

  if (!guardRef.current) {
    const resetBurst = () => {
      frameRef.current = null;
      timeoutRef.current = null;
      guardRef.current.reset();
    };
    guardRef.current = createMeasurementConvergenceGuard({
      onBurstStart: () => {
        if (typeof requestAnimationFrame === "function") {
          frameRef.current = requestAnimationFrame(resetBurst);
        } else {
          timeoutRef.current = setTimeout(resetBurst, 0);
        }
      },
      onCapped: ({ keys, lastValues }) => {
        if (process.env.NODE_ENV !== "production") {
          // eslint-disable-next-line no-console
          console.warn(
            `[${label}] layout measurement did not settle; skipping further updates this frame.`,
            { keys, lastValues }
          );
        }
      },
    });
  }

  useEffect(
    () => () => {
      if (frameRef.current !== null && typeof cancelAnimationFrame === "function") {
        cancelAnimationFrame(frameRef.current);
      }
      if (timeoutRef.current !== null) {
        clearTimeout(timeoutRef.current);
      }
    },
    []
  );

  return guardRef.current;
}
