import fs from "node:fs";
import path from "node:path";
import { FONT_WEIGHT, MUI_TYPOGRAPHY, TYPE, typePx } from "../constants/typography";
import { THEME_OPTIONS, getThemeByKey } from "../themes";

// Every text size, weight and typeface comes from src/constants/typography.js. This reads the
// source and fails when a file sets its own.
const SRC = path.resolve(__dirname, "..");
const HELP =
  "Use a MUI variant (variant=\"body2\"), or a step of TYPE from src/constants/typography.js: " +
  "sx={TYPE.label}, fontSize: TYPE.caption.fontSize, or typePx(TYPE.axisTick, textScale) in SVG. " +
  "For a typeface use the theme's, or MONOSPACE_STACK. Weights are 400, 500, 600 and 700.";

// Drawn symbols that are sized to a shape or to the text beside them, and the page without a theme.
const ALLOWED = [
  { file: "components/ConceptMarker.jsx", text: '"0.75em"' }, // the circled C
  { file: "components/HorizontalBarFilter.jsx", text: '"0.9em"' }, // a column header's sort arrow
  { file: "components/horizontalBarFilter/SelectedValueChips.jsx", text: '"1.15em"' }, // the × on a chip
  { file: "components/patient/PatientDocumentViewerCard.jsx", text: '"0.75rem"' }, // ⊘ on a mention
  { file: "components/patient/PatientDocumentViewerCard.jsx", text: '"0.9375rem"' }, // ⊘ on a concept
  { file: "views/filters/FilterSectionHeader.jsx", text: '"1.15em"' }, // the fold arrow
  { file: "themes.js", text: '"1.125rem"' }, // a small button's icon
  { file: "themes.js", text: '"1.25rem"' }, // a button's icon
  { file: "styles.css", text: "1.5rem" }, // TYPE.display
  { file: "styles.css", text: "0.875rem" }, // TYPE.body
  { file: "styles.css", text: 'Arial, "Helvetica Neue"' }, // the Standard theme's typeface
  { file: "styles.css", text: '"JetBrains Mono"' }, // MONOSPACE_STACK
];

const SIZE = /(?:fontSize|font-size)["']?\s*[:=]\s*([^,;}\n]*)/g;
const WEIGHT = /(?:fontWeight|font-weight)["']?\s*[:=]\s*([^,;}\n]*)/g;
// Up to the next comma that is not inside quotes; in CSS, the whole declaration.
const FAMILY = /fontFamily["']?\s*[:=]\s*((?:"[^"]*"|'[^']*'|`[^`]*`|[^,;}"'`\n])*)/g;
const CSS_FAMILY = /font-family:\s*([^;\n]*)/g;

const hasOwnSize = (value) =>
  /^\{?\s*[\d.]/.test(value) || /["'`][\d.]+(px|r?em|%|pt)?["'`]/.test(value) || /[?:]\s*[\d.]+/.test(value) || /^[\d.]+(px|r?em|%)/.test(value);
const hasOwnWeight = (value) =>
  (value.match(/\b\d{3}\b/g) || []).some((weight) => !Object.values(FONT_WEIGHT).includes(Number(weight))) ||
  /["'`](bold|bolder|lighter|normal)["'`]/.test(value);
const hasOwnFamily = (value) => /["'`](?!inherit)[^"'`]*[a-z]/i.test(value);

// Icons are drawn, and take their size from `fontSize`.
const isOnIcon = (source, index) => /<\w*Icon\b[^<]*$/.test(source.slice(0, index));

function findProblems(file, source) {
  const problems = [];
  const scan = (pattern, isWrong) => {
    for (const match of source.matchAll(pattern)) {
      const value = match[1].trim();
      const isAllowed = ALLOWED.some((entry) => entry.file === file && value.includes(entry.text));
      if (isWrong(value, match.index) && !isAllowed) {
        const line = source.slice(0, match.index).split("\n").length;
        problems.push(`${file}:${line}  ${match[0].trim()}`);
      }
    }
  };
  scan(SIZE, (value, index) => hasOwnSize(value) && !isOnIcon(source, index));
  scan(WEIGHT, hasOwnWeight);
  scan(FAMILY, hasOwnFamily);
  scan(CSS_FAMILY, () => true);
  return problems;
}

function listSources(folder) {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) {
      return entry.name === "__tests__" ? [] : listSources(full);
    }
    return /\.(jsx?|css)$/.test(entry.name) ? [full] : [];
  });
}

describe("the type scale", () => {
  it("is the only place that sets text sizes, weights and typefaces", () => {
    const problems = listSources(SRC).flatMap((full) => {
      const file = path.relative(SRC, full).split(path.sep).join("/");
      return file === "constants/typography.js" ? [] : findProblems(file, fs.readFileSync(full, "utf8"));
    });
    // The message, not just the count, so that a failure says what to change.
    expect(problems.length ? `${problems.join("\n")}\n\n${HELP}` : "").toBe("");
  });

  it("catches a size, a weight and a typeface of a component's own", () => {
    const find = (source) => findProblems("components/Example.jsx", source).length;
    expect(find('sx={{ fontSize: "0.62rem" }}')).toBe(1);
    expect(find('fontSize: isSmall ? "10px" : undefined,')).toBe(1);
    expect(find("<text fontSize={10}>")).toBe(1);
    expect(find('<text fontSize="10">')).toBe(1);
    expect(find("sx={{ fontWeight: 800 }}")).toBe(1);
    expect(find('fontFamily: "Menlo, monospace"')).toBe(1);
    expect(find('fontFamily: isId ? "Menlo, monospace" : undefined')).toBe(1);

    expect(find("sx={{ ...TYPE.label, fontWeight: 600, fontSize: TYPE.badge.fontSize }}")).toBe(0);
    // eslint-disable-next-line no-template-curly-in-string
    expect(find('fontSize: `${textFontSize}px`, fontFamily: "inherit"')).toBe(0);
    expect(find('<CloseIcon sx={{ fontSize: "1rem" }} />')).toBe(0);
  });

  it("has no text under 11 px and only four weights", () => {
    const steps = [...Object.values(TYPE), ...Object.values(MUI_TYPOGRAPHY)];
    steps.forEach((step) => {
      expect(typePx(step)).toBeGreaterThanOrEqual(11);
      expect([400, 500, 600, 700]).toContain(step.fontWeight);
    });
  });

  it.each(THEME_OPTIONS.map(({ key }) => key))("gives every text style of the %s theme one typeface", (key) => {
    const { typography } = getThemeByKey(key);
    Object.keys(MUI_TYPOGRAPHY).forEach((name) => {
      expect(typography[name].fontFamily).toBe(typography.fontFamily);
      expect(typography[name].fontSize).toBe(MUI_TYPOGRAPHY[name].fontSize);
    });
  });
});
