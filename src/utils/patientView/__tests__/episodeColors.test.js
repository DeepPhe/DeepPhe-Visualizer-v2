import { getContrastRatio } from "@mui/material/styles";
import { EPISODE_ORDER, EPISODE_COLORS } from "../timelineChartLayout";
import { getTimelineSvgColors } from "../../../components/patient/PatientDocumentsCard";
import { getPatientSectionChrome } from "../../../components/patient/patientSectionChrome";
import { THEME_OPTIONS, getThemeByKey } from "../../../themes";
import { applyHighContrast } from "../../../views/filters/filterAppearance";
import { compositeColor, WCAG_AA_TEXT_CONTRAST, WCAG_UI_CONTRAST } from "../../colorContrast";

// Smallest color difference (CIEDE2000) between any two episodes, for every kind of color vision.
// The set before this one went down to 8.3.
const MIN_COLOR_DIFFERENCE = 12;
// Smallest difference in lightness (CIE L*, 0 to 100). The set before this one went down to 0.6.
const MIN_LIGHTNESS_DIFFERENCE = 5;

// Full loss of one cone type: Machado, Oliveira and Fernandes (2009), applied to linear RGB.
const VISION = {
  typical: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

const multiply = (matrix, vector) =>
  matrix.map((row) => row.reduce((sum, value, index) => sum + value * vector[index], 0));

function toLinearRgb(hex) {
  return [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
}

function toLab(hex, vision) {
  const seen = multiply(VISION[vision], toLinearRgb(hex)).map((c) => Math.min(1, Math.max(0, c)));
  const xyz = multiply(
    [
      [0.4124564, 0.3575761, 0.1804375],
      [0.2126729, 0.7151522, 0.072175],
      [0.0193339, 0.119192, 0.9503041],
    ],
    seen
  );
  const [x, y, z] = [xyz[0] / 0.95047, xyz[1], xyz[2] / 1.08883].map((t) =>
    t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116
  );
  return { L: 116 * y - 16, a: 500 * (x - y), b: 200 * (y - z) };
}

const radians = (degrees) => (degrees * Math.PI) / 180;

/** CIEDE2000 color difference. */
function colorDifference(first, second) {
  const meanC = (Math.hypot(first.a, first.b) + Math.hypot(second.a, second.b)) / 2;
  const g = 0.5 * (1 - Math.sqrt(meanC ** 7 / (meanC ** 7 + 25 ** 7)));
  const polar = ({ a, b }) => {
    const stretched = a * (1 + g);
    const hue = (Math.atan2(b, stretched) * 180) / Math.PI;
    return { C: Math.hypot(stretched, b), h: hue < 0 ? hue + 360 : hue };
  };
  const p1 = polar(first);
  const p2 = polar(second);
  const bothColored = p1.C * p2.C > 0;
  let dh = bothColored ? p2.h - p1.h : 0;
  if (dh > 180) dh -= 360;
  if (dh < -180) dh += 360;
  let H = p1.h + p2.h;
  if (bothColored) {
    if (Math.abs(p1.h - p2.h) > 180) H += H < 360 ? 360 : -360;
    H /= 2;
  }
  const L = (first.L + second.L) / 2;
  const C = (p1.C + p2.C) / 2;
  const t =
    1 -
    0.17 * Math.cos(radians(H - 30)) +
    0.24 * Math.cos(radians(2 * H)) +
    0.32 * Math.cos(radians(3 * H + 6)) -
    0.2 * Math.cos(radians(4 * H - 63));
  const dL = (second.L - first.L) / (1 + (0.015 * (L - 50) ** 2) / Math.sqrt(20 + (L - 50) ** 2));
  const dC = (p2.C - p1.C) / (1 + 0.045 * C);
  const dH = (2 * Math.sqrt(p1.C * p2.C) * Math.sin(radians(dh / 2))) / (1 + 0.015 * C * t);
  const rotation =
    -2 *
    Math.sqrt(C ** 7 / (C ** 7 + 25 ** 7)) *
    Math.sin(radians(60 * Math.exp(-(((H - 275) / 25) ** 2))));
  return Math.sqrt(dL ** 2 + dC ** 2 + dH ** 2 + rotation * dC * dH);
}

const PAIRS = EPISODE_ORDER.flatMap((first, index) =>
  EPISODE_ORDER.slice(index + 1).map((second) => [first, second])
);

describe("color difference formula", () => {
  it("matches published CIEDE2000 test pairs", () => {
    const difference = (first, second) =>
      colorDifference(
        { L: first[0], a: first[1], b: first[2] },
        { L: second[0], a: second[1], b: second[2] }
      );
    // Sharma, Wu and Dalal (2005), pairs 1, 17 and 25.
    expect(difference([50, 2.6772, -79.7751], [50, 0, -82.7485])).toBeCloseTo(2.0425, 3);
    expect(difference([50, 2.5, 0], [73, 25, -18])).toBeCloseTo(27.1492, 3);
    expect(difference([60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387])).toBeCloseTo(
      1.2644,
      3
    );
  });
});

describe.each(THEME_OPTIONS.flatMap(({ key }) => [[key, false], [key, true]]))(
  "episode colors on the %s theme, high contrast %s (#89)",
  (key, highContrast) => {
    const theme = highContrast ? applyHighContrast(getThemeByKey(key)) : getThemeByKey(key);
    const colors = getTimelineSvgColors(theme);
    const colorOf = (episode) => colors.episodeColor(episode, EPISODE_COLORS[episode]);
    const page = compositeColor(theme.palette.background.default, "rgb(255, 255, 255)");
    const backgrounds = [
      page,
      compositeColor(theme.palette.background.paper, page),
      compositeColor(getPatientSectionChrome(theme).surface, page),
    ];

    it("keeps every marker at 3:1 or better against the chart", () => {
      EPISODE_ORDER.forEach((episode) => {
        backgrounds.forEach((background) => {
          expect(getContrastRatio(colorOf(episode), background)).toBeGreaterThanOrEqual(
            WCAG_UI_CONTRAST
          );
        });
      });
    });

    it("keeps the dimmed text of an episode without documents at 4.5:1", () => {
      backgrounds.forEach((background) => {
        expect(getContrastRatio(theme.palette.text.secondary, background)).toBeGreaterThanOrEqual(
          WCAG_AA_TEXT_CONTRAST
        );
      });
    });

    it.each(Object.keys(VISION))("keeps any two episodes apart with %s vision", (vision) => {
      PAIRS.forEach(([first, second]) => {
        expect(
          colorDifference(toLab(colorOf(first), vision), toLab(colorOf(second), vision))
        ).toBeGreaterThanOrEqual(MIN_COLOR_DIFFERENCE);
      });
    });

    it("gives any two episodes a different lightness", () => {
      PAIRS.forEach(([first, second]) => {
        expect(
          Math.abs(toLab(colorOf(first), "typical").L - toLab(colorOf(second), "typical").L)
        ).toBeGreaterThanOrEqual(MIN_LIGHTNESS_DIFFERENCE);
      });
    });

    it("keeps Unknown from blending into the line of its row", () => {
      expect(getContrastRatio(colorOf("Unknown"), colors.axisColor)).toBeGreaterThanOrEqual(2);
    });
  }
);
