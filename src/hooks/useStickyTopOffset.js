import { useLayoutEffect } from "react";
import { BOTTOM_DOCK_VAR } from "./useBottomDockOffset";

/**
 * CSS variable holding how far a toolbar stuck to the top of the window reaches down, in px.
 * 0 while the toolbar scrolls with the page, as it does on small or zoomed windows.
 */
export const STICKY_TOP_VAR = "--dphe-sticky-top";

// Room for the round Feedback button, which floats above the bottom right corner.
const FLOATING_BUTTON_SPACE_PX = 80;

/**
 * Global styles that make the browser scroll a focused control clear of the toolbar at the top
 * and the drawer at the bottom, instead of leaving it hidden behind them (WCAG 2.4.11).
 */
export const DOCK_SCROLL_PADDING_STYLES = {
  html: {
    scrollPaddingTop: `calc(var(${STICKY_TOP_VAR}, 0px) + 8px)`,
    scrollPaddingBottom: `calc(var(${BOTTOM_DOCK_VAR}, 0px) + ${FLOATING_BUTTON_SPACE_PX}px)`,
  },
};

/** Publishes in STICKY_TOP_VAR how much of the window's top `ref` covers when it is stuck there. */
export default function useStickyTopOffset(ref) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const element = ref.current;
    if (!element) {
      return undefined;
    }

    const update = () => {
      const styles = window.getComputedStyle(element);
      const reach =
        styles.position === "sticky"
          ? Math.round((Number.parseFloat(styles.top) || 0) + element.getBoundingClientRect().height)
          : 0;
      root.style.setProperty(STICKY_TOP_VAR, `${reach}px`);
    };
    update();

    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(update) : null;
    observer?.observe(element);
    window.addEventListener("resize", update);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", update);
      root.style.removeProperty(STICKY_TOP_VAR);
    };
  }, [ref]);
}
