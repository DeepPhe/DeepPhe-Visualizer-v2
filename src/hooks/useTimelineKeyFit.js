import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export const KEY_SIZE = Object.freeze({ FULL: "full", SHORT: "short", COMPACT: "compact" });

// Best first. The key gets shorter before it leaves the title's line; on a line of its own it has
// more room, so it gets its words back.
const FITS = [
  { below: false, size: KEY_SIZE.FULL },
  { below: false, size: KEY_SIZE.SHORT },
  { below: false, size: KEY_SIZE.COMPACT },
  { below: true, size: KEY_SIZE.FULL },
  { below: true, size: KEY_SIZE.SHORT },
  { below: true, size: KEY_SIZE.COMPACT },
];

// Space between the title, the key and the controls. The header must use the same.
export const KEY_GAP = 8;

const widthOf = (node) => (node ? node.getBoundingClientRect().width : 0);

/**
 * Picks the longest form of a timeline's key that fits on the header's one line, beside the title
 * and the controls; if none does, the longest that fits on a line below them.
 *
 * Give `headerRef` to the CardHeader and `keyRef` to the key. While the key is beside the title it
 * must be laid out at its natural width (`max-content`), because each form is measured by showing
 * it once, before the browser paints. `signature` names whatever the key's text depends on.
 */
export default function useTimelineKeyFit(signature) {
  const headerRef = useRef(null);
  const keyRef = useRef(null);
  const cacheRef = useRef({ basis: "", widths: {} });
  const [fit, setFit] = useState(FITS[0]);

  const measure = useCallback(() => {
    const header = headerRef.current;
    if (!header?.clientWidth || !keyRef.current) {
      return;
    }
    const titleWidth = widthOf(header.querySelector(".MuiCardHeader-title"));
    const controlsWidth = widthOf(header.querySelector(".MuiCardHeader-action"));
    // The title's width stands for the font and the text size.
    const basis = `${signature}|${titleWidth}`;
    if (cacheRef.current.basis !== basis) {
      cacheRef.current = { basis, widths: {} };
    }
    const { widths } = cacheRef.current;
    if (!fit.below) {
      widths[fit.size] = widthOf(keyRef.current);
    }

    const style = window.getComputedStyle(header);
    const headerRoom =
      header.clientWidth -
      (Number.parseFloat(style.paddingLeft) || 0) -
      (Number.parseFloat(style.paddingRight) || 0);
    const besideRoom = headerRoom - titleWidth - controlsWidth - 2 * KEY_GAP;
    const next =
      FITS.find(
        ({ below, size }) =>
          widths[size] === undefined || widths[size] <= (below ? headerRoom : besideRoom)
      ) || FITS[FITS.length - 1];
    setFit(next);
  }, [fit, signature]);

  // After every render: the header's text can change without its width changing.
  useLayoutEffect(measure);

  const measureRef = useRef(measure);
  measureRef.current = measure;
  useEffect(() => {
    const header = headerRef.current;
    if (!header || typeof ResizeObserver === "undefined") {
      return undefined;
    }
    const observer = new ResizeObserver(() => measureRef.current());
    observer.observe(header);
    // Its width changes when a web font arrives or the text size changes.
    const title = header.querySelector(".MuiCardHeader-title");
    if (title) {
      observer.observe(title);
    }
    return () => observer.disconnect();
  }, []);

  return { headerRef, keyRef, size: fit.size, isBelow: fit.below };
}
