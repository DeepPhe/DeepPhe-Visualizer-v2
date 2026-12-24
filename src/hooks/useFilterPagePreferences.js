import { useCallback, useState } from "react";
import { THEME_OPTIONS, THEME_STORAGE_KEY } from "../themes";

const FONT_SCALE_STORAGE_KEY = "filterPageFontScale";
const HIGH_CONTRAST_STORAGE_KEY = "filterPageHighContrast";
const REDUCED_MOTION_STORAGE_KEY = "filterPageReducedMotion";
const COMPACT_MODE_STORAGE_KEY = "filterPageCompactMode";
const STACK_GAP_STORAGE_KEY = "filterPageStackGapPx";
const SLACK_MODE_STORAGE_KEY = "filterPageSlackMode";
const SHOW_BAR_BEHIND_DOTS_STORAGE_KEY = "filterPageShowBarBehindDots";
const BAR_LENGTH_MODE_STORAGE_KEY = "filterPageBarLengthMode";
const CANCER_SOURCE_STORAGE_KEY = "filterPageCancerSource";
const DEFAULT_SORT_MODE_STORAGE_KEY = "filterPageDefaultSortMode";
const EXAMPLE_CARD_STORAGE_KEY = "filterPageExampleCardOpen";
const DRAWER_EXPANDED_STORAGE_KEY = "filterPageDrawerExpanded";

// Scaled: the largest value in a card fills the track. Absolute: a bar is the
// value's share of all patients in the dataset. In both, with a selection, the solid bar is the
// selected patients with the value, in front of an outlined bar for the value's total.
export const BAR_LENGTH_MODE = {
  SCALED: "scaled",
  ABSOLUTE: "absolute",
};

// Which diagnoses the Cancer card lists: OMOP's, the ones DeepPhe found in the notes, or both.
export const CANCER_SOURCE = Object.freeze({ OMOP: "omop", NLP: "nlp", BOTH: "both" });

// How a filter card sorts its values: "alpha" by label, "value" by patient count.
export const FILTER_SORT_MODES = ["alpha-asc", "alpha-desc", "value-asc", "value-desc"];

export const FONT_SCALE_OPTIONS = [0.75, 0.9, 1, 1.1, 1.25, 1.5];
export const STACK_GAP_OPTIONS = [2, 4, 6, 8, 12, 16];

export const SLACK_DISTRIBUTION_MODE = {
  PROPORTIONAL: "proportional",
  EQUAL: "equal",
  TALLEST: "tallest",
  NONE: "none",
};

export const FILTER_PANEL_DENSITY_MODE = {
  STANDARD: "standard",
  COMPACT: "compact",
  COMPACT_PLUS: "compact-plus",
};

export function findClosestFontScaleIndex(value) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return FONT_SCALE_OPTIONS.indexOf(1);
  }

  let bestIndex = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  FONT_SCALE_OPTIONS.forEach((option, index) => {
    const distance = Math.abs(option - numericValue);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = index;
    }
  });
  return bestIndex;
}

function tryLocalStorage(fn) {
  try {
    fn();
  } catch {
    // localStorage unavailable
  }
}

function getInitialThemeKey() {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored && THEME_OPTIONS.some((option) => option.key === stored)) {
      return stored;
    }
  } catch {
    // localStorage unavailable
  }
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
    return "obsidian";
  }
  return "govuk";
}

function getInitialFontScale() {
  try {
    const stored = Number.parseFloat(localStorage.getItem(FONT_SCALE_STORAGE_KEY) || "");
    const hasMatch = FONT_SCALE_OPTIONS.some((scale) => Math.abs(scale - stored) < 0.001);
    if (hasMatch) return stored;
  } catch {
    // localStorage unavailable
  }
  return 1;
}

function getInitialBooleanPref(storageKey, defaultValue = false) {
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored === "true") return true;
    if (stored === "false") return false;
  } catch {
    // localStorage unavailable
  }
  return defaultValue;
}

function getInitialStackGapPx() {
  try {
    const stored = Number.parseInt(
      localStorage.getItem(STACK_GAP_STORAGE_KEY) || "",
      10
    );
    if (STACK_GAP_OPTIONS.includes(stored)) return stored;
  } catch {
    // localStorage unavailable
  }
  return 12;
}

function getInitialSlackDistributionMode() {
  try {
    const stored = localStorage.getItem(SLACK_MODE_STORAGE_KEY);
    if (Object.values(SLACK_DISTRIBUTION_MODE).includes(stored)) {
      return stored;
    }
  } catch {
    // localStorage unavailable
  }
  return SLACK_DISTRIBUTION_MODE.PROPORTIONAL;
}

function getInitialBarLengthMode() {
  try {
    const stored = localStorage.getItem(BAR_LENGTH_MODE_STORAGE_KEY);
    if (Object.values(BAR_LENGTH_MODE).includes(stored)) {
      return stored;
    }
  } catch {
    // localStorage unavailable
  }
  return BAR_LENGTH_MODE.SCALED;
}

