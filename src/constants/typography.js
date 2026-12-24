// The app's one type scale. Every text size, weight and typeface comes from here, either through a
// MUI variant (the themes use MUI_TYPOGRAPHY) or by spreading a step of TYPE into `sx`.
// src/__tests__/typeScale.test.js fails when a component sets its own.
//
// Sizes are in rem, so the Text size setting (src/utils/textSize.js), which sets the size of the
// root element, scales all of them. SVG text is sized in px: use typePx and getTimelineTypeScale.

// JetBrains Mono is loaded in public/index.html.
export const MONOSPACE_STACK = "'JetBrains Mono', ui-monospace, monospace";

export const FONT_WEIGHT = Object.freeze({
  regular: 400,
  medium: 500,
  semibold: 600,
  // Emphasis inside text: a total, the chosen one of several, the page's title.
  bold: 700,
});

const { regular, medium, semibold, bold } = FONT_WEIGHT;
const step = (fontSize, fontWeight, more) => Object.freeze({ fontSize, fontWeight, ...more });

export const TYPE = Object.freeze({
  // 24/700: the title of a page of text.
  display: step("1.5rem", bold),
  // 20/600: a section of a page of text, a dialog's title.
  heading: step("1.25rem", semibold),
  // 16/700: the title in a page's toolbar.
  pageTitle: step("1rem", bold, { lineHeight: 1.2 }),
  // 16/600: a panel's title.
  panelTitle: step("1rem", semibold, { lineHeight: 1.25 }),
  // 16/400: text in form fields.
  field: step("1rem", regular),
  // 14/600: a title inside a panel, a group's name.
  groupTitle: step("0.875rem", semibold),
  // 14/500: values, and the text of buttons.
  value: step("0.875rem", medium, { lineHeight: 1.3 }),
  // 14/400: running text.
  body: step("0.875rem", regular),
  // 12/600: field labels and table headers. Pair with color="text.secondary".
  label: step("0.75rem", semibold, { lineHeight: 1.2, letterSpacing: 0.2 }),
  // 12/400: notes, tooltips, keys and chart rows.
  caption: step("0.75rem", regular),
  // 11/600: marks on or beside a value, such as "negated" and a finding's confidence.
  badge: step("0.6875rem", semibold),
  // 11/400: axis ticks and other chart chrome. The smallest text there is.
  axisTick: step("0.6875rem", regular, { lineHeight: 1.2 }),
});

const variant = ({ fontSize, fontWeight }) => ({ fontSize, fontWeight });

// The MUI variants as steps of the scale. Line heights stay MUI's.
export const MUI_TYPOGRAPHY = Object.freeze({
  h1: variant(TYPE.display),
  h2: variant(TYPE.display),
  h3: variant(TYPE.display),
  h4: variant(TYPE.display),
  h5: variant(TYPE.heading),
  h6: variant(TYPE.heading),
  subtitle1: variant(TYPE.panelTitle),
  subtitle2: variant(TYPE.groupTitle),
  body1: variant(TYPE.field),
  body2: variant(TYPE.body),
  button: variant(TYPE.value),
  caption: variant(TYPE.caption),
  overline: variant(TYPE.label),
});

const ROOT_FONT_SIZE_PX = 16;

/** A step's size in px for SVG text, at a Text size of `scale` (1 is 100%). */
export function typePx(typeStep, scale = 1) {
  return Number.parseFloat(typeStep.fontSize) * ROOT_FONT_SIZE_PX * scale;
}

/**
 * Text sizes (SVG user units) shared by the Patient Document Timeline and the Event Timeline. Row
 * labels are the lane names, ticks are the date axis, axis titles are the small age and date
 * labels, and a stack's count is the number on its marker.
 * A chart is drawn larger as a whole at a Text size over 100% (getTimelineFrame), so only a smaller
 * one changes these.
 */
export function getTimelineTypeScale(textScale = 1) {
  const scale = Math.min(1, textScale);
  return {
    rowLabelFont: typePx(TYPE.caption, scale),
    tickFont: typePx(TYPE.caption, scale),
    axisTitleFont: typePx(TYPE.axisTick, scale),
    stackFont: typePx(TYPE.badge, scale),
  };
}
