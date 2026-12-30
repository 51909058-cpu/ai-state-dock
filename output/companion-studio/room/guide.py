"""Generate the standalone resident field guide from one citation list."""
import json
from pathlib import Path
from html import escape
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent

def read(name):
    return (ROOT / name).read_text(encoding="utf-8-sig")

def links(items):
    tags = []
    for label, href in items:
        if urlsplit(href).scheme != "https":
            raise ValueError(label)
        tags.append(f'<a href="{escape(href)}" target="_blank" rel="noopener noreferrer">{escape(label)} ↗</a>')
    return "".join(tags)

def make_guide(anchors, webp):
    data = json.loads(read("guide.json"))
    rooms = anchors["rooms"]
    rows, ids = [], set()
    for i, resident in enumerate(data["residents"], 1):
        key = resident["id"]
        if not key.isalpha() or key in ids or len(resident["sources"]) < 2:
            raise ValueError(key)
        ids.add(key)
        name, trait, personality, choices, look = (
            escape(resident[field]) for field in ("name","trait","personality","choices","look"))
        home = escape(rooms[resident["layout"]]["name"])
        photo = webp(ROOT / "assets" / "guide" / (key + ".webp"))
        rows.append(f"""<tr data-resident="{key}">
          <th scope="row"><div class="guide-name"><small>{i:02}</small>{name}</div>
          <button type="button" class="guide-photo" aria-label="放大{name}的{home}"><img width="800" height="480" alt="{name} · {home}" src="{photo}"></button>
          <div class="guide-home">{home}</div></th>
          <td><strong>{trait}</strong><p>{personality}</p></td>
          <td><p>{choices}</p><p class="guide-look">{look}</p>
          </td>
          <td><div class="guide-links">{links(resident["sources"])}</div></td>
        </tr>""")
    if len(ids) != 10:
        raise ValueError("Expected ten residents")
    table = read("guide.html").replace("<!-- residents -->","\n".join(rows)).replace("<!-- sources -->",links(data["more"]))
    shared = []
    for key, label, description in [
        ("duo", "双人间", "窗外的邮车沿索道进站。去沙发坐下，和伙伴交换手信，看看对方在信里留了什么。"),
        ("quad", "四人间", "飞艇驶过浮岛，桌旁的伙伴轮流领航。三人也能出发，挂旗下的信号灯对应各自的状态。")]:
        title = escape(label + " · " + rooms[key]["name"])
        image = webp(ROOT / "assets" / "guide" / (key + ".webp"))
        shared.append(f"""<div><button class="guide-photo" type="button" aria-label="放大{title}"><img width="800" height="480" alt="{title}" src="{image}"></button>
            <h3>{title}</h3><p>{description}</p></div>""")
    table = table.replace("<!-- shared -->", "".join(shared))
    table = table.replace("<!-- sky-license -->", escape(read("assets/apartments/ZysinESP-LICENSE.txt")))
    css, js = read("guide.css"), read("guide.js")
    page = f"""<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="data:,">
<title>ai-state-dock/ai桌宠2.5D v0.9 · 十位住客的性格与房间</title><style>
*{{box-sizing:border-box}}body{{margin:0;background:#14201d;color-scheme:dark}}
{css}</style></head><body>{table}<script>{js}</script></body></html>"""
    output = ROOT.parent / "住客性格与房间图鉴.html"
    draft = output.with_suffix(".build")
    draft.write_text(page,encoding="utf-8")
    draft.replace(output)