function getInitialCancerSource() {
  try {
    const stored = localStorage.getItem(CANCER_SOURCE_STORAGE_KEY);
    if (Object.values(CANCER_SOURCE).includes(stored)) {
      return stored;
    }
  } catch {
    // localStorage unavailable
  }
  return CANCER_SOURCE.BOTH;
}

function getInitialDefaultSortMode() {
  try {
    const stored = localStorage.getItem(DEFAULT_SORT_MODE_STORAGE_KEY);
    if (FILTER_SORT_MODES.includes(stored)) {
      return stored;
    }
  } catch {
    // localStorage unavailable
  }
  return "alpha-asc";
}

function getInitialFilterPanelDensityMode() {
  try {
    const stored = localStorage.getItem(COMPACT_MODE_STORAGE_KEY);
    if (stored === FILTER_PANEL_DENSITY_MODE.STANDARD) return FILTER_PANEL_DENSITY_MODE.STANDARD;
    if (stored === FILTER_PANEL_DENSITY_MODE.COMPACT) return FILTER_PANEL_DENSITY_MODE.COMPACT;
    if (stored === FILTER_PANEL_DENSITY_MODE.COMPACT_PLUS) return FILTER_PANEL_DENSITY_MODE.COMPACT_PLUS;
    if (stored === "true") return FILTER_PANEL_DENSITY_MODE.COMPACT_PLUS;
    if (stored === "false") return FILTER_PANEL_DENSITY_MODE.STANDARD;
  } catch {
    // localStorage unavailable
  }
  // Standard is currently the only user-facing density (the density picker is
  // hidden in FiltersToolbar). The compact modes remain implemented and are
  // still honored when explicitly stored; change this default to re-enable.
  return FILTER_PANEL_DENSITY_MODE.STANDARD;
}

/**
 * Manages the filter page display preferences backed by localStorage.
 * Returns stable setter/toggle functions so callers don't need to know
 * about storage key names or value coercion.
 */
