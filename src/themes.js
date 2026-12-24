import { createTheme } from "@mui/material/styles";
import { FONT_WEIGHT, MONOSPACE_STACK, MUI_TYPOGRAPHY, TYPE } from "./constants/typography";

// ---------------------------------------------------------------------------
// Shared constants
// ---------------------------------------------------------------------------
export const THEME_STORAGE_KEY = "filterPageTheme";

/** A theme's `typography`: one typeface, and the type scale (constants/typography.js). */
export function createTypography(fontFamily) {
  return { ...MUI_TYPOGRAPHY, fontFamily };
}

// MUI gives these components sizes of their own, outside its variants.
const TEXT_COMPONENTS = {
  components: {
    MuiButton: {
      styleOverrides: {
        sizeSmall: { fontSize: TYPE.value.fontSize },
        // MUI sizes a button's icon in px, so it would not grow with the text.
        iconSizeSmall: { "& > *:nth-of-type(1)": { fontSize: "1.125rem" } },
        iconSizeMedium: { "& > *:nth-of-type(1)": { fontSize: "1.25rem" } },
      },
    },
    // In rem, so that a chip is as tall as its text needs.
    MuiChip: {
      styleOverrides: {
        root: { fontSize: TYPE.caption.fontSize, height: "2rem" },
        sizeSmall: { height: "max(24px, 1.5rem)" },
      },
    },
    MuiMenuItem: { styleOverrides: { root: { fontSize: TYPE.body.fontSize } } },
    MuiTableCell: { styleOverrides: { head: { fontWeight: FONT_WEIGHT.semibold } } },
    MuiToggleButton: { styleOverrides: { root: { fontSize: TYPE.caption.fontSize } } },
    MuiTooltip: {
      styleOverrides: {
        tooltip: { fontSize: TYPE.caption.fontSize, fontWeight: TYPE.caption.fontWeight },
      },
    },
  },
};

