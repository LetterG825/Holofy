/**
 * Built-in High-Craft Preset Image Loader (returns raw HTMLImageElements so any aspect ratio
 * re-renders cleanly from full-resolution source images with 100% subject/lineart alignment!).
 */

function loadRawImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      const c = document.createElement('canvas');
      c.width = 1152;
      c.height = 1536;
      resolve(c);
    };
    img.src = url;
  });
}

export async function loadBuiltinPresetSources() {
  const [background, subject, lineart, imageA, imageB] = await Promise.all([
    loadRawImage('./presets/holo-background.jpg'),
    loadRawImage('./presets/holo-subject.png'),
    loadRawImage('./presets/holo-lineart.jpg'),
    loadRawImage('./presets/lent-a.jpg'),
    loadRawImage('./presets/lent-b.jpg')
  ]);

  return { background, subject, lineart, imageA, imageB };
}
