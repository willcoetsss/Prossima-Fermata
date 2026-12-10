// Pruebas de la fase 0: guardado y sincronización. Base de datos de la cuenta simulada en Node,
// compartida entre «dispositivos» (contextos de navegador con su propio almacenamiento).
const { chromium } = require("playwright");
const URL = "file:///home/claude/pf/index.html";
const UID = "u_test";
const store = new Map();            // path -> {data, version}
const net = {down: false};          // simula caída de la base de datos
const log = [];
const ok = (cond, msg) => { log.push((cond ? "✔ " : "✘ ") + msg); if (!cond) process.exitCode = 1; };

function legacyState() {
  const srs = {}; for (let i = 0; i < 42; i++) srs["w:" + i] = {e: 2.5, i: 1, r: 1, l: 0, d: 20742};
  const units = {}; for (let i = 1; i <= 29; i++) units["u" + i] = {s: {}};
  for (let i = 1; i <= 6; i++) units["u" + i] = {s: {vocab: 1, theory: 1, practice: 1, talk: 1, exam: 1}, done: 1, best: 0};
  units.u7 = {s: {vocab: 1, theory: 1}};
  return {v: 1, updatedAt: 1792100738700, onboarded: true, settings: {name: "Dani", gender: "o", newPerDay: 8, goal: 60, rate: 0.95, autoSpeak: true, unlockAll: false, sound: true, textSize: 1, theme: "auto"},
    srs, units, grammar: {"a2-1": {read: 1, best: 1, m: 1}}, dialogs: {}, xp: 135, days: {"2026-10-15": 135}, errors: {"gx:a2-1:5": {n: 1, d: 20741, t: "Parlo ___", s: "Parlo agli"}},
    custom: [], stats: {mc: [24, 24]}, tstat: {}, wl: {"2026-10-15": 41}, storie: {}, vstat: {t: {}, p: {}, v: {}}, vpref: null, placed: null, newToday: {d: "2026-10-15", n: 8}};
}
const P = k => `data/users/${UID}/${k}`;
const cloud = () => {
  const p = store.get(P("p2")), s = store.get(P("s2"));
  const st = p ? JSON.parse(p.data.json) : null; if (st && s) st.srs = JSON.parse(s.data.json);
  return st;
};
const done = st => Object.entries(st.units || {}).filter(([, u]) => u && u.done).map(([k]) => k).sort((a, b) => +a.slice(1) - +b.slice(1));

const MOCK = `(() => {
  const subs = [];
  const snap = (id, r) => ({id, exists: !!r, data: () => r ? JSON.parse(JSON.stringify(r)) : undefined, metadata: {fromCache: false, hasPendingWrites: false}});
  const doc = path => ({id: path.split("/").pop(), path,
    get: async () => { const r = await window.__dbGet(path); if (r && r.err) throw {code: r.err}; return snap(path.split("/").pop(), r); },
    set: async data => { const r = await window.__dbSet(path, JSON.parse(JSON.stringify(data))); if (r && r.err) throw {code: r.err}; },
    update: async data => { const r = await window.__dbSet(path, data, true); if (r && r.err) throw {code: r.err}; },
    delete: async () => { const r = await window.__dbDel(path); if (r && r.err) throw {code: r.err}; },
    onSnapshot: (next, error) => { let last = "\\u0000", dead = false;
      const tick = async () => { if (dead) return; const r = await window.__dbGet(path); if (!(r && r.err)) { const j = JSON.stringify(r); if (j !== last) { last = j; next(snap(path.split("/").pop(), r)); } } setTimeout(tick, 250); };
      tick(); return () => { dead = true; }; },
  });
  const coll = path => ({path, doc: id => doc(path + "/" + id),
    where: (f, op, v) => ({get: async () => { const r = await window.__dbQuery(path, f, v); if (r && r.err) throw {code: r.err}; return {docs: r.map(x => snap(x.id, x.data)), size: r.length, empty: !r.length}; }})});
  const db = {doc, collection: coll};
  const user = {id: async () => "${UID}", isOwner: async () => true};
  window.claude = {use: async name => name === "db" ? db : name === "user" ? user : null};
})();`;