// ---------------------------------------------------------------------------
// Theme 1 — Obsidian
// ---------------------------------------------------------------------------
const obsidianTheme = createTheme({
  palette: {
    mode: "dark",
    background: {
      default: "#0F1419",
      paper: "#1A2332",
    },
    text: {
      primary: "#E2E8F0",
      secondary: "#A8B5C5",
      disabled: "#8190A5",
    },
    primary: {
      main: "#60A5FA",
      light: "#93C5FD",
      dark: "#2563EB",
      contrastText: "#0B1220",
    },
    divider: "#1E3A5F",
  },
  shape: { borderRadius: 2 },
  typography: createTypography(
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'
  ),
  components: {
    MuiButton: {
      styleOverrides: {
        outlinedPrimary: {
          color: "#60A5FA",
          borderColor: "#2563EB",
          "&:hover": {
            color: "#93C5FD",        // even lighter on hover
            borderColor: "#3B82F6",
            backgroundColor: "rgba(59, 130, 246, 0.08)",
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
          boxShadow: "none",
          border: "1px solid #1E3A5F",
          borderRadius: 2,
          transition: "background-color 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease",
        },
      },
    },
    MuiButtonBase: {
      styleOverrides: {
        root: {
          "&:focus-visible": {
            outline: "2px solid #60A5FA",
            outlineOffset: "2px",
          },
        },
      },
    },
    MuiCheckbox: {
      styleOverrides: {
        root: {
          color: "#475569",
          "&.Mui-checked": { color: "#3B82F6" },
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          color: "#8190A5",
          borderRadius: 0,
          transition: "background-color 0.2s ease, color 0.2s ease",
          "&:hover": {
            color: "#CBD5E1",
            backgroundColor: "rgba(148, 163, 184, 0.08)",
            borderRadius: 0,
          },
          "&:focus-visible": {
            outline: "2px solid #60A5FA",
            outlineOffset: "2px",
          },
        },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          color: "#A8B5C5",
          borderColor: "#1E3A5F",
          padding: "2px 8px",
          "&.Mui-selected": {
            color: "#E2E8F0",
            backgroundColor: "rgba(59, 130, 246, 0.15)",
          },
        },
      },
    },
  },
  custom: {
    barTrack: "rgba(59, 130, 246, 0.18)",
    barFill: "#3B82F6",
    barHover: "#60A5FA",
    barActive: "#22D3EE",
    barActiveAccent: "3px solid #22D3EE",
    barActiveGlow: "none",
    barMinWidth: "3px",
    barHeight: "18px",

    rowHoverBg: "rgba(59, 130, 246, 0.06)",

    // Patient view (Improved/Beta) section chrome: a quiet canvas, soft
    // section surfaces, and hairlines lighter than the divider token, which is
    // kept for real data structure.
    sectionCanvas: "#0F1419",
    // Drawers, menus and popovers over other content: at least 95% opaque.
    overlaySurface: "#1A2332",
    sectionSurface: "#1A2332",
    sectionRule: "rgba(148, 163, 184, 0.16)",
    metaStripBg: "rgba(148, 163, 184, 0.07)",

    selectedLabelWeight: FONT_WEIGHT.bold,
    selectedCountColor: "#22D3EE",

    focusRing: "#60A5FA",
    focusRingOffset: "2px",

    chipActiveBg: "#60A5FA",
    chipActiveText: "#0B1220",
    chipActiveGlow: "none",
    chipInactiveBg: "transparent",
    chipInactiveText: "#A8B5C5",
    chipInactiveBorder: "1px solid #1E3A5F",
    chipRadius: "4px",

    iconDefault: "#8190A5",
    iconHover: "#CBD5E1",
    iconHoverBg: "rgba(148, 163, 184, 0.08)",
    iconHoverRadius: "0px",

    cardPadding: "0px",
    cardBeforePseudo: null,

    pageBgExtra: null,

    countFontFamily: MONOSPACE_STACK,
    headerTransform: "uppercase",
    headerLetterSpacing: "0.1em",
    headerColor: "#A8B5C5",
    categoryLabelColor: "#CBD5E1",
    patientCountColor: "#E2E8F0",
    statsColor: "#8190A5",
  },
}, TEXT_COMPONENTS);

