// Where the trial is shown, only text, pictures and sounds are handed out for certain: a body or a movement is a download there, and does not come.
// Once built, these files are written as text (tools/essai_trim.mjs) and read back here. While one works on the page, nothing changes.
const RAW = /\.(glb|bin)$/, ask = globalThis.fetch;
const bytes = (text) => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(text); const s = atob(text), b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i); return b; };
if (import.meta.env?.PROD) globalThis.fetch = async (what, how) => {
  const url = typeof what === 'string' ? what : what.url || String(what); if (!RAW.test(url)) return ask(what, how);
  const r = await ask(`${url}.json`, how); if (!r.ok) return r; const b = bytes((await r.json()).base64);
  return new Response(b, { status: 200, headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': b.length } });
};
