/**
 * Code 128B barcode encoder — pure JavaScript, no dependencies.
 * Generates a binary pattern (array of 1s and 0s) for rendering as SVG or canvas.
 */

// Code 128B character set: ASCII 32–127 maps to codes 0–95
// Each code has 6 bars/spaces, represented as a pattern of 11 modules
const PATTERNS: number[] = [
  0x6cc,
  0x66c,
  0x666,
  0x498,
  0x48c,
  0x44c,
  0x4c8,
  0x4c4,
  0x468,
  0x464, // 0-9
  0x494,
  0x448,
  0x444,
  0x4a8,
  0x4a4,
  0x492,
  0x462,
  0x434,
  0x432,
  0x41a, // 10-19
  0x58c,
  0x54c,
  0x52c,
  0x51c,
  0x5b8,
  0x5ac,
  0x59c,
  0x58a,
  0x586,
  0x54a, // 20-29
  0x546,
  0x52a,
  0x526,
  0x516,
  0x5b4,
  0x5ac,
  0x594,
  0x589,
  0x576,
  0x536, // 30-39
  0x51e,
  0x4e6,
  0x4c6,
  0x43e,
  0x7c6,
  0x766,
  0x74e,
  0x726,
  0x716,
  0x76c, // 40-49
  0x736,
  0x71e,
  0x7e4,
  0x7c4,
  0x724,
  0x714,
  0x7e2,
  0x774,
  0x734,
  0x71a, // 50-59
  0x7ea,
  0x7d6,
  0x7a6,
  0x746,
  0x794,
  0x74c,
  0x72c,
  0x71c,
  0x7b4,
  0x7ac, // 60-69
  0x79c,
  0x78a,
  0x786,
  0x7a4,
  0x794,
  0x74a,
  0x746,
  0x72a,
  0x726,
  0x716, // 70-79
  0x7b2,
  0x76a,
  0x766,
  0x752,
  0x749,
  0x732,
  0x729,
  0x719,
  0x7e8,
  0x7d4, // 80-89
  0x7ac,
  0x794,
  0x78c,
  0x784,
  0x7ba,
  0x772,
  0x762,
  0x75a,
  0x756,
  0x74a, // 90-99
  0x746,
  0x73a,
  0x736,
  0x72e,
  0x726,
  0x71e, // 100-105 (START_A, START_B, START_C, STOP)
];

const START_B = 104;
const STOP = 106;

/**
 * Encode a string into a Code 128B barcode pattern.
 * Returns an array of 1s (bar) and 0s (space), each representing one module width.
 */
export function encodeCode128B(text: string): number[] {
  const codes: number[] = [START_B];

  for (let i = 0; i < text.length; i++) {
    const charCode = text.charCodeAt(i);
    if (charCode < 32 || charCode > 127) {
      throw new Error(
        `Character '${
          text[i]
        }' (code ${charCode}) is not supported by Code 128B`,
      );
    }
    codes.push(charCode - 32);
  }

  // Calculate checksum
  let checksum = codes[0];
  for (let i = 1; i < codes.length; i++) {
    checksum += codes[i] * i;
  }
  codes.push(checksum % 103);
  codes.push(STOP);

  // Convert to binary pattern
  const pattern: number[] = [];
  for (const code of codes) {
    const bits = PATTERNS[code];
    for (let bit = 10; bit >= 0; bit--) {
      pattern.push((bits >> bit) & 1);
    }
  }
  // Terminator bar
  pattern.push(1, 1);

  return pattern;
}

/**
 * Render a barcode as an SVG string.
 * @param text The text to encode
 * @param width Total width in pixels
 * @param height Total height in pixels (includes text area)
 * @param showText Whether to show the text below the barcode
 * @param suffix Optional text appended after the barcode text (e.g. sample name)
 */
export function renderBarcodeSVG(
  text: string,
  width = 280,
  height = 80,
  showText = true,
  suffix?: string,
): string {
  const pattern = encodeCode128B(text);
  const barAreaHeight = showText ? height - 18 : height;
  const moduleWidth = width / (pattern.length + 20); // +20 for quiet zones
  const quietZone = 10 * moduleWidth;

  let bars = "";
  for (let i = 0; i < pattern.length; i++) {
    if (pattern[i] === 1) {
      const x = quietZone + i * moduleWidth;
      bars +=
        `<rect x="${x}" y="0" width="${moduleWidth}" height="${barAreaHeight}" fill="#000"/>`;
    }
  }

  const displayText = suffix ? `${text} · ${suffix}` : text;
  const textY = barAreaHeight + 14;
  const textSvg = showText
    ? `<text x="${
      width / 2
    }" y="${textY}" text-anchor="middle" font-family="'JetBrains Mono', monospace" font-size="11" fill="#000">${displayText}</text>`
    : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect x="0" y="0" width="${width}" height="${height}" fill="#fff"/>
    ${bars}
    ${textSvg}
  </svg>`;
}