// ---------------------------------------------------------------------------
// Theme 2 — Vapor
// ---------------------------------------------------------------------------
const vaporTheme = createTheme({
  palette: {
    mode: "dark",
    background: {
      default: "#0C0A1D",
      paper: "rgba(255, 255, 255, 0.04)",
    },
    text: {
      primary: "#F1F5F9",
      secondary: "#94A3B8",
      disabled: "#94A3B8",
    },
    primary: {
      main: "#14B8A6",
      light: "#2DD4BF",
      dark: "#0D9488",
      contrastText: "#0B1220",
    },
    divider: "rgba(255, 255, 255, 0.07)",
  },
  shape: { borderRadius: 16 },
  typography: createTypography(
    'Roboto, -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif'
  ),
  components: {
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
          borderRadius: 16,
          border: "1px solid rgba(255, 255, 255, 0.07)",
          boxShadow:
            "0 4px 24px rgba(0, 0, 0, 0.3), 0 0 1px rgba(255, 255, 255, 0.05) inset",
          backdropFilter: "blur(16px)",
          WebkitBackdropFilter: "blur(16px)",
          position: "relative",
          overflow: "visible",
          transition: "background-color 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease",
          "@supports not (backdrop-filter: blur(16px))": {
            background: "#1A1830 !important",
          },
        },
      },
    },
    // Paper here is 4% white glass, which is unreadable once it floats over
    // other content. Overlays get a near-opaque surface instead.
    MuiDrawer: {
      styleOverrides: { paper: { backgroundColor: "rgba(22, 20, 44, 0.95)" } },
    },
    MuiPopover: {
      styleOverrides: { paper: { backgroundColor: "rgba(22, 20, 44, 0.95)" } },
    },
    MuiMenu: {
      styleOverrides: { paper: { backgroundColor: "rgba(22, 20, 44, 0.95)" } },
    },
    MuiDialog: {
      styleOverrides: { paper: { backgroundColor: "rgba(22, 20, 44, 0.95)" } },
    },
    MuiButtonBase: {
      styleOverrides: {
        root: {
          "&:focus-visible": {
            outline: "2px solid #2DD4BF",
            outlineOffset: "2px",
          },
        },
      },
    },
    MuiCheckbox: {
      styleOverrides: {
        root: {
          color: "#94A3B8",
          "&.Mui-checked": { color: "#14B8A6" },
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          color: "#94A3B8",
          transition: "background-color 0.2s ease, color 0.2s ease",
          "&:hover": {
            color: "#F1F5F9",
            backgroundColor: "rgba(255, 255, 255, 0.06)",
            borderRadius: "50%",
          },
          "&:focus-visible": {
            outline: "2px solid #2DD4BF",
            outlineOffset: "2px",
          },
        },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          color: "#94A3B8",
          borderColor: "rgba(255, 255, 255, 0.1)",
          padding: "2px 8px",
          "&.Mui-selected": {
            color: "#F1F5F9",
            backgroundColor: "rgba(45, 212, 191, 0.12)",
          },
        },
      },
    },
  },
  custom: {
    barTrack: "rgba(13, 148, 136, 0.20)",
    barFill: "#0D9488",
    barHover: "#14B8A6",
    barActive: "#2DD4BF",
    barActiveAccent: "3px solid #2DD4BF",
    barActiveGlow: "0 0 12px rgba(45, 212, 191, 0.15)",
    barMinWidth: "3px",
    barHeight: "18px",

    rowHoverBg: "rgba(45, 212, 191, 0.04)",

    // Patient view (Improved/Beta) section chrome: a quiet canvas, soft
    // section surfaces, and hairlines lighter than the divider token, which is
    // kept for real data structure.
    sectionCanvas: "#0C0A1D",
    // Drawers, menus and popovers over other content: at least 95% opaque.
    overlaySurface: "rgba(22, 20, 44, 0.95)",
    sectionSurface: "rgba(255, 255, 255, 0.035)",
    sectionRule: "rgba(255, 255, 255, 0.09)",
    metaStripBg: "rgba(255, 255, 255, 0.03)",

    selectedLabelWeight: FONT_WEIGHT.bold,
    selectedCountColor: "#2DD4BF",

    focusRing: "#2DD4BF",
    focusRingOffset: "2px",

    chipActiveBg: "#0D9488",
    chipActiveText: "#0B1220",
    chipActiveGlow: "0 0 8px rgba(45, 212, 191, 0.25)",
    chipInactiveBg: "rgba(255, 255, 255, 0.06)",
    chipInactiveText: "#A8B5C5",
    chipInactiveBorder: "1px solid rgba(255, 255, 255, 0.1)",
    chipRadius: "20px",

    iconDefault: "#94A3B8",
    iconHover: "#F1F5F9",
    iconHoverBg: "rgba(255, 255, 255, 0.06)",
    iconHoverRadius: "50%",

    cardPadding: "0px",
    cardBeforePseudo: "vapor-glass",

    pageBgExtra:
      "radial-gradient(ellipse at 80% 10%, rgba(45, 212, 191, 0.05) 0%, transparent 50%)",

    countFontFamily: "inherit",
    headerTransform: "none",
    headerLetterSpacing: "0.04em",
    headerColor: "#F1F5F9",
    categoryLabelColor: "#94A3B8",
    patientCountColor: "#2DD4BF",
    statsColor: "#94A3B8",
  },
}, TEXT_COMPONENTS);

