// 압축과 base64. 계정과 기록 옮기기가 같이 쓴다.
export const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(s); };
export const un64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
export const gzip = async (text) => new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
// 작은 코드가 풀면 엄청나게 커지는 장난을 막으려고 풀면서 크기를 센다
export async function gunzip(u8, max = 8_000_000) {
  const r = new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > max) { await r.cancel(); throw new Error('기록이 너무 큽니다.'); } parts.push(value); }
  return new Blob(parts).text();
}
