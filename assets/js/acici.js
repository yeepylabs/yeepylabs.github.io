// Worker: opens a picture away from the page and cuts it into strips. On the page itself, flipping a large one takes up to
// 95 ms, and uploading it whole 30 ms; a bitmap cannot be flipped later, so `ters` does it here.
// Every strip is flipped as it is cut, so the picture is opened the other way up: without the flip Firefox does not copy the
// strip but keeps the whole picture behind it, and WebGL then reads each strip from the top of that picture.
const BOY = 512, HAM = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }, CEVIR = { ...HAM, imageOrientation: 'flipY' };

onmessage = async ({ data: { no, yol, ters, resim } }) => { // `resim`: an open picture instead of a file
  try {
    const b = await createImageBitmap(resim ?? await (await fetch(yol)).blob(), ters ? HAM : CEVIR);
    postMessage({ no, w: b.width, h: b.height });
    for (let y = 0; y < b.height; y += BOY) {
      const h = Math.min(BOY, b.height - y), parca = await createImageBitmap(b, 0, b.height - y - h, b.width, h, CEVIR);
      postMessage({ no, y, parca, son: y + BOY >= b.height }, [parca]);
    }
    b.close();
  } catch (e) { postMessage({ no, hata: String(e) }); }
};
