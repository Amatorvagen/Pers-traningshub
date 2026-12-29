/* Friggans koppling till Polar AccessLink. En funktion, tre ingångar:
   GET  ?code&state          Polar skickar tillbaka Per hit efter inloggningen (redirect URL i Polars klient).
   POST Polar-Webhook-Event  Polar säger till när ett pass är uppladdat. Signaturen kontrolleras.
   POST {action}             Friggan, med Pers inloggning: start, status, sync, disconnect.
   Funktionen gör sin egen kontroll av vem som ringer och driftsätts därför med verify_jwt = false.
   Hemligheter: POLAR_CLIENT_ID och POLAR_CLIENT_SECRET ligger i Supabase, aldrig i repot. */
const env = (k: string) => Deno.env.get(k) ?? "";
const SB = env("SUPABASE_URL"), KEY = env("SUPABASE_SERVICE_ROLE_KEY");
const APP = "https://amatorvagen.github.io/Pers-traningshub/";
const ORIGIN = "https://amatorvagen.github.io";
const SELF = `${SB}/functions/v1/polar-callback`;
const API = "https://www.polaraccesslink.com/v3";
const CORS = { "Access-Control-Allow-Origin": ORIGIN, "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const basic = () => "Basic " + btoa(`${env("POLAR_CLIENT_ID")}:${env("POLAR_CLIENT_SECRET")}`);
const q = encodeURIComponent;

type Rad = { owner: string; polar_user: string | null; token: string | null; webhook_secret: string | null; webhook_id: string | null; state_at: string | null; connected_at: string | null; synced_at: string | null; last_error: string | null };

async function db(path: string, init: RequestInit = {}) {
  const r = await fetch(`${SB}/rest/v1/${path}`, { ...init, headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", ...(init.headers ?? {}) } });
  const t = await r.text();
  if (!r.ok) throw new Error(`databasen svarade ${r.status}`);
  return t ? JSON.parse(t) : null;
}
const hitta = async (filter: string): Promise<Rad | null> => (await db(`polar_auth?${filter}&limit=1`))[0] ?? null;
const uppdatera = (owner: string, d: Record<string, unknown>) => db(`polar_auth?owner=eq.${owner}`, { method: "PATCH", body: JSON.stringify(d) });

/* Bara den som äger träningsloggen får styra kopplingen. */
async function agare(req: Request): Promise<string | null> {
  const a = req.headers.get("authorization") ?? "";
  if (!/^Bearer .+/.test(a)) return null;
  const r = await fetch(`${SB}/auth/v1/user`, { headers: { apikey: KEY, Authorization: a } });
  if (!r.ok) return null;
  const id = (await r.json())?.id;
  if (!id) return null;
  return (await db(`training_logs?owner=eq.${q(id)}&select=id&limit=1`)).length ? id : null;
}

/* Fältnamnen skrivs med understreck eller bindestreck beroende på version av Polars API. */
// deno-lint-ignore no-explicit-any
const falt = (o: any, n: string) => o?.[n] ?? o?.[n.replaceAll("_", "-")];

async function textUr(r: Response) {
  const b = new Uint8Array(await r.arrayBuffer());
  if (b[0] !== 0x1f || b[1] !== 0x8b) return new TextDecoder().decode(b);
  return await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
}
function urTcx(x: string): [number, number][] {
  const ut: [number, number][] = [];
  for (const m of x.matchAll(/<(?:\w+:)?Trackpoint[\s>][\s\S]*?<\/(?:\w+:)?Trackpoint>/g)) {
    const t = m[0].match(/<(?:\w+:)?Time>([^<]+)</), h = m[0].match(/<(?:\w+:)?HeartRateBpm[^>]*>[\s\S]*?<(?:\w+:)?Value>\s*(\d+)/);
    if (!t || !h) continue;
    const ms = Date.parse(t[1]), b = Number(h[1]);
    if (!isNaN(ms) && b >= 25 && b <= 240) ut.push([ms, b]);
  }
  return ut.sort((a, b) => a[0] - b[0]);
}
// deno-lint-ignore no-explicit-any
function urSamples(e: any, startMs: number): [number, number][] {
  // deno-lint-ignore no-explicit-any
  const s = (e.samples ?? []).find((x: any) => String(falt(x, "sample_type")) === "0");
  if (!s) return [];
  const steg = Number(falt(s, "recording_rate")) || 1;
  return String(s.data).split(",").map((v, i) => [startMs + i * steg * 1000, Number(v)] as [number, number]).filter((p) => p[1] >= 25 && p[1] <= 240);
}

async function hamtaPass(rad: Rad, id: string) {
  const h = { Authorization: `Bearer ${rad.token}` };
  const r = await fetch(`${API}/exercises/${q(id)}?samples=true`, { headers: { ...h, Accept: "application/json" } });
  if (!r.ok) throw new Error(`Polar svarade ${r.status} för ett pass`);
  const e = await r.json();
  const start = String(falt(e, "start_time")), off = Number(falt(e, "start_time_utc_offset") ?? 0);
  const startMs = Date.parse(start.slice(0, 19) + "Z") - off * 60000;
  let p: [number, number][] = [];
  const x = await fetch(`${API}/exercises/${q(id)}/tcx`, { headers: { ...h, Accept: "application/vnd.garmin.tcx+xml" } });
  if (x.status === 200) p = urTcx(await textUr(x)); else await x.body?.cancel();
  if (p.length < 30) p = urSamples(e, startMs);
  const bas = p.length ? p[0][0] : startMs;
  await db("polar_pass?on_conflict=id", {
    method: "POST", headers: { Prefer: "resolution=ignore-duplicates" },
    body: JSON.stringify({ id, owner: rad.owner, date: start.slice(0, 10), start_ms: bas, sport: e.sport ?? null, samples: p.map(([ms, b]) => [Math.round((ms - bas) / 1000), b]), dismissed: p.length < 30 }),
  });
}
async function synka(rad: Rad) {
  const r = await fetch(`${API}/exercises`, { headers: { Authorization: `Bearer ${rad.token}`, Accept: "application/json" } });
  if (r.status === 401 || r.status === 403) throw new Error("Polar släpper inte in Friggan längre. Anslut igen.");
  if (r.status !== 200 && r.status !== 204) throw new Error(`Polar svarade ${r.status}`);
  // deno-lint-ignore no-explicit-any
  const lista: any[] = r.status === 204 ? [] : await r.json();
  const har = new Set((await db(`polar_pass?owner=eq.${rad.owner}&select=id`)).map((x: { id: string }) => x.id));
  let nya = 0;
  for (const e of lista) if (!har.has(String(e.id))) { await hamtaPass(rad, String(e.id)); nya++; }
  await uppdatera(rad.owner, { synced_at: new Date().toISOString(), last_error: null });
  return nya;
}

async function webbhook(owner: string) {
  const h = { Authorization: basic(), "Content-Type": "application/json", Accept: "application/json" };
  const g = await fetch(`${API}/webhooks`, { headers: h });
  if (g.status === 200) for (const w of (await g.json())?.data ?? []) { const d = await fetch(`${API}/webhooks/${q(w.id)}`, { method: "DELETE", headers: h }); await d.body?.cancel(); }
  else await g.body?.cancel();
  const r = await fetch(`${API}/webhooks`, { method: "POST", headers: h, body: JSON.stringify({ events: ["EXERCISE"], url: SELF }) });
  if (!r.ok) throw new Error(`webbhooken fick ${r.status}`);
  const d = (await r.json())?.data ?? {};
  await uppdatera(owner, { webhook_secret: d.signature_secret_key, webhook_id: d.id });
}

const tillAppen = (svar: string) => new Response(null, { status: 302, headers: { Location: `${APP}?polar=${svar}` } });
async function tillbaka(u: URL) {
  const state = u.searchParams.get("state") ?? "", code = u.searchParams.get("code") ?? "";
  if (!/^[0-9a-f-]{36}$/.test(state)) return tillAppen("fel");
  const rad = await hitta(`state=eq.${state}`);
  if (!rad || !rad.state_at || Date.now() - Date.parse(rad.state_at) > 15 * 60000) return tillAppen("fel");
  await uppdatera(rad.owner, { state: null, state_at: null });
  if (!code) return tillAppen("nej");
  try {
    const r = await fetch("https://polarremote.com/v2/oauth2/token", {
      method: "POST", headers: { Authorization: basic(), "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: SELF }),
    });
    if (!r.ok) throw new Error(`inloggningen hos Polar fick ${r.status}`);
    const t = await r.json();
    const reg = await fetch(`${API}/users`, { method: "POST", headers: { Authorization: `Bearer ${t.access_token}`, "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ "member-id": `friggan-${rad.owner}` }) });
    await reg.body?.cancel();
    if (!reg.ok && reg.status !== 409) throw new Error(reg.status === 403 ? "Polar vill att du godkänner villkoren på flow.polar.com först" : `Polar svarade ${reg.status} vid registreringen`);
    await uppdatera(rad.owner, { token: t.access_token, polar_user: String(t.x_user_id), connected_at: new Date().toISOString(), last_error: null });
    /* Utan webbhook hämtas passen ändå när appen öppnas, så ett fel här stoppar inte anslutningen. */
    try { await webbhook(rad.owner); } catch (e) { await uppdatera(rad.owner, { last_error: (e as Error).message }); }
    return tillAppen("ok");
  } catch (e) {
    await uppdatera(rad.owner, { last_error: (e as Error).message });
    return tillAppen("fel");
  }
}

async function franPolar(req: Request) {
  const kropp = await req.text();
  if (kropp.length > 10000) return json({}, 413);
  if (req.headers.get("polar-webhook-event") === "PING") return json({});
  let d; try { d = JSON.parse(kropp); } catch { return json({}, 400); }
  const rad = d?.user_id != null ? await hitta(`polar_user=eq.${q(String(d.user_id))}`) : null;
  if (!rad?.webhook_secret || !rad.token) return json({}, 401);
  const sig = (req.headers.get("polar-webhook-signature") ?? "").toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(sig)) return json({}, 401);
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(rad.webhook_secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const bytes = new Uint8Array(sig.match(/../g)!.map((x) => parseInt(x, 16)));
  if (!(await crypto.subtle.verify("HMAC", k, bytes, new TextEncoder().encode(kropp)))) return json({}, 401);
  if (d.event === "EXERCISE" && d.entity_id) {
    try { await hamtaPass(rad, String(d.entity_id)); await uppdatera(rad.owner, { synced_at: new Date().toISOString(), last_error: null }); }
    catch (e) { await uppdatera(rad.owner, { last_error: (e as Error).message }); }
  }
  return json({});
}

async function franAppen(req: Request) {
  const owner = await agare(req);
  if (!owner) return json({ error: "Inte inloggad" }, 401);
  const { action } = await req.json().catch(() => ({ action: "" }));
  const rad = await hitta(`owner=eq.${owner}`);
  if (action === "status") return json({ ready: !!(env("POLAR_CLIENT_ID") && env("POLAR_CLIENT_SECRET")), connected: !!rad?.token, syncedAt: rad?.synced_at ?? null, live: !!rad?.webhook_id, error: rad?.last_error ?? null });
  if (action === "start") {
    if (!env("POLAR_CLIENT_ID") || !env("POLAR_CLIENT_SECRET")) return json({ error: "Nyckeln till Polar saknas i Supabase" }, 400);
    const state = crypto.randomUUID();
    await db("polar_auth?on_conflict=owner", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ owner, state, state_at: new Date().toISOString() }) });
    return json({ url: "https://flow.polar.com/oauth2/authorization?" + new URLSearchParams({ response_type: "code", client_id: env("POLAR_CLIENT_ID"), redirect_uri: SELF, scope: "accesslink.read_all", state }) });
  }
  if (!rad?.token) return json({ error: "Polar är inte anslutet" }, 400);
  if (action === "sync") {
    try { return json({ nya: await synka(rad) }); }
    catch (e) { await uppdatera(owner, { last_error: (e as Error).message }); return json({ error: (e as Error).message }, 502); }
  }
  if (action === "disconnect") {
    if (rad.webhook_id) { const d = await fetch(`${API}/webhooks/${q(rad.webhook_id)}`, { method: "DELETE", headers: { Authorization: basic() } }); await d.body?.cancel(); }
    const d = await fetch(`${API}/users/${q(rad.polar_user ?? "")}`, { method: "DELETE", headers: { Authorization: `Bearer ${rad.token}` } }); await d.body?.cancel();
    await db(`polar_auth?owner=eq.${owner}`, { method: "DELETE" });
    return json({});
  }
  return json({ error: "Okänd åtgärd" }, 400);
}

Deno.serve(async (req) => {
  try {
    if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
    if (req.method === "GET") return await tillbaka(new URL(req.url));
    if (req.method !== "POST") return json({}, 405);
    return req.headers.has("polar-webhook-event") ? await franPolar(req) : await franAppen(req);
  } catch (e) {
    console.error((e as Error).message);
    return req.method === "GET" ? tillAppen("fel") : json({ error: "Något gick fel" }, 500);
  }
});
