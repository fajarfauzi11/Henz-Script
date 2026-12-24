/* functions/_lib/redis.js — Perintah Redis Upstash lewat REST untuk Cloudflare Pages Functions (tanpa paket npm).
   Butuh variabel KV_REST_API_URL dan KV_REST_API_TOKEN (token tulis). Nilai disimpan sebagai string, sama seperti @upstash/redis. */

export async function redisCmd(env, cmd) {
  const base = String((env && env.KV_REST_API_URL) || '').replace(/\/+$/, '');
  const token = String((env && env.KV_REST_API_TOKEN) || '');
  if (!/^https:\/\//.test(base) || !token) throw new Error('KV_REST_API_URL / KV_REST_API_TOKEN belum diatur');
  const r = await fetch(base, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd.map(String)),
  });
  let j = null;
  try { j = await r.json(); } catch (e) { j = null; }
  if (!r.ok || !j || j.error) throw new Error('redis ' + String(cmd[0] || '') + ' HTTP ' + r.status + (j && j.error ? ' ' + String(j.error).slice(0, 80) : ''));
  return j.result;
}

/* Beberapa perintah dalam satu permintaan HTTP (endpoint /pipeline Upstash). Hasil: array nilai sesuai urutan; melempar error bila salah satunya gagal. */
export async function redisPipe(env, cmds) {
  const base = String((env && env.KV_REST_API_URL) || '').replace(/\/+$/, '');
  const token = String((env && env.KV_REST_API_TOKEN) || '');
  if (!/^https:\/\//.test(base) || !token) throw new Error('KV_REST_API_URL / KV_REST_API_TOKEN belum diatur');
  if (!cmds.length) return [];
  const r = await fetch(base + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds.map((c) => c.map(String))),
  });
  let j = null;
  try { j = await r.json(); } catch (e) { j = null; }
  if (!r.ok || !Array.isArray(j) || j.length !== cmds.length) throw new Error('redis pipeline HTTP ' + r.status);
  return j.map((x, i) => {
    if (!x || x.error) throw new Error('redis ' + String(cmds[i][0]) + ': ' + String((x && x.error) || 'tanpa hasil').slice(0, 80));
    return x.result;
  });
}
