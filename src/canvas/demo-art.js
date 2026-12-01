/**
 * Built-in High-Craft Preset Asset Loader (loads 1024x1536 preset textures from /presets/).
 */

const W = 1024;
const H = 1536;

function createFallbackCanvas(fill = '#0c1220') {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  if (fill === 'transparent') ctx.clearRect(0, 0, W, H);
  else {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, W, H);
  }
  return c;
}

function loadImageToCanvas(url, fill = '#0c1220') {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const ctx = c.getContext('2d');
      if (fill === 'transparent') ctx.clearRect(0, 0, W, H);
      else {
        ctx.fillStyle = fill;
        ctx.fillRect(0, 0, W, H);
      }
      ctx.drawImage(img, 0, 0, W, H);
      resolve(c);
    };
    img.onerror = () => resolve(createFallbackCanvas(fill));
    img.src = url;
  });
}

export async function loadBuiltinPresetAssets() {
  const [background, subject, lineart, imageA, imageB] = await Promise.all([
    loadImageToCanvas('./presets/holo-background.jpg', '#0c1220'),
    loadImageToCanvas('./presets/holo-subject.png', 'transparent'),
    loadImageToCanvas('./presets/holo-lineart.jpg', '#ffffff'),
    loadImageToCanvas('./presets/lent-a.jpg', '#0c1220'),
    loadImageToCanvas('./presets/lent-b.jpg', '#0c1220')
  ]);

  return {
    holo: { background, subject, lineart },
    lent: { imageA, imageB }
  };
}
