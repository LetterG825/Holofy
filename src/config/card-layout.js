/**
 * Dynamic Card Orientation (vertical / horizontal) & Aspect Ratio (1:1 / 2:3 / 3:4 / 9:16) Layout Calculator.
 */

const BASE_RATIOS = {
  '1:1': [1, 1],
  '2:3': [2, 3],
  '3:4': [3, 4],
  '9:16': [9, 16]
};

export function getCardLayout(orientation = 'vertical', aspect = '3:4') {
  const [rMin, rMax] = BASE_RATIOS[aspect] || BASE_RATIOS['3:4'];
  const isHoriz = orientation === 'horizontal' && aspect !== '1:1';
  const rw = isHoriz ? rMax : rMin;
  const rh = isHoriz ? rMin : rMax;

  // High-resolution crisp canvas dimensions (1280 for 1:1, longest edge 1536 otherwise)
  const maxPx = aspect === '1:1' ? 1280 : 1536;
  const scalePx = maxPx / Math.max(rw, rh);
  const canvasW = Math.round((rw * scalePx) / 8) * 8;
  const canvasH = Math.round((rh * scalePx) / 8) * 8;

  // Balanced 3D world dimensions keeping visual area consistent across aspect ratios
  const targetArea = 43.0;
  const unitScale = Math.sqrt(targetArea / (rw * rh));
  const cardW = Number((rw * unitScale).toFixed(3));
  const cardH = Number((rh * unitScale).toFixed(3));
  const radius = Number((Math.min(cardW, cardH) * 0.052).toFixed(3));

  return {
    orientation,
    aspect,
    canvasW,
    canvasH,
    cardW,
    cardH,
    radius,
    aspectRatio: cardH / cardW
  };
}
