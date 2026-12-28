// Worker: opens a picture away from the page and cuts it into strips. On the page itself, flipping a large one takes up to
// 95 ms, and uploading it whole 30 ms; a bitmap cannot be flipped later, so `ters` does it here.
// Every strip is flipped as it is cut, so the picture is opened the other way up: without the flip Firefox does not copy the
// strip but keeps the whole picture behind it, and WebGL then reads each strip from the top of that picture.
const BOY = 512, HAM = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }, CEVIR = { ...HAM, imageOrientation: 'flipY' };

// `resim`: an open picture instead of a file; `enCok`: the picture is made no wider than this; `serit`: pixels in one strip, for a
// phone, where a strip of the usual height stops the picture for 50 ms
onmessage = async ({ data: { no, yol, ters, resim, enCok, serit } }) => {
  try {
    let b = await createImageBitmap(resim ?? await (await fetch(yol)).blob(), ters ? HAM : CEVIR);
    if (enCok && b.width > enCok) { const buyuk = b; b = await createImageBitmap(buyuk, { ...HAM, resizeWidth: enCok, resizeHeight: Math.round(b.height * enCok / b.width), resizeQuality: 'high' }); buyuk.close(); }
    const boy = serit ? Math.max(64, Math.floor(serit / b.width)) : BOY;
    postMessage({ no, w: b.width, h: b.height });
    for (let y = 0; y < b.height; y += boy) {
      const h = Math.min(boy, b.height - y), parca = await createImageBitmap(b, 0, b.height - y - h, b.width, h, CEVIR);
      postMessage({ no, y, parca, son: y + boy >= b.height }, [parca]);
    }
    b.close();
  } catch (e) { postMessage({ no, hata: String(e) }); }
};
