#!/usr/bin/env python3
"""Builds docs/ (what GitHub Pages serves) from source/.   ./build.py

source/source.json, icon.png        the source itself
source/tweaks/<Name>/package.json   id, name, version, ... (fields: see README.md)
source/tweaks/<Name>/tweak.js       the tweak
source/tweaks/<Name>/icon.png       optional
source/tweaks/<Name>/scene.html     optional: a page that the tweak shows; it takes the place of __SCENE__ in tweak.js
source/tweaks/<Name>/demo.js        optional: sample data; with it the page is also put in docs/preview/<Name>.html
"""
import hashlib, json, re, shutil, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC, OUT = ROOT / "source", ROOT / "docs"
FIELDS = ("id", "name", "version", "author", "description", "section", "only", "app")


def dump(data):
    return json.dumps(data, ensure_ascii=False, indent=1).encode("utf-8")


def main():
    src = json.loads((SRC / "source.json").read_text("utf-8"))
    tweaks = []
    for folder in sorted(p.parent for p in (SRC / "tweaks").glob("*/package.json")):
        p = json.loads((folder / "package.json").read_text("utf-8"))
        for key in ("id", "name", "version"):
            if not isinstance(p.get(key), str) or not p[key]:
                sys.exit(f'{folder.name}/package.json needs "{key}" (text)')
        for key in ("id", "version"):               # both are part of a file name
            if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]{0,99}", p[key]):
                sys.exit(f'{folder.name}: "{key}" may hold letters, digits, ".", "-", "_"')
        if any(q["id"] == p["id"] for _, q, _ in tweaks):
            sys.exit(f'{folder.name}: the id {p["id"]} is used twice')
        script, scene = (folder / "tweak.js").read_text("utf-8"), folder / "scene.html"
        if scene.is_file():
            script = script.replace("__SCENE__", json.dumps(scene.read_text("utf-8").replace("/*DEMO*/", ""), ensure_ascii=False))
        tweaks.append((folder, p, script))

    for name in ("packages", "icons", "preview"):              # only what this script writes; index.html stays
        shutil.rmtree(OUT / name, ignore_errors=True)
        (OUT / name).mkdir(parents=True)
    shutil.copyfile(SRC / "icon.png", OUT / "icon.png")
    repo = {"name": src["name"], "description": src.get("description", ""), "packages": [], "icon": "icon.png"}
    for folder, p, script in tweaks:
        entry = {k: p[k] for k in FIELDS if k in p}
        data = dump({**entry, "prefs": p.get("prefs", []), "script": script})
        entry["file"] = f'packages/{p["id"]}-{p["version"]}.json'
        entry["sha256"] = hashlib.sha256(data).hexdigest()
        (OUT / entry["file"]).write_bytes(data)
        if (folder / "icon.png").is_file():
            entry["icon"] = f'icons/{p["id"]}.png'
            shutil.copyfile(folder / "icon.png", OUT / entry["icon"])
        if (folder / "demo.js").is_file():
            page = (folder / "scene.html").read_text("utf-8").replace("/*DEMO*/", (folder / "demo.js").read_text("utf-8"))
            (OUT / "preview" / f"{folder.name}.html").write_text(page.replace("<title></title>", f'<title>{p["name"]}</title>'), "utf-8")
            entry["preview"] = f"preview/{folder.name}.html"
        repo["packages"].append(entry)
    (OUT / "repo.json").write_bytes(dump(repo))
    print(f"docs/repo.json: {len(tweaks)} tweak(s)")


if __name__ == "__main__":
    main()
