// 큰 그림을 줄이고, 비율과 대표색을 구한다.
const MAX = 1800;
export function measure(source, w, h) {
  const c = document.createElement('canvas'); c.width = c.height = 24;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(source, 0, 0, 24, 24);
  const d = x.getImageData(0, 0, 24, 24).data, bins = new Map();
  // 가장 넓은 색. 비슷한 색끼리 묶어서 센다.
  for (let i = 0; i < d.length; i += 4) { const k = (d[i] >> 5) << 6 | (d[i + 1] >> 5) << 3 | d[i + 2] >> 5, b = bins.get(k) ?? [0, 0, 0, 0]; b[0]++; b[1] += d[i]; b[2] += d[i + 1]; b[3] += d[i + 2]; bins.set(k, b); }
  const b = [...bins.values()].sort((a, b) => b[0] - a[0])[0];
  return { ratio: +(w / h).toFixed(4), tone: '#' + [1, 2, 3].map(i => Math.round(b[i] / b[0]).toString(16).padStart(2, '0')).join('') };
}
function draw(source, w, h) {
  const k = Math.min(1, MAX / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(source, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob(blob => blob ? ok({ blob, ...measure(c, w, h) }) : no(new Error('변환 실패')), 'image/jpeg', .88));
}
export async function shrink(blob) { const b = await createImageBitmap(blob); return draw(b, b.width, b.height); }
// 영상의 한 장면을 대표 이미지로 쓴다.
export async function frameOf(videoFile) {
  const v = Object.assign(document.createElement('video'), { src: URL.createObjectURL(videoFile), muted: true, playsInline: true, preload: 'auto' });
  try {
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; setTimeout(no, 15000); });
    await new Promise(ok => { v.onseeked = ok; v.currentTime = Math.min(1, v.duration / 3 || 0); setTimeout(ok, 5000); });
    return await draw(v, v.videoWidth, v.videoHeight);
  } finally { URL.revokeObjectURL(v.src); }
}
