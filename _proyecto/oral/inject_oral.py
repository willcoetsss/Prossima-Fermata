"""Inserta (o actualiza) el repaso del examen oral en app.html. Uso: inject_oral.py <app.html>"""
import json, re, sys, pathlib
HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE))
import oral_data as od

P = pathlib.Path(sys.argv[1]); t = P.read_text(encoding="utf8")
# limpia una versión anterior
t = re.sub(r'\n<script id="oral" type="application/json">.*?</script>', "", t, flags=re.S)
t = re.sub(r"/\* ===== Repaso del examen oral A2.*?/\* ===== FIN repaso del examen oral ===== \*/\n\n", "", t, flags=re.S)
t = re.sub(r"\n/\* ORAL css \*/.*?/\* FIN ORAL css \*/", "", t, flags=re.S)

times = {}
tf = HERE / "audio-times.json"
if tf.exists(): times = json.load(open(tf))
for tp in od.TOPICS:
    if tp["id"] in times: tp.update(times[tp["id"]])   # offs (inicio de cada línea, s) y dur
data = {"exam": od.EXAM, "topics": od.TOPICS}
js = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
m = re.search(r'<script id="mapdata"[^>]*>.*?</script>', t, flags=re.S)
t = t[:m.end()] + f'\n<script id="oral" type="application/json">{js}</script>' + t[m.end():]

css = ("\n/* ORAL css */"
       ".oral-bar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;position:sticky;top:0;z-index:5;background:var(--bg);padding:10px 0}"
       ".oline{cursor:pointer;max-width:88%}.oline:focus-visible{outline:2px solid var(--lc)}"
       ".bub.now{box-shadow:0 0 0 3px var(--lc)}"
       ".oral-who{font-weight:700;opacity:.7;margin-bottom:2px}"
       ".bub.me .es{color:inherit;opacity:.75}"
       ".oral-hide .oline .it,.oral-hide .oline .es{filter:blur(7px);user-select:none}"
       ".oral-ideas{margin:0;padding-left:20px;display:grid;gap:8px}"
       ".oral-card{border-left:4px solid var(--m2)}"
       "/* FIN ORAL css */")
i = t.index("\n</style>"); t = t[:i] + css + t[i:]

code = (HERE / "oral.js").read_text(encoding="utf8").rstrip() + "\n\n"
i = t.index("/* ---------- Arranque ---------- */"); t = t[:i] + code + t[i:]

def once(old, new):
    global t
    if new in t: return
    assert t.count(old) == 1, old[:60]
    t = t.replace(old, new)
once('dialog:"talk", ai:"talk",', 'dialog:"talk", oral:"talk", oralTopic:"talk", ai:"talk",')
once("<h1>Conversar</h1></div></div>", "<h1>Conversar</h1></div></div>${oralCard()}")
once("${syncBanner()}${onboard}", "${oralDaysLeft() >= 0 ? oralCard() : \"\"}${syncBanner()}${onboard}")
P.write_text(t, encoding="utf8")
print("oral:", len(od.TOPICS), "temas,", sum(len(x["lines"]) for x in od.TOPICS), "líneas")