async function device(browser, name, opts = {}) {
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}});
  const errs = [];
  await ctx.exposeFunction("__dbGet", path => net.down ? {err: "unavailable"} : (store.has(path) ? store.get(path).data : null));
  await ctx.exposeFunction("__dbSet", (path, data, merge) => { if (net.down) return {err: "unavailable"}; const old = store.get(path); store.set(path, {data: merge && old ? Object.assign({}, old.data, data) : data, version: (old ? old.version : 0) + 1}); return null; });
  await ctx.exposeFunction("__dbDel", path => { if (net.down) return {err: "unavailable"}; store.delete(path); return null; });
  await ctx.exposeFunction("__dbQuery", (col, f, v) => net.down ? {err: "unavailable"} : [...store.entries()].filter(([k, x]) => k.startsWith(col + "/") && k.split("/").length === col.split("/").length + 1 && x.data[f] === v).map(([k, x]) => ({id: k.split("/").pop(), data: x.data})));
  if (!opts.github) await ctx.addInitScript(MOCK);
  const open = async () => { const page = await ctx.newPage(); page.on("pageerror", e => errs.push(name + ": " + e.message)); await page.goto(URL); await page.waitForTimeout(400); return page; };
  return {ctx, open, errs, name};
}
const wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (fn, ms = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await wait(150); } return false; };
const status = page => page.evaluate(() => syncInfo().t);
// Progreso simulado: completar una parada, repasar tarjetas, ganar XP (como lo haría la app)
const work = (page, unit, keys, xp) => page.evaluate(([unit, keys, xp]) => { const u = UNITS.find(x => x.id === unit); if (u) completeUnit(u, 0); keys.forEach(k => grade(k, 2)); addXP(xp); save(); }, [unit, keys, xp]);

