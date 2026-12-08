import { useEffect, useRef } from "react";
import { clientXToSvgX } from "./useTimelineViewport";
import {
  normalizeViewport,
  viewportFromWheel,
  zoomViewport,
} from "../utils/patientView/timelineViewport";

/**
 * Mouse-wheel and trackpad zoom/pan on a timeline plot (see viewportFromWheel).
 *
 * The listeners are attached natively because React's wheel handler is
 * passive and cannot stop the page from zooming or scrolling. Safari reports a
 * trackpad pinch as gesture events instead of a Ctrl+wheel, so those are
 * handled too.
 *
 * Wheel events arrive faster than React renders, so each one builds on the
 * last viewport this hook produced, re-synced whenever `viewport` changes from
 * elsewhere (buttons, keys, the overview strip, the linked timeline).
 *
 * `getPlotGeometry(clientX)` returns `{ anchorFraction, plotWidthPx }` for the
 * pointer's position: where it sits across the plot (0..1) and the plot's
 * on-screen width in CSS pixels.
 */
export default function useTimelinePlotWheel({ targetRef, viewport, setViewport, getPlotGeometry }) {
  const latestRef = useRef(normalizeViewport(viewport));
  const setViewportRef = useRef(setViewport);
  setViewportRef.current = setViewport;
  const getGeometryRef = useRef(getPlotGeometry);
  getGeometryRef.current = getPlotGeometry;
  const attachedRef = useRef({ element: null, detach: null });

  useEffect(() => {
    latestRef.current = normalizeViewport(viewport);
  }, [viewport]);

  // Runs after every render: the plot SVG mounts and unmounts with the panel,
  // the data and the collapse state, so re-attach whenever it changes.
  useEffect(() => {
    const element = targetRef.current || null;
    if (attachedRef.current.element === element) {
      return;
    }
    attachedRef.current.detach?.();
    attachedRef.current = { element, detach: null };
    if (!element) {
      return;
    }

    const geometryAt = (clientX) => getGeometryRef.current?.(clientX) || {};
    const apply = (next) => {
      latestRef.current = normalizeViewport(next);
      setViewportRef.current?.(latestRef.current);
    };

    const handleWheel = (event) => {
      const next = viewportFromWheel(latestRef.current, event, geometryAt(event.clientX));
      if (next) {
        apply(next);
      }
      // Zoom gestures never reach the page (they would zoom the whole page);
      // a sideways swipe only when it panned the chart.
      if (next || event.ctrlKey || event.metaKey) {
        event.preventDefault();
      }
    };

    let lastGestureScale = 1;
    const handleGestureStart = (event) => {
      event.preventDefault();
      lastGestureScale = 1;
    };
    const handleGestureChange = (event) => {
      event.preventDefault();
      const scale = Number(event.scale) || 1;
      const factor = scale / lastGestureScale;
      lastGestureScale = scale;
      const { anchorFraction = 0.5 } = geometryAt(event.clientX);
      apply(zoomViewport(latestRef.current, factor, anchorFraction));
    };

    element.addEventListener("wheel", handleWheel, { passive: false });
    element.addEventListener("gesturestart", handleGestureStart, { passive: false });
    element.addEventListener("gesturechange", handleGestureChange, { passive: false });
    attachedRef.current.detach = () => {
      element.removeEventListener("wheel", handleWheel);
      element.removeEventListener("gesturestart", handleGestureStart);
      element.removeEventListener("gesturechange", handleGestureChange);
    };
  });

  useEffect(
    () => () => {
      attachedRef.current.detach?.();
      attachedRef.current = { element: null, detach: null };
    },
    []
  );
}

/**
 * `{ anchorFraction, plotWidthPx }` for a pointer over an SVG whose plot area
 * starts `plotLeft` viewBox units in and is `plotWidth` units wide.
 */
export function plotGeometryFromSvg(svg, clientX, { plotLeft = 0, plotWidth = 0 } = {}) {
  if (!svg || !(plotWidth > 0)) {
    return { anchorFraction: 0.5, plotWidthPx: 0 };
  }
  const svgX = clientXToSvgX(svg, clientX);
  const anchorFraction =
    svgX == null ? 0.5 : Math.min(1, Math.max(0, (svgX - plotLeft) / plotWidth));
  const rect = typeof svg.getBoundingClientRect === "function" ? svg.getBoundingClientRect() : null;
  const viewBoxWidth = svg.viewBox?.baseVal?.width || Number(svg.getAttribute?.("width")) || 0;
  const plotWidthPx =
    rect && rect.width > 0 && viewBoxWidth > 0 ? (rect.width * plotWidth) / viewBoxWidth : plotWidth;
  return { anchorFraction, plotWidthPx };
}
