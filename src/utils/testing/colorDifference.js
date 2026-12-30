// Color difference as people see it, also with color blindness. Used by tests only.

// Full loss of one cone type: Machado, Oliveira and Fernandes (2009), applied to linear RGB.
export const VISION = {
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

/** CIE Lab of a hex color as seen with a kind of vision named in VISION. */
export function toLab(hex, vision) {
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
export function colorDifference(first, second) {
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
