// How a hero's picture moves so that they seem to stand and breathe. Heights go from 0 at the bottom to 1 at the top,
// and distances are in pixels.
export function rowMotion(height: number, time: number, pointer: number) {
  const breath = Math.sin(time * 1.55);

  return {
    // The weight shifts slowly, and the head follows the body a little later
    x: 3.6 * height ** 1.7 * Math.sin(time * 0.62 - height * 0.9) + 1.2 * height ** 3 * Math.sin(time * 1.13) + pointer * 9 * height ** 0.8,
    // The chest rises, and everything above it goes along
    y: 2.6 * breath * smooth(height / 0.55),
    // Shoulders widen with the breath
    wider: 0.005 * breath * Math.exp(-(((height - 0.45) / 0.2) ** 2))
  };
}

function smooth(value: number) {
  const at = Math.max(0, Math.min(1, value));

  return at * at * (3 - 2 * at);
}

// Where to draw a picture so that it fills a box, with what's cut off shared out like CSS object-position
export function cover(width: number, height: number, boxWidth: number, boxHeight: number, atX: number, atY: number) {
  const scale = Math.max(boxWidth / width, boxHeight / height);

  return { x: (boxWidth - width * scale) * atX, y: (boxHeight - height * scale) * atY, width: width * scale, height: height * scale };
}
