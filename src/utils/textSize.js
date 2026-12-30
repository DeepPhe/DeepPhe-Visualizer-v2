// The Text size setting (Accessibility menu), in the one place that applies it. It sets the font
// size of the root element, and every size in the app is in rem, so all text follows, including
// menus, dialogs and tooltips. SVG text is sized in px, so charts read the scale from useTextScale.
import { useSyncExternalStore } from "react";

const FONT_SCALE_STORAGE_KEY = "filterPageFontScale";
export const FONT_SCALE_OPTIONS = [0.75, 0.9, 1, 1.1, 1.25, 1.5];

const listeners = new Set();
// Only used when the browser does not let the page store anything.
let unsavedScale = null;

/** The current scale: 1 is 100%. */
export function getTextScale() {
  try {
    const stored = Number.parseFloat(localStorage.getItem(FONT_SCALE_STORAGE_KEY) || "");
    const match = FONT_SCALE_OPTIONS.find((option) => Math.abs(option - stored) < 0.001);
    return match ?? unsavedScale ?? 1;
  } catch {
    return unsavedScale ?? 1;
  }
}

/** Puts the setting on the page. A percentage, so it multiplies the reader's own browser setting. */
export function applyTextScale() {
  const scale = getTextScale();
  document.documentElement.style.fontSize = scale === 1 ? "" : `${Math.round(scale * 100)}%`;
}

function publish() {
  applyTextScale();
  listeners.forEach((listener) => listener());
}

function setTextScale(scale) {
  try {
    localStorage.setItem(FONT_SCALE_STORAGE_KEY, String(scale));
    unsavedScale = null;
  } catch {
    unsavedScale = scale;
  }
  publish();
}

/** One step smaller (-1) or larger (1), as far as the options go. */
export function stepTextScale(direction) {
  const next = FONT_SCALE_OPTIONS[FONT_SCALE_OPTIONS.indexOf(getTextScale()) + direction];
  if (next) {
    setTextScale(next);
  }
}

// The setting was changed in another tab.
function handleStorage(event) {
  if (event.key === FONT_SCALE_STORAGE_KEY || event.key === null) {
    publish();
  }
}

function subscribe(listener) {
  if (listeners.size === 0) {
    window.addEventListener("storage", handleStorage);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

/** The current scale; the component renders again when it changes. */
export function useTextScale() {
  return useSyncExternalStore(subscribe, getTextScale, () => 1);
}
