// Worker: works out the three-flute end mill of FastCNC+ away from the page. On the page itself a phone stands still for 400 ms.
// Tip at the origin, pointing up; the normals are those of three.js (`computeVertexNormals`).
onmessage = ({ data: { no, R, agiz } }) => {
  const T = 288, Z = 220, tan = Math.tan(38 * Math.PI / 180) / R, m = (T + 1) * (Z + 1), P = new Float32Array((m + 1) * 3), N = new Float32Array(P.length), I = new Uint32Array(T * Z * 6 + T * 3);
  let n = 0, k = 0;
  for (let j = 0; j <= Z; j++) {
    const y = agiz * j / Z, cikis = Math.max(0, (y - agiz * 0.82) / (agiz * 0.18));
    for (let i = 0; i <= T; i++) {
      const u = (i / T * 3) % 1;
      let q = u < 0.1 ? 1 : u < 0.16 ? 1 - (u - 0.1) * 1.2 : u < 0.8 ? 0.93 - 0.4 * Math.sin(Math.min(1, (u - 0.16) / 0.5) * Math.PI / 2) ** 1.4 : 0.53 + 0.47 * ((u - 0.8) / 0.2) ** 2.2;
      q += (1 - q) * cikis * cikis;
      const a = -(i / T) * Math.PI * 2 + y * tan;
      P[n++] = Math.cos(a) * R * q; P[n++] = y; P[n++] = Math.sin(a) * R * q;
      if (i < T && j < Z) { const c = j * (T + 1) + i; I.set([c, c + T + 1, c + 1, c + 1, c + T + 1, c + T + 2], k); k += 6; }
    }
  }
  P[n + 1] = 0.25;
  for (let i = 0; i < T; i++) { I.set([m, i, i + 1], k); k += 3; }
  for (let i = 0; i < I.length; i += 3) {
    const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], ux = P[c] - P[b], uy = P[c + 1] - P[b + 1], uz = P[c + 2] - P[b + 2], vx = P[a] - P[b], vy = P[a + 1] - P[b + 1], vz = P[a + 2] - P[b + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const d of [a, b, c]) { N[d] += x; N[d + 1] += y; N[d + 2] += z; }
  }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  // every second corner both ways: a quarter of the triangles, for a picture that moves on a phone
  const A = new Uint32Array(T / 2 * (Z / 2) * 6 + T / 2 * 3), s = 2 * (T + 1); k = 0;
  for (let j = 0; j < Z; j += 2) for (let i = 0; i < T; i += 2) { const c = j * (T + 1) + i; A.set([c, c + s, c + 2, c + 2, c + s, c + s + 2], k); k += 6; }
  for (let i = 0; i < T; i += 2) { A.set([m, i, i + 2], k); k += 3; }
  postMessage({ no, P, N, I, A }, [P.buffer, N.buffer, I.buffer, A.buffer]);
};
