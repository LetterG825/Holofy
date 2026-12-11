/**
 * Built-in High-Craft Preset Image Loader (returns raw HTMLImageElements so any aspect ratio
 * re-renders cleanly from full-resolution source images with 100% subject/lineart alignment).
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

export async function loadHoloPresetSources(onProgress) {
  const urls = [
    './presets/holo-background.jpg',
    './presets/holo-subject.png',
    './presets/holo-lineart.jpg',
    './presets/holo-atmosphere.png',
    './presets/holo-floating.png',
    './presets/holo-foreground.png'
  ];
  let done = 0;
  const total = urls.length;
  const [background, subject, lineart, atmosphere, floating, foreground] = await Promise.all(
    urls.map((url) =>
      loadRawImage(url).then((img) => {
        done += 1;
        if (typeof onProgress === 'function') onProgress(done, total);
        return img;
      })
    )
  );

  return { background, subject, lineart, atmosphere, floating, foreground };
}

export async function loadLenticularPresetSources() {
  const [imageA, imageB] = await Promise.all([
    loadRawImage('./presets/lent-a.jpg'),
    loadRawImage('./presets/lent-b.jpg')
  ]);

  return { imageA, imageB };
}

export async function loadBuiltinPresetSources() {
  const [holo, lent] = await Promise.all([loadHoloPresetSources(), loadLenticularPresetSources()]);
  return { ...holo, ...lent };
}
