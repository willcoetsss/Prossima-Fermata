"""Regenera index.html (GitHub Pages) a partir de _proyecto/app/app.html, con la cabecera de app instalable."""
import pathlib, sys
R = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "/home/claude/pf")
idx = (R / "index.html").read_text(encoding="utf8")
head = idx[:idx.index("<title>")]
app = (R / "_proyecto/app/app.html").read_text(encoding="utf8")
(R / "index.html").write_text(head + app + "</body></html>", encoding="utf8")
print("index.html", len(head + app))