(async () => {
  const browser = await chromium.launch();
  store.set(P("progress"), {data: {json: JSON.stringify(legacyState()), updatedAt: 1792100738700, v: 1}, version: 9});
  const legacyBefore = JSON.stringify(store.get(P("progress")));

  // 0. Propiedades de la fusión (en el propio código de la app)
  {
    const d = await device(browser, "props"); const pg = await d.open();
    const r = await pg.evaluate(() => {
      const rnd = n => Math.floor(Math.random() * n);
      const mk = () => { const s = fresh(); s.updatedAt = rnd(1e6); s.onboarded = !!rnd(2); s.xp = 0;
        for (let i = 0; i < 30; i++) { const k = "w:" + rnd(40); s.srs[k] = {e: 2.5, i: rnd(9), r: rnd(5), l: rnd(2), d: 20000 + rnd(50), t: rnd(3) ? rnd(1e6) : undefined}; }
        for (let i = 0; i < 8; i++) { const u = "u" + (1 + rnd(29)); s.units[u] = {s: {vocab: rnd(2), exam: rnd(2)}, done: rnd(2), best: rnd(100)}; }
        for (let i = 0; i < 5; i++) { const d = "2026-1" + rnd(2) + "-1" + rnd(9); s.days[d] = rnd(80); }
        s.xp = Object.values(s.days).reduce((a, b) => a + b, 0);
        for (let i = 0; i < 4; i++) s.errors["e" + rnd(9)] = {n: 1 + rnd(3), d: 20000 + rnd(9), ts: rnd(1e6), t: "x", s: "y"};
        for (let i = 0; i < 3; i++) s.custom.push({id: "k" + rnd(6), it: "p" + rnd(9), es: "q", at: rnd(1e6)});
        if (rnd(2)) s.customDel["k" + rnd(6)] = rnd(1e6);
        s.settings.name = "n" + rnd(9); return s; };
      let comm = 0, idem = 0, assoc = 0, mono = 0; const N = 300;
      for (let i = 0; i < N; i++) {
        const a = mk(), b = mk(), c = mk();
        const ab = mergeState(a, b), ba = mergeState(b, a);
        if (JSON.stringify(ab) === JSON.stringify(ba)) comm++;
        if (JSON.stringify(mergeState(ab, ab)) === JSON.stringify(ab) && JSON.stringify(mergeState(ab, a)) === JSON.stringify(ab)) idem++;
        if (JSON.stringify(mergeState(mergeState(a, b), c)) === JSON.stringify(mergeState(a, mergeState(b, c)))) assoc++;
        const okU = Object.keys(a.units).every(u => !a.units[u].done || ab.units[u].done) && Object.keys(a.srs).every(k => ab.srs[k]) && ab.xp >= a.xp && ab.xp >= b.xp;
        if (okU) mono++;
      }
      // epoch: un estado restaurado (epoch mayor) gana entero
      const old = mk(), rest = fresh(); rest.epoch = 5; rest.xp = 3;
      const ep = mergeState(old, rest).xp === 3 && mergeState(rest, old).xp === 3;
      return {N, comm, idem, assoc, mono, ep};
    });
    ok(r.comm === r.N, `Fusión conmutativa (da igual el orden de los dispositivos): ${r.comm}/${r.N}`);
    ok(r.idem === r.N, `Fusión idempotente (repetirla no cambia nada): ${r.idem}/${r.N}`);
    ok(r.assoc === r.N, `Fusión asociativa (da igual cómo se agrupen tres dispositivos): ${r.assoc}/${r.N}`);
    ok(r.mono === r.N, `Fusión sin pérdidas (nada completado se desmarca, ninguna tarjeta desaparece, la XP no baja): ${r.mono}/${r.N}`);
    ok(r.ep, "Restaurar una copia (epoch mayor) gana entero a lo anterior");
    await d.ctx.close(); store.delete(P("p2")); store.delete(P("s2"));
    for (const k of [...store.keys()]) if (k.includes("/bk")) store.delete(k);
  }

  // 1. Estreno de la versión nueva: el progreso de la nube (antiguo) llega y se pasa al formato nuevo
  const A = await device(browser, "A"); let a = await A.open();
  ok(await until(async () => (await status(a)).startsWith("Guardado en tu cuenta")), "1. Dispositivo A conecta con la cuenta: «" + await status(a) + "»");
  await until(() => !!cloud());
  let c = cloud();
  ok(c && c.xp >= 135 && done(c).join() === "u1,u2,u3,u4,u5,u6" && Object.keys(c.srs).length === 42, `1. Estreno: la nube conserva el progreso actual (XP ${c && c.xp}, paradas ${c && done(c).join(" ")}, ${c && Object.keys(c.srs).length} tarjetas)`);
  ok(JSON.stringify(store.get(P("progress"))) === legacyBefore, "1. El documento antiguo de la nube queda intacto (copia permanente)");
  ok(await until(() => [...store.keys()].some(k => k.includes("/bk-"))), "1. Se crea la copia de seguridad del día en la cuenta");
  const onToday = await a.evaluate(() => S.onboarded && VIEW.name === "today" && !$("#main").textContent.includes("¿En qué parada te subes?"));
  ok(onToday, "1. No vuelve a salir la bienvenida: entra directamente con tu progreso");

  // 2. Dos dispositivos que se alternan
  await work(a, "u7", ["w:100", "w:101"], 20);
  await until(() => cloud() && cloud().units.u7 && cloud().units.u7.done);
  const B = await device(browser, "B"); let b = await B.open();
  ok(await until(async () => (await b.evaluate(() => S.units.u7 && S.units.u7.done)) === 1), "2. B ve la parada 7 que acabas de hacer en A");
  await work(b, "u8", ["w:200"], 15);
  await until(() => cloud() && cloud().units.u8 && cloud().units.u8.done);
  await a.reload(); await wait(400);
  ok(await until(async () => (await a.evaluate(() => !!(S.units.u8 && S.units.u8.done && S.srs["w:200"] && S.srs["w:101"])))), "2. Al volver a A, ve lo hecho en B y conserva lo suyo");
  // a la vez, sin recargar
  await Promise.all([work(a, "u9", ["w:300"], 5), work(b, "u10", ["w:400"], 5)]);
  ok(await until(() => { const x = cloud(); return x && x.units.u9 && x.units.u9.done && x.units.u10 && x.units.u10.done && x.srs["w:300"] && x.srs["w:400"]; }, 10000), "2. Cambios a la vez en A y B: la nube acaba con los dos");
  ok(await until(async () => (await a.evaluate(() => !!(S.units.u10 && S.units.u10.done))) && (await b.evaluate(() => !!(S.units.u9 && S.units.u9.done))), 10000), "2. A y B se ven mutuamente sin recargar");

  // 3. Dispositivo nuevo
  const C = await device(browser, "C"); let cpg = await C.open();
  ok(await until(async () => (await cpg.evaluate(() => Object.values(S.units).filter(u => u.done).length)) === 10), "3. Un dispositivo nuevo recibe las 10 paradas completadas");

  // 4. Datos locales borrados
  await cpg.evaluate(() => localStorage.clear()); await cpg.reload(); await wait(300);
  ok(await until(async () => (await cpg.evaluate(() => Object.values(S.units).filter(u => u.done).length)) === 10), "4. Tras borrar los datos del navegador, el progreso vuelve desde la cuenta");
  ok(done(cloud()).length === 10, "4. La nube no pierde nada al abrir un dispositivo vacío");

  // 5. Sin conexión y vuelta
  net.down = true; await A.ctx.setOffline(true);
  await work(a, "u11", ["w:500"], 7);
  await wait(500);
  const st5 = await status(a);
  ok(/Sin conexión/.test(st5), "5. Sin conexión, la app lo dice: «" + st5 + "»");
  ok(!(cloud().units.u11 && cloud().units.u11.done), "5. (La nube aún no lo tiene, como es lógico)");
  ok(await a.evaluate(() => JSON.parse(localStorage.getItem("prossima-fermata-v1")).units.u11.done === 1), "5. Mientras tanto queda guardado en el dispositivo");
  net.down = false; await A.ctx.setOffline(false);
  ok(await until(() => cloud().units.u11 && cloud().units.u11.done, 12000), "5. Al volver la conexión, se sube solo");

  // 6. Cerrar a mitad de un ejercicio (respuestas reales en la interfaz)
  await a.evaluate(() => { startStudy("block", 3, "flip"); });
  await a.waitForTimeout(300);
  let answered = 0;
  for (let i = 0; i < 4; i++) {
    const flip = await a.$('[data-a="flipShow"]'); if (flip) { await flip.click(); await a.waitForTimeout(120); }
    const g = await a.$('[data-a="flipGrade"][data-v="2"]'); if (g) { await g.click(); answered++; await a.waitForTimeout(150); }
  }
  const keys6 = await a.evaluate(() => Object.keys(S.srs).filter(k => /^w:1(5\d|6\d|7\d|8\d|9\d)$/.test(k)));
  await a.close({runBeforeUnload: true});
  await wait(1500);
  const inCloud = keys6.filter(k => cloud().srs[k]).length;
  ok(answered >= 3 && keys6.length >= 3, `6. Respondidas ${answered} tarjetas de un bloque y la app las registró (${keys6.length})`);
  ok(inCloud === keys6.length, `6. Al cerrar a mitad del ejercicio, las respuestas llegan a la nube (${inCloud}/${keys6.length})`);

  // 7. La primera lectura de la nube falla
  net.down = true;
  const D = await device(browser, "D"); let dpg = await D.open();
  await dpg.evaluate(() => { S.settings.name = "Dani"; S.onboarded = true; save(); });
  await wait(2500);
  ok(done(cloud()).length === 11, "7. Con la nube caída, un dispositivo nuevo no sube nada (no puede machacar)");
  await wait(8000);
  const st7 = await status(dpg);
  ok(/No se pudo conectar/.test(st7), "7. Pasados 10 s, lo avisa: «" + st7 + "»");
  net.down = false;
  ok(await until(async () => (await dpg.evaluate(() => Object.values(S.units).filter(u => u.done).length)) === 11, 15000), "7. Cuando la nube responde, recibe todo el progreso");
  ok(done(cloud()).length === 11 && cloud().xp === 135 + 20 + 15 + 5 + 5 + 7, `7. La nube sigue completa y la XP es exacta aunque se estudiara a la vez en dos dispositivos (XP ${cloud().xp} de ${135 + 20 + 15 + 5 + 5 + 7})`);

  // 8. Repetir la bienvenida en un dispositivo nuevo (antes de que llegue la nube)
  net.down = true;
  const E = await device(browser, "E"); let epg = await E.open();
  const loadingShown = await epg.evaluate(() => document.body.textContent.includes("Cargando tu progreso"));
  ok(loadingShown, "8. Mientras llega la nube, muestra «Cargando tu progreso…» en vez de la bienvenida");
  await wait(9500);
  await epg.evaluate(() => { VIEW = {name: "today"}; render(); });
  const btn = await epg.$('[data-a="onboard"][data-v="A1"]');
  if (btn) await btn.click();
  ok(!!btn, "8. Si la nube no responde, ofrece la bienvenida y la completas");
  net.down = false;
  ok(await until(async () => (await epg.evaluate(() => Object.values(S.units).filter(u => u.done).length)) === 11, 15000), "8. Al conectar, recupera las 11 paradas: la bienvenida no ha borrado nada");
  ok(done(cloud()).length === 11, "8. La nube conserva las 11 paradas");

  // 9. Copias de seguridad: restaurar y borrar todo
  b = (await B.ctx.pages())[0];
  await b.evaluate(() => openSettings()); await wait(700);
  const bks = await b.evaluate(() => (BK.list || []).map(x => x.id));
  ok(bks.length >= 1, "9. Ajustes muestra las copias de seguridad: " + bks.join(", "));
  await b.evaluate(() => { closeSheet(); });
  await b.evaluate(() => writeBackup("prueba", "Copia de prueba"));
  await work(b, "u12", ["w:600"], 9); await until(() => cloud().units.u12 && cloud().units.u12.done);
  const xpBefore = cloud().xp;
  await b.evaluate(() => restoreBackup("bk-prueba"));
  await wait(800);
  const after9 = cloud();
  ok(after9.epoch > 0 && after9.xp === xpBefore - 9 && !(after9.units.u12 && after9.units.u12.done), `9. Restaurar devuelve la cuenta a esa copia (XP ${xpBefore} → ${after9.xp}, la parada 12 vuelve a estar pendiente)`);
  ok([...store.keys()].some(k => k.includes("bk-antes-de-restaurar")), "9. Antes de restaurar se guarda una copia de cómo estabas");
  ok(await until(async () => (await cpg.evaluate(() => S.epoch)) === after9.epoch, 10000), "9. Los demás dispositivos pasan también a la copia restaurada (no la deshacen)");

  // 10. Versión de GitHub Pages (sin cuenta)
  const G = await device(browser, "G", {github: true}); let gpg = await G.open();
  const gtxt = await gpg.evaluate(() => document.body.textContent);
  ok(gtxt.includes("Esta versión guarda solo en este navegador") && gtxt.includes("Abrir la app en Claude"), "10. La web de GitHub avisa de que guarda solo en ese navegador y enlaza a la app de Claude");
  await gpg.evaluate(() => { const u = UNITS.find(x => x.id === "u20"); completeUnit(u, 0); grade("w:900", 2); save(); });
  const exported = await gpg.evaluate(() => JSON.stringify(S));
  cpg = (await C.ctx.pages())[0];
  const merged = await cpg.evaluate(t => { const before = Object.values(S.units).filter(u => u.done).length; S = mergeState(S, Object.assign(migrate(JSON.parse(t)), {epoch: +S.epoch || 0})); save(); return [before, Object.values(S.units).filter(u => u.done).length, !!S.srs["w:900"]]; }, exported);
  ok(merged[2] && merged[1] >= merged[0], `10. «Pegar progreso» suma lo de GitHub sin borrar nada (paradas ${merged[0]} → ${merged[1]}, tarjeta nueva incluida)`);

  for (const d of [A, B, C, D, E, G]) ok(!d.errs.length, `Sin errores de JavaScript en ${d.name}` + (d.errs.length ? ": " + d.errs.join(" | ") : ""));
  console.log(log.join("\n"));
  await browser.close();
})().catch(e => { console.log(log.join("\n")); console.error(e); process.exit(1); });
