/* Tar emot cykelturer från genvägen "Cykling till Friggan" på Pers iPhone.
   POST {nyckel, data}   Genvägen. Nyckeln kan bara lägga till turer, aldrig läsa något.
   POST {action}         Friggan, med Pers inloggning: status, nyckel (ny nyckel, den gamla slutar gälla).
   Egen kontroll av vem som ringer, därför verify_jwt = false. I databasen ligger bara nyckelns kontrollsumma. */
const env = (k: string) => Deno.env.get(k) ?? "";
const SB = env("SUPABASE_URL"), KEY = env("SUPABASE_SERVICE_ROLE_KEY");
const CORS = { "Access-Control-Allow-Origin": "https://amatorvagen.github.io", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const text = (t: string, status = 200) => new Response(t, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
const q = encodeURIComponent;

async function db(path: string, init: RequestInit = {}) {
  const r = await fetch(`${SB}/rest/v1/${path}`, { ...init, headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", ...(init.headers ?? {}) } });
  const t = await r.text();
  if (!r.ok) throw new Error(`databasen svarade ${r.status}`);
  return t ? JSON.parse(t) : null;
}
async function summa(s: string) {
  const b = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}
async function agare(req: Request): Promise<string | null> {
  const a = req.headers.get("authorization") ?? "";
  const r = await fetch(`${SB}/auth/v1/user`, { headers: { apikey: KEY, Authorization: a } });
  if (!r.ok) return null;
  const id = (await r.json())?.id;
  if (!id) return null;
  return (await db(`training_logs?owner=eq.${q(id)}&select=id&limit=1`)).length ? id : null;
}

type Bit = { s: number; e: number; km: number; lokal: string };
type Tur = [string, number, number | null, number | null, string];
const DATUM = /^\d{4}-\d\d-\d\dT\d\d:\d\d/;

/* Texten är "C", alla starttider, alla sluttider, alla kilometer, "P", alla tider, all puls. En uppgift per rad. */
export function tolka(data: string): Tur[] {
  const rader = data.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  const p = rader.indexOf("P");
  if (rader[0] !== "C" || p < 0) throw new Error("Texten ska börja med C och ha ett P");
  const c = rader.slice(1, p), h = rader.slice(p + 1), n = c.length / 3, m = h.length / 2;
  if (!Number.isInteger(n) || !Number.isInteger(m)) throw new Error("Antalet rader går inte ihop");
  const tid = (x: string) => { const t = DATUM.test(x) ? Date.parse(x) : NaN; if (isNaN(t)) throw new Error("Ett datum går inte att läsa"); return t; };
  const tal = (x: string) => { const v = parseFloat(x.replace(/\s/g, "").replace(",", ".")); if (isNaN(v)) throw new Error("Ett värde går inte att läsa"); return v; };
  const bitar: Bit[] = Array.from({ length: n }, (_, i) => ({ s: tid(c[i]), e: tid(c[n + i]), km: tal(c[2 * n + i]), lokal: c[i].slice(0, 16).replace("T", " ") })).sort((a, b) => a.s - b.s);
  const puls = Array.from({ length: m }, (_, i) => [tid(h[i]), tal(h[m + i])]);

  /* Bitar med mindre än tio minuter emellan är samma tur. Överlappande bitar (två källor) räknas en gång. */
  const turer: Bit[][] = [];
  for (const b of bitar) {
    const g = turer.at(-1), slut = g?.at(-1)?.e;
    if (g && slut !== undefined && b.s - slut < 600000) { if (slut - b.s <= 60000) g.push(b); }
    else turer.push([b]);
  }
  const sek = (b: Bit) => Math.max((b.e - b.s) / 1000, 1), kmh = (b: Bit) => b.km / sek(b) * 3600;
  const ut: Tur[] = [];
  for (const g of turer) {
    while (g.length && kmh(g[g.length - 1]) < 5) g.pop();
    while (g.length && kmh(g[0]) < 5) g.shift();
    const km = g.reduce((a, b) => a + b.km, 0);
    if (km < 0.3) continue;
    const s = g[0].s, e = g[g.length - 1].e;
    /* Bitar där cykeln mest stått stilla räknas i turens vanliga fart. Avvägt mot 130 turer hösten 2026. */
    const l = (g.some((b) => sek(b) >= 120) ? g.filter((b) => sek(b) >= 120) : g).map(kmh).sort((a, b) => a - b);
    const med = l.length % 2 ? l[(l.length - 1) / 2] : (l[l.length / 2 - 1] + l[l.length / 2]) / 2;
    const min = g.reduce((a, b) => a + (kmh(b) < STILLA * med ? b.km / med * 3600 : sek(b)), 0) / 60;
    const p = puls.filter((x) => x[0] >= s && x[0] <= e && x[1] >= 40 && x[1] <= 220).map((x) => x[1]);
    ut.push([g[0].lokal, Math.round(min * 10) / 10, Math.round(km * 100) / 100, p.length > 2 ? Math.round(p.reduce((a, b) => a + b, 0) / p.length) : null, "G"]);
  }
  return ut;
}
const STILLA = 0.4;

/* En tur som redan finns läggs inte in igen. En egen tur som blivit längre (genvägen kördes mitt i den) byts ut. */
export function slaIhop(gamla: Tur[], nya: Tur[]) {
  const ms = (t: Tur) => Date.parse(t[0].replace(" ", "T") + ":00Z");
  const slut = (t: Tur) => ms(t) + Math.max(10, Math.min(t[1], (t[2] ?? 8) / 9 * 60)) * 60000;
  const ut = [...gamla]; let antal = 0;
  for (const n of nya) {
    const i = ut.findIndex((g) => ms(n) < slut(g) && ms(g) < slut(n));
    if (i < 0) { ut.push(n); antal++; }
    else if (ut[i][4] === "G" && ((n[2] ?? 0) > (ut[i][2] ?? 0) + 0.05 || (n[3] !== null && ut[i][3] === null))) ut[i] = n;
  }
  return { rides: ut.sort((a, b) => a[0].localeCompare(b[0])), antal };
}

async function franTelefonen(nyckel: string, data: string) {
  const rad = (await db(`cykling_nyckel?hash=eq.${await summa(nyckel.trim())}&limit=1`))[0];
  if (!rad) return text("Fel nyckel. Skapa en ny i Friggan under Mer.", 401);
  let nya: Tur[];
  try { nya = tolka(data); } catch (e) { return text(`Friggan kunde inte läsa turerna: ${(e as Error).message}.`, 400); }
  const filter = `app_state?key=eq.cycling&owner=eq.${rad.owner}`;
  const nu = (await db(`${filter}&select=value`))[0];
  const gammal = nu ? JSON.parse(nu.value) : { rides: [] };
  if (!Array.isArray(gammal.rides)) throw new Error("okänt format i cycling");
  const { rides, antal } = slaIhop(gammal.rides, nya);
  if (JSON.stringify(rides) !== JSON.stringify(gammal.rides)) {
    const value = JSON.stringify({ ...gammal, rides, updated: new Date().toISOString().slice(0, 10) });
    if (nu) await db(filter, { method: "PATCH", body: JSON.stringify({ value }) });
    else await db("app_state", { method: "POST", body: JSON.stringify({ key: "cycling", value, owner: rad.owner }) });
  }
  await db(`cykling_nyckel?owner=eq.${rad.owner}`, { method: "PATCH", body: JSON.stringify({ senast: new Date().toISOString() }) });
  return text(antal ? `Friggan: ${antal} ${antal === 1 ? "ny tur" : "nya turer"}` : "Friggan: inga nya turer");
}
async function franAppen(req: Request, action: unknown) {
  const owner = await agare(req);
  if (!owner) return json({ error: "Inte inloggad" }, 401);
  if (action === "status") { const r = (await db(`cykling_nyckel?owner=eq.${owner}&select=skapad,senast`))[0]; return json({ finns: !!r, skapad: r?.skapad ?? null, senast: r?.senast ?? null }); }
  if (action === "nyckel") {
    const nyckel = [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, "0")).join("");
    await db("cykling_nyckel?on_conflict=owner", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ owner, hash: await summa(nyckel), skapad: new Date().toISOString(), senast: null }) });
    return json({ nyckel });
  }
  return json({ error: "Okänd åtgärd" }, 400);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return text("", 405);
  try {
    const kropp = await req.text();
    if (kropp.length > 3_000_000) return text("För mycket data.", 413);
    let d; try { d = JSON.parse(kropp); } catch { return text("Friggan kunde inte läsa det som skickades.", 400); }
    /* Nyckeln och turerna känns igen på innehållet, så att det inte spelar någon roll vad fälten heter i genvägen. */
    const falt = d && typeof d === "object" ? Object.values(d).filter((x): x is string => typeof x === "string").map((x) => x.trim()) : [];
    const nyckel = falt.find((x) => /^[0-9a-f]{48}$/i.test(x)), data = falt.find((x) => /^C(\s|$)/.test(x));
    if (nyckel && data) return await franTelefonen(nyckel.toLowerCase(), data);
    if (!req.headers.get("authorization")) return text(!falt.length ? "Friggan fick inga fält. Lägg till nyckel och data i genvägen." : !nyckel ? "Nyckeln saknas eller är inte hel. Kopiera den igen från Friggan." : "Turerna saknas. Fältet data ska innehålla Text från rutan med P.", 400);
    return await franAppen(req, d?.action);
  } catch (e) { console.error((e as Error).message); return json({ error: "Något gick fel" }, 500); }
});
