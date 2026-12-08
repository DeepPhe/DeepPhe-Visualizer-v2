import { useLayoutEffect } from "react";

/**
 * CSS variable holding how far a panel docked at the bottom of the window (the
 * patient drawer) reaches up from the bottom edge, in px. Floating buttons in
 * the bottom corner (Feedback, Report a bug) add it to their own offset so the
 * panel never covers them. Unset when nothing is docked.
 */
export const BOTTOM_DOCK_VAR = "--dphe-bottom-dock";

/**
 * Publishes `ref`'s reach from the bottom of the window in BOTTOM_DOCK_VAR while
 * `enabled`, following its size and the window's, and clears it afterwards.
 */
export default function useBottomDockOffset(ref, enabled) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const element = ref.current;
    if (!enabled || !element) {
      root.style.removeProperty(BOTTOM_DOCK_VAR);
      return undefined;
    }

    const update = () => {
      const reach = Math.max(0, Math.round(window.innerHeight - element.getBoundingClientRect().top));
      root.style.setProperty(BOTTOM_DOCK_VAR, `${reach}px`);
    };
    update();

    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(update) : null;
    observer?.observe(element);
    window.addEventListener("resize", update);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", update);
      root.style.removeProperty(BOTTOM_DOCK_VAR);
    };
  }, [ref, enabled]);
}
