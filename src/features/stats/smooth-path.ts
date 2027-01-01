type Point = [x: number, y: number];

// A curve through every point that never goes past them, so it can't show a higher or lower value than there was
export function smoothPath(points: Point[]): string {
  const slopes = points.slice(1).map(([x, y], i) => (y - points[i][1]) / (x - points[i][0]));
  const lean = points.map((_, i) => {
    const [before = 0, after = 0] = [slopes[i - 1], slopes[i]];

    // Flat at both ends, at peaks and in dips
    return before * after > 0 ? 2 * before * after / (before + after) : 0;
  });

  return points.map(([x, y], i) => {
    if (!i) {
      return `M${x} ${y}`;
    }

    const [fromX, fromY] = points[i - 1];
    const third = (x - fromX) / 3;

    return `C${fromX + third} ${fromY + lean[i - 1] * third} ${x - third} ${y - lean[i] * third} ${x} ${y}`;
  }).join('');
}
