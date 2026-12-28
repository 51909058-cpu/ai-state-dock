"""Pack the standalone 2.5D preview from verified local art and its source files."""
import sys
import base64
import json
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / "assets"
NIGHT = ASSETS / "night-studio"
PLATES = {
    "solo", "duo-furnished",
    *("atelier-"+key for key in ("gpt","deepseek","claude","gemini","duo","quad")),
    *("layout-v2-"+key for key in ("glm","qwen","kimi","grok","doubao","minimax")),
}

def webp(file):
    return "data:image/webp;base64," + base64.b64encode(file.read_bytes()).decode("ascii")

sprites = {file.stem: webp(file) for file in sorted(ASSETS.glob("*.webp")) if "-" not in file.stem}
from validate_anchors import load_anchors
from guide import make_guide
anchors = load_anchors(ROOT / "anchors.json")
sources = [f"const ROOM_ANCHORS = {json.dumps(anchors, ensure_ascii=False, separators=(',', ':'))};", f"const SPRITES = {json.dumps(sprites, separators=(',', ':'))};"]
# The row images are unmodified transparent game sprite sheets.
for row in range(2):
    art = (ASSETS / "seat-atlas" / f"front-{row}.png").read_bytes()
    sources.append(f"const RELAXED_ROW_{row} = 'data:image/png;base64,{base64.b64encode(art).decode('ascii')}';")
knees = (ASSETS / "seat-atlas/front-knees.png").read_bytes()
sources.append(f"const FRONT_KNEES = 'data:image/png;base64,{base64.b64encode(knees).decode('ascii')}';")
video = (ASSETS / "moon-coast.mp4").read_bytes()
sources.append(f"const ROOM_VIDEO = 'data:video/mp4;base64,{base64.b64encode(video).decode('ascii')}';")
dragon = {file.stem.removeprefix("dragon-"): webp(file) for file in sorted(NIGHT.glob("dragon-*.webp"))}
sources.append(f"const DRAGON_ART = {json.dumps(dragon, separators=(',', ':'))};")
furniture = ASSETS / "furnished"
geometry = json.loads((furniture / "room-layout.json").read_text(encoding="utf-8"))
room = {"base": webp(furniture / "room-base.webp")}
room.update({index: webp(furniture / f"room-mask-{index}.webp") for index in geometry["cuts"]})
sources.append(f"const ROOM_ART = {json.dumps(room, separators=(',', ':'))};")
sources.append(f"const ROOM_GEOMETRY = {json.dumps(geometry, separators=(',', ':'))};")
apartments = {file.stem: webp(file) for file in sorted((ASSETS / "apartments").glob("*.webp"))
              if file.stem in PLATES or file.stem == 'deepseek-bench' or file.stem.endswith(
                  ("-walk", "-rear", "-turn", "-rice", "-pet", "-portrait", "-cards", "-desk-straight", "-desk-rear", "-desk-left",
                   "-seated", "-seated-back", "-seated-front", "-seated-oblique", "-dock-desk", "-dock-sofa"))}
sources.append(f"const APARTMENT_ART = {json.dumps(apartments, separators=(',', ':'))};")
sources.append("const BAY_SEAT = " + (ASSETS / "bay-seat.json").read_text(encoding="utf-8") + ";")
bank = json.loads((ROOT / "voices.json").read_text(encoding="utf-8"))
for actor, scenes in bank.items():
    for cue, lines in scenes.items():
        if len(lines)!=3 or len(set(lines))!=3 or any(not 1<=len(line)<32 or "<" in line for line in lines):
            raise ValueError((actor, cue, lines))
sources.append("const ROOM_VOICES = " + json.dumps(bank, ensure_ascii=False) + ";")
eggs = json.loads((ROOT / "part-b-data.json").read_text(encoding="utf-8"))
sources.append("const LIVING_DATA = " + json.dumps(eggs, ensure_ascii=False).replace("<", r"\u003c") + ";")
def bundle_script(name):
    text = (ROOT / name).read_text(encoding="utf-8-sig")
    if name == "manjing.js":
        # Share the existing room controller's scope without creating browser globals.
        parts = [(ROOT / f).read_text(encoding="utf-8") for f in ("tide.js", "tide-controls.js")]
        guides = {file.stem: webp(file) for file in sorted((ASSETS / "guide").glob("*.webp"))
                  if file.stem not in {"duo", "quad"}}
        if text.count("// __TIDE_SHELL__") != 1 or parts[1].count("__TIDE_GUIDES__") != 1:
            raise ValueError("Missing Tide shell or room thumbnail marker")
        parts[1] = parts[1].replace("__TIDE_GUIDES__", json.dumps(guides))
        text = text.replace("// __TIDE_SHELL__", "\n".join(parts))
    return text


tide = (ROOT / "tide.css").read_text(encoding="utf-8")
for marker, filename in (("@coast", "shore.png"), ("@midnight", "night.png")):
    image = base64.b64encode((ASSETS / "tide" / filename).read_bytes()).decode("ascii")
    tide = tide.replace(marker, "data:image/png;base64," + image)

sources.extend(bundle_script(name) for name in (
    "i18n.js", "navigation.js", "stations.js", "cast.js", "character-standard.js", "resident-motion.js", "room.js", "furniture.js", "movement.js", "sofa-depth.js", "front-knees.js", "sprites.js", "dragon.js",
    "room-decor.js", "window-motion.js", "window-reels.js", "studio-layouts.js", "personal-homes.js", "atelier.js", "quad-study.js", "common-rooms.js", "commons-life.js", "common-actions.js", "home-light.js", "room-signatures.js", "resident-style-lock.js", "apartments.js", "shared-activities.js", "presence.js",
    "preview-actions.js", "panel-input.js", "display.js", "bay-driver.js", "bay-seat.js", "stool-motion.js", "bay-chair.js", "stable-motion.js", "personal-details.js", "tea.js", "front-pose.js", "companions.js", "profile-seat.js", "life.js", "quota-sofa.js", "interactions.js", "destinations.js", "reactions.js", "dialogue.js", "moments.js", "living-eggs.js", "rps-game.js", "affection.js", "living-plus.js", "local-roster.js", "manjing.js", "studio.js",
))
template = (ROOT / "studio.html").read_text(encoding="utf-8-sig")
template = template.replace("</style>", (ROOT / "manjing.css").read_text(encoding="utf-8") + "\n" + tide + "\n</style>")
if "--room-only" not in sys.argv:
    make_guide(anchors, webp)
template = template.replace("<!-- Upstream license -->", escape((ASSETS / "apartments/ZysinESP-LICENSE.txt").read_text(encoding="utf-8")))
output = ROOT / "AI-2.5D-工作间.html"
draft = output.with_suffix(".build")
draft.write_text(template.replace("<!-- Studio bundle -->", "<script>\n" + "\n".join(sources) + "\n</script>"), encoding="utf-8")
draft.replace(output)
print(output)