export function useFilterPagePreferences() {
  const [themeKey, setThemeKey] = useState(getInitialThemeKey);
  const [fontScale, setFontScale] = useState(getInitialFontScale);
  const [highContrast, setHighContrast] = useState(
    () => getInitialBooleanPref(HIGH_CONTRAST_STORAGE_KEY)
  );
  const [reducedMotion, setReducedMotion] = useState(
    () => getInitialBooleanPref(REDUCED_MOTION_STORAGE_KEY)
  );
  const [filterPanelDensityMode, setFilterPanelDensityMode] = useState(
    getInitialFilterPanelDensityMode
  );
  const [stackGapPx, setStackGapPx] = useState(getInitialStackGapPx);
  const [slackDistributionMode, setSlackDistributionMode] = useState(
    getInitialSlackDistributionMode
  );
  const [showBarBehindDots, setShowBarBehindDots] = useState(
    () => getInitialBooleanPref(SHOW_BAR_BEHIND_DOTS_STORAGE_KEY, true)
  );

  const [barLengthMode, setBarLengthMode] = useState(getInitialBarLengthMode);
  const [cancerSource, setCancerSource] = useState(getInitialCancerSource);
  const [defaultSortMode, setDefaultSortMode] = useState(getInitialDefaultSortMode);
  // The card that explains the numbers is shown until it is closed.
  const [isExampleCardOpen, setIsExampleCardOpen] = useState(
    () => getInitialBooleanPref(EXAMPLE_CARD_STORAGE_KEY, true)
  );
  // The Selected Patients drawer starts as a slim bar and remembers how it was left.
  const [isDrawerExpanded, setIsDrawerExpandedState] = useState(
    () => getInitialBooleanPref(DRAWER_EXPANDED_STORAGE_KEY, false)
  );

  const setIsDrawerExpanded = useCallback((nextValue) => {
    setIsDrawerExpandedState((previous) => {
      const next = Boolean(typeof nextValue === "function" ? nextValue(previous) : nextValue);
      tryLocalStorage(() => localStorage.setItem(DRAWER_EXPANDED_STORAGE_KEY, String(next)));
      return next;
    });
  }, []);

  const changeTheme = useCallback((nextKey) => {
    if (!THEME_OPTIONS.some((option) => option.key === nextKey)) return;
    setThemeKey(nextKey);
    tryLocalStorage(() => localStorage.setItem(THEME_STORAGE_KEY, nextKey));
  }, []);

  const changeFontScale = useCallback((delta) => {
    setFontScale((prev) => {
      if (!Number.isFinite(delta) || delta === 0) return prev;
      const currentIndex = findClosestFontScaleIndex(prev);
      const nextIndex = Math.max(0, Math.min(FONT_SCALE_OPTIONS.length - 1, currentIndex + Math.sign(delta)));
      const next = FONT_SCALE_OPTIONS[nextIndex];
      tryLocalStorage(() => localStorage.setItem(FONT_SCALE_STORAGE_KEY, String(next)));
      return next;
    });
  }, []);

  const toggleHighContrast = useCallback(() => {
    setHighContrast((prev) => {
      const next = !prev;
      tryLocalStorage(() => localStorage.setItem(HIGH_CONTRAST_STORAGE_KEY, String(next)));
      return next;
    });
  }, []);

  const toggleReducedMotion = useCallback(() => {
    setReducedMotion((prev) => {
      const next = !prev;
      tryLocalStorage(() => localStorage.setItem(REDUCED_MOTION_STORAGE_KEY, String(next)));
      return next;
    });
  }, []);

  const toggleShowBarBehindDots = useCallback(() => {
    setShowBarBehindDots((prev) => {
      const next = !prev;
      tryLocalStorage(() => localStorage.setItem(SHOW_BAR_BEHIND_DOTS_STORAGE_KEY, String(next)));
      return next;
    });
  }, []);

  const toggleExampleCard = useCallback(() => {
    setIsExampleCardOpen((prev) => {
      const next = !prev;
      tryLocalStorage(() => localStorage.setItem(EXAMPLE_CARD_STORAGE_KEY, String(next)));
      return next;
    });
  }, []);

  const toggleBarLengthMode = useCallback(() => {
    setBarLengthMode((prev) => {
      const next =
        prev === BAR_LENGTH_MODE.ABSOLUTE ? BAR_LENGTH_MODE.SCALED : BAR_LENGTH_MODE.ABSOLUTE;
      tryLocalStorage(() => localStorage.setItem(BAR_LENGTH_MODE_STORAGE_KEY, next));
      return next;
    });
  }, []);

  const changeCancerSource = useCallback((nextSource) => {
    if (!Object.values(CANCER_SOURCE).includes(nextSource)) return;
    setCancerSource(nextSource);
    tryLocalStorage(() => localStorage.setItem(CANCER_SOURCE_STORAGE_KEY, nextSource));
  }, []);

  const changeDefaultSortMode = useCallback((nextMode) => {
    if (!FILTER_SORT_MODES.includes(nextMode)) return;
    setDefaultSortMode(nextMode);
    tryLocalStorage(() => localStorage.setItem(DEFAULT_SORT_MODE_STORAGE_KEY, nextMode));
  }, []);

  const changeStackGapPx = useCallback((nextPx) => {
    const numericPx = Number(nextPx);
    if (!STACK_GAP_OPTIONS.includes(numericPx)) return;
    setStackGapPx(numericPx);
    tryLocalStorage(() =>
      localStorage.setItem(STACK_GAP_STORAGE_KEY, String(numericPx))
    );
  }, []);

  const changeSlackDistributionMode = useCallback((nextMode) => {
    if (!Object.values(SLACK_DISTRIBUTION_MODE).includes(nextMode)) return;
    setSlackDistributionMode(nextMode);
    tryLocalStorage(() =>
      localStorage.setItem(SLACK_MODE_STORAGE_KEY, nextMode)
    );
  }, []);

  const changeFilterPanelDensityMode = useCallback((nextMode) => {
    const resolved =
      nextMode === FILTER_PANEL_DENSITY_MODE.STANDARD
        ? FILTER_PANEL_DENSITY_MODE.STANDARD
        : nextMode === FILTER_PANEL_DENSITY_MODE.COMPACT
          ? FILTER_PANEL_DENSITY_MODE.COMPACT
          : FILTER_PANEL_DENSITY_MODE.COMPACT_PLUS;
    setFilterPanelDensityMode(resolved);
    tryLocalStorage(() =>
      localStorage.setItem(COMPACT_MODE_STORAGE_KEY, resolved)
    );
  }, []);

  return {
    themeKey,
    fontScale,
    highContrast,
    reducedMotion,
    filterPanelDensityMode,
    isCompactDensity: filterPanelDensityMode !== FILTER_PANEL_DENSITY_MODE.STANDARD,
    isCompactPlusDensity: filterPanelDensityMode === FILTER_PANEL_DENSITY_MODE.COMPACT_PLUS,
    stackGapPx,
    slackDistributionMode,
    showBarBehindDots,
    barLengthMode,
    toggleBarLengthMode,
    cancerSource,
    changeCancerSource,
    defaultSortMode,
    changeDefaultSortMode,
    isExampleCardOpen,
    toggleExampleCard,
    isDrawerExpanded,
    setIsDrawerExpanded,
    changeTheme,
    changeFontScale,
    toggleHighContrast,
    toggleReducedMotion,
    toggleShowBarBehindDots,
    changeFilterPanelDensityMode,
    changeStackGapPx,
    changeSlackDistributionMode,
  };
}
