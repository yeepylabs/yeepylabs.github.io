// Worker: opens a picture away from the page and cuts it into strips. On the page itself, flipping a large one takes up to
// 95 ms, and uploading it whole 30 ms; a bitmap cannot be flipped later, so `ters` does it here.
const BOY = 512, HAM = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };

onmessage = async ({ data: { no, yol, ters } }) => {
  try {
    const b = await createImageBitmap(await (await fetch(yol)).blob(), { ...HAM, ...(ters && { imageOrientation: 'flipY' }) });
    postMessage({ no, w: b.width, h: b.height });
    for (let y = 0; y < b.height; y += BOY) {
      const parca = await createImageBitmap(b, 0, y, b.width, Math.min(BOY, b.height - y), HAM);
      postMessage({ no, y, parca, son: y + BOY >= b.height }, [parca]);
    }
    b.close();
  } catch (e) { postMessage({ no, hata: String(e) }); }
};