// Theme 3 — GOV.UK
// ---------------------------------------------------------------------------
// Standard: "pearl-gray clinical light mode". Still light, without the glare
// of a white page: a cool blue-gray canvas, slightly lighter surfaces, navy and
// slate text, a restrained medical blue, and hairline blue-gray borders.
// Every value is a named token; the theme below only references them. A few
// reference values were darkened just enough to meet WCAG AA as text or as
// control boundaries (noted inline).
const STANDARD = Object.freeze({
  pageBg: "#EEF3F6",
  workspaceBg: "#F2F6F8",

  surface1: "#F8FAFB",
  surface2: "#F4F7F9",
  surface3: "#EDF2F5",
  surfaceHover: "#EAF1F5",
  surfaceSelected: "#E4EEF5",

  borderSubtle: "#D9E2E8",
  borderDefault: "#CCD8E0",
  panelBorder: "#D3DEE5",
  divider: "#D5E0E6",
  tableRule: "#DBE4E9",
  decorativeRule: "#DFE7EB",
  // Input and checkbox outlines are the control's only boundary, so they need
  // 3:1 against the surface (the reference #C7D4DC is 1.45:1).
  controlBorder: "#7A8EA0",

  textPrimary: "#162B42",
  textBody: "#334C61",
  textSecondary: "#50677D",
  textLabel: "#586F83",
  // The reference muted/disabled grays (#718598, #94A3B0) fall below 4.5:1, and
  // this theme's disabled color also draws readable text (negated findings).
  textMuted: "#546A7E",

  // Reference accent #2F79B5 is 4.15:1 on the page; this is the same hue, AA as
  // link text on every surface and with light text on it.
  accent: "#2B6FA8",
  accentHover: "#286A9F",
  accentSoft: "#DCEAF4",
  accentBorder: "#AFCBDE",
  accentActiveBorder: "#9FC3DC",
  onAccent: "#F7FAFC",

  success: "#39A36D",
  successText: "#227549",
  successSoft: "#CFE9DA",
  warning: "#D97745",
  // "differs" and other warning text: the reference #C96C42 is 3.5:1.
  warningText: "#A9552F",
  warningSoft: "#F3DDD2",
  danger: "#DF5A55",
  dangerText: "#B83B36",
  dangerSoft: "#F1D5D3",
  gold: "#A97813",

  iconDefault: "#526B80",
  iconInteractive: "#376F99",
  iconDisabled: "#9BAAB5",
});

