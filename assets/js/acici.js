// Worker: opens pictures away from the page, a few at the same time. Behind the opening screen (`tam`) the page gets a picture whole.
// Later it gets strips: on the page itself, flipping a large one takes up to 95 ms, and uploading it whole 30 ms.
// Every strip is flipped as it is cut, so the picture is opened the other way up: without the flip Firefox does not copy the
// strip but keeps the whole picture behind it, and WebGL then reads each strip from the top of that picture.
const BOY = 512, HAM = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }, CEVIR = { ...HAM, imageOrientation: 'flipY' };
const EN_COK = 8; // so many pictures are open at the same time, on their way to the card included: more would only fill the memory
let tam = false, acik = 0; const bekleyen = [];
const yer = () => (acik < EN_COK ? (acik++, null) : new Promise((ok) => bekleyen.push(ok)));
const birak = () => { if (bekleyen.length) bekleyen.shift()(); else acik--; };

// `kaynak`: an address or the file itself; `serit`: pixels in one strip, for a phone, where a strip of the usual height stops the
// picture for 50 ms; `bitti`: the page has handed a picture to the card
onmessage = async ({ data: d }) => {
  if ('tam' in d) { tam = d.tam; return; } if ('bitti' in d) { birak(); return; }
  const { no, kaynak, ters, once, serit } = d; let tutulan = false;
  try {
    const dosya = typeof kaynak === 'string' ? await fetch(kaynak, { priority: once ? 'high' : 'low' }).then((c) => { if (!c.ok) throw new Error(c.status); return c.blob(); }) : kaynak;
    await yer(); tutulan = true; const butun = tam, b = await createImageBitmap(dosya, ters === butun ? CEVIR : HAM);
    if (butun) { postMessage({ no, w: b.width, h: b.height, parca: b, son: true }, [b]); return; }
    const boy = serit ? Math.max(64, Math.floor(serit / b.width)) : BOY;
    postMessage({ no, w: b.width, h: b.height });
    for (let y = 0; y < b.height; y += boy) {
      const h = Math.min(boy, b.height - y), parca = await createImageBitmap(b, 0, b.height - y - h, b.width, h, CEVIR);
      postMessage({ no, y, parca, son: y + boy >= b.height }, [parca]);
    }
    b.close();
  } catch (e) { if (tutulan) birak(); postMessage({ no, hata: String(e) }); }
};