const govukTheme = createTheme({
  palette: {
    mode: "light",
    background: {
      default: STANDARD.pageBg,
      paper: STANDARD.surface1,
    },
    text: {
      primary: STANDARD.textPrimary,
      secondary: STANDARD.textSecondary,
      disabled: STANDARD.textMuted,
    },
    primary: {
      main: STANDARD.accent,
      light: STANDARD.accentSoft,
      dark: STANDARD.accentHover,
      contrastText: STANDARD.onAccent,
    },
    secondary: {
      main: STANDARD.successText,
      contrastText: STANDARD.onAccent,
    },
    success: {
      main: STANDARD.success,
      dark: STANDARD.successText,
      light: STANDARD.successSoft,
      contrastText: STANDARD.textPrimary,
    },
    warning: {
      main: STANDARD.warning,
      dark: STANDARD.warningText,
      light: STANDARD.warningSoft,
      contrastText: STANDARD.textPrimary,
    },
    error: {
      main: STANDARD.danger,
      dark: STANDARD.dangerText,
      light: STANDARD.dangerSoft,
      contrastText: STANDARD.textPrimary,
    },
    info: {
      main: STANDARD.accent,
      dark: STANDARD.accentHover,
      light: STANDARD.accentSoft,
      contrastText: STANDARD.onAccent,
    },
    action: {
      hover: STANDARD.surfaceHover,
      selected: STANDARD.surfaceSelected,
      disabled: STANDARD.iconDisabled,
    },
    divider: STANDARD.divider,
  },
  shape: { borderRadius: 4 },
  typography: createTypography('Arial, "Helvetica Neue", Helvetica, sans-serif'),
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: { backgroundColor: STANDARD.pageBg, color: STANDARD.textBody },
      },
    },
    MuiSelect: {
      styleOverrides: {
        nativeInput: {
          color: `${STANDARD.textPrimary} !important`,
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
          border: `1px solid ${STANDARD.panelBorder}`,
          borderRadius: 6,
          // Hierarchy comes from tone, not elevation.
          boxShadow: "0 1px 2px rgba(25, 45, 65, 0.025)",
          transition: "background-color 0.2s ease, border-color 0.2s ease",
        },
      },
    },
    MuiDrawer: {
      styleOverrides: { paper: { borderRadius: 0 } },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        notchedOutline: {
          borderColor: STANDARD.controlBorder,
        },
        root: {
          backgroundColor: STANDARD.surface1,
          color: STANDARD.textPrimary,
          "&:hover": { backgroundColor: "#EEF4F7" },
          "&:hover .MuiOutlinedInput-notchedOutline": {
            borderColor: STANDARD.iconDefault,
          },
          "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
            borderColor: STANDARD.accent,
            borderWidth: "1px",
          },
          "&.Mui-focused": {
            boxShadow: "0 0 0 2px rgba(47, 121, 181, 0.18)",
          },
        },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          color: STANDARD.textLabel,
          "&.Mui-focused": {
            color: STANDARD.accentHover,
          },
        },
      },
    },
    MuiButtonBase: {
      styleOverrides: {
        root: {
          "&:focus-visible": {
            outline: `2px solid ${STANDARD.accent}`,
            outlineOffset: "2px",
          },
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        outlined: {
          borderColor: STANDARD.borderDefault,
          backgroundColor: "transparent",
          "&:hover": {
            borderColor: STANDARD.accentBorder,
            backgroundColor: STANDARD.surfaceHover,
          },
        },
      },
    },
    MuiCheckbox: {
      styleOverrides: {
        root: {
          color: STANDARD.iconDefault,
          "&.Mui-checked": { color: STANDARD.accent },
        },
      },
    },
    MuiRadio: {
      styleOverrides: {
        root: {
          color: STANDARD.iconDefault,
          "&.Mui-checked": { color: STANDARD.accent },
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          color: STANDARD.iconDefault,
          transition: "background-color 0.2s ease, color 0.2s ease",
          "&:hover": {
            color: STANDARD.iconInteractive,
            backgroundColor: STANDARD.surfaceHover,
            borderRadius: 4,
          },
          "&.Mui-disabled": { color: STANDARD.iconDisabled },
          "&:focus-visible": {
            outline: `2px solid ${STANDARD.accent}`,
            outlineOffset: "2px",
          },
        },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          color: STANDARD.iconDefault,
          borderColor: STANDARD.borderDefault,
          padding: "2px 8px",
          "&:hover": { backgroundColor: STANDARD.surfaceHover },
          "&.Mui-selected": {
            color: STANDARD.accentHover,
            backgroundColor: STANDARD.accentSoft,
            borderColor: STANDARD.accentActiveBorder,
          },
          "&.Mui-selected:hover": { backgroundColor: STANDARD.accentSoft },
        },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          color: STANDARD.textSecondary,
          "&.Mui-selected": { color: STANDARD.accent },
        },
      },
    },
    MuiTabs: {
      styleOverrides: {
        indicator: { height: 2, backgroundColor: STANDARD.accent },
      },
    },
    MuiChip: {
      styleOverrides: {
        outlined: { borderColor: STANDARD.borderDefault },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: { backgroundColor: STANDARD.textPrimary, color: STANDARD.onAccent },
        arrow: { color: STANDARD.textPrimary },
      },
    },
  },
  custom: {
    barTrack: "rgba(47, 121, 181, 0.14)",
    barFill: "#377FB6",
    barHover: STANDARD.accentHover,
    barActive: STANDARD.successText,
    barActiveAccent: `3px solid ${STANDARD.successText}`,
    barActiveGlow: "none",
    barMinWidth: "3px",
    barHeight: "18px",

    rowHoverBg: STANDARD.surfaceHover,

    // Patient view (Improved/Beta) section chrome: a quiet canvas, soft
    // section surfaces, and hairlines lighter than the divider token, which is
    // kept for real data structure.
    sectionCanvas: STANDARD.pageBg,
    // Drawers, menus and popovers over other content: at least 95% opaque.
    overlaySurface: STANDARD.surface1,
    sectionSurface: STANDARD.surface1,
    sectionRule: STANDARD.tableRule,
    metaStripBg: STANDARD.workspaceBg,

    // Timeline tuning for this theme. Semantics are unchanged (green events,
    // red negation, gold relevant-document rings); only the tones differ.
    timeline: Object.freeze({
      // Reference #8299AA is 2.97:1; a chart axis needs 3:1.
      baseline: "#788EA0",
      grid: "#C3D0D8",
      // Grid lines that carry data (the dashed date anchors).
      functionalGrid: "#AABBC7",
      laneStripe: "rgba(206, 219, 227, 0.18)",
      navigatorTrack: "#E6EEF3",
      navigatorWindow: "#D4E5F0",
      // Reference #5D99C4 is 2.9:1; the selection outline is a 3:1 indicator.
      navigatorWindowStroke: "#4F8DBB",
      navigatorHandle: "#377FB6",
      // Dark enough for 3:1 even when a mark is dimmed to 75%.
      relation: STANDARD.successText,
      negatedRelation: STANDARD.dangerText,
      relevantRing: STANDARD.gold,
      episodeColors: Object.freeze({
        // Same hues as EPISODE_COLORS, for a light background; also from ColorBrewer.
        "Pre-diagnostic": "#08306B",
        Diagnostic: "#D94801",
        "Medical Decision-making": "#35978F",
        Treatment: "#984EA3",
        "Follow-up": "#A50F15",
        Unknown: "#252525",
      }),
    }),

    selectedLabelWeight: FONT_WEIGHT.bold,
    selectedCountColor: STANDARD.successText,

    focusRing: STANDARD.accent,
    focusRingOffset: "2px",

    chipActiveBg: STANDARD.accent,
    chipActiveText: STANDARD.onAccent,
    chipActiveGlow: "none",
    chipInactiveBg: STANDARD.surface1,
    chipInactiveText: "#263F55",
    chipInactiveBorder: `1px solid ${STANDARD.borderDefault}`,
    chipRadius: "4px",

    iconDefault: STANDARD.iconDefault,
    iconHover: STANDARD.iconInteractive,
    iconHoverBg: STANDARD.surfaceHover,
    iconHoverRadius: "4px",

    cardPadding: "0px",
    cardBeforePseudo: null,

    // No gradient: the flat pearl page is the point.
    pageBgExtra: null,

    countFontFamily: "inherit",
    headerTransform: "none",
    headerLetterSpacing: "0.01em",
    headerColor: STANDARD.textPrimary,
    categoryLabelColor: STANDARD.textPrimary,
    patientCountColor: STANDARD.textPrimary,
    statsColor: STANDARD.textSecondary,
  },
}, TEXT_COMPONENTS);

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------
export const THEME_OPTIONS = [
  { key: "obsidian", label: "Obsidian" },
  { key: "vapor", label: "Vapor" },
  { key: "govuk", label: "Standard" },
];

const THEME_MAP = {
  obsidian: obsidianTheme,
  vapor: vaporTheme,
  govuk: govukTheme,
};

export function getThemeByKey(key) {
  return THEME_MAP[key] || govukTheme;
}

export {
  obsidianTheme,
  vaporTheme,
  govukTheme,
};
