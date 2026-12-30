"""Pack the standalone 2.5D preview from verified local art and its source files."""
import sys
import base64
import hashlib
import json
from html import escape
from pathlib import Path
from life_data import load_life_data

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
scenes = (ASSETS / "screen-scenes.png").read_bytes()
sources.append(f"const SCREEN_SCENES = 'data:image/png;base64,{base64.b64encode(scenes).decode('ascii')}';")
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
# Reuse identical desk and seat sprites in the standalone file. Keep the
# original lookup keys and bytes without embedding each data URL twice.
first_key = {}
for name, data in apartments.items():
    first_key.setdefault(data, name)
unique_art = {name: data for data, name in first_key.items()}
sources.append(f"const APARTMENT_ART = {json.dumps(unique_art, separators=(',', ':'))};")
for name, data in apartments.items():
    if name != first_key[data]:
        sources.append(f"APARTMENT_ART[{json.dumps(name)}] = APARTMENT_ART[{json.dumps(first_key[data])}];")
sources.append("const BAY_SEAT = " + (ASSETS / "bay-seat.json").read_text(encoding="utf-8") + ";")
bank = json.loads((ROOT / "voices.json").read_text(encoding="utf-8"))
for actor, scenes in bank.items():
    for cue, lines in scenes.items():
        if len(lines)!=3 or len(set(lines))!=3 or any(not 1<=len(line)<32 or "<" in line for line in lines):
            raise ValueError((actor, cue, lines))
sources.append("const ROOM_VOICES = " + json.dumps(bank, ensure_ascii=False) + ";")
# The default page can be shared or served on the LAN. Keep local clips
# out of it even on machines with a private pack installed.
def greeting_audio(folder, entries):
    if not isinstance(entries, dict) or set(entries) != set(bank):
        raise ValueError("incomplete set of residents")
    clips = {}
    for key in bank:
        entry = entries[key]
        path = folder / (key + ".mp3")
        if not 512 < path.stat().st_size < 160000:
            raise ValueError("Invalid greeting size: " + key)
        data = path.read_bytes()
        if hashlib.sha256(data).hexdigest() != entry["sha256"]:
            raise ValueError("Invalid greeting checksum: " + key)
        line = entry["hello"]
        if not isinstance(line, str) or not 0 < len(line) < 32 or "<" in line:
            raise ValueError("Invalid greeting: " + key)
        clips[key] = {"caption": line, "src": "data:audio/mpeg;base64," + base64.b64encode(data).decode("ascii")}
    return json.dumps(clips, ensure_ascii=False).replace("<", r"\u003c")

# Public pages carry no audio or voice profiles. Keep the empty fallback
# for the test and portable builders that strip the optional private bank.
sources.append("const STUDIO_ORIGINAL = {};")
private = ROOT.parents[1] / "voice-packs" / "breeze"
release_dir = Path(sys.argv[sys.argv.index("--release-dir") + 1]) if "--release-dir" in sys.argv else None
selected = "STUDIO_ORIGINAL"
output = (release_dir or ROOT) / "AI-2.5D-工作间.html"
if "--local-voices" in sys.argv:
    if release_dir is not None or "--no-local-voices" in sys.argv:
        raise SystemExit("Local greetings cannot be combined with a public build.")
    output = private.parent / "栖光工作室-本机音色.html"
    try:
        manifest = json.loads((private / "pack.json").read_text(encoding="utf-8"))
        selected = greeting_audio(private, manifest["profiles"])
    except (OSError, ValueError, TypeError, KeyError) as error:
        raise SystemExit("Local greeting pack unavailable or invalid.") from error
sources.append("const STUDIO_GREETINGS = " + selected + ";")
eggs = json.loads((ROOT / "part-b-data.json").read_text(encoding="utf-8"))
sources.append("const LIVING_DATA = " + json.dumps(eggs, ensure_ascii=False).replace("<", r"\u003c") + ";")
sources.append("const LIFE_DATA = " + json.dumps(load_life_data(ROOT), ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c") + ";")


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
    "i18n.js", "ambient-audio.js", "arrival-voice.js", "navigation.js", "stations.js", "cast.js", "character-standard.js", "resident-motion.js", "room.js", "screen-art.js", "furniture.js", "movement.js", "sofa-depth.js", "front-knees.js", "sprites.js", "dragon.js",
    "room-decor.js", "window-motion.js", "window-reels.js", "studio-layouts.js", "personal-homes.js", "atelier.js", "quad-study.js", "common-rooms.js", "commons-life.js", "common-actions.js", "home-light.js", "room-signatures.js", "resident-style-lock.js", "apartments.js", "shared-activities.js", "presence.js",
    "preview-actions.js", "panel-input.js", "display.js", "bay-driver.js", "bay-seat.js", "stool-motion.js", "bay-chair.js", "stable-motion.js", "personal-details.js", "tea.js", "front-pose.js", "companions.js", "profile-seat.js", "life.js", "quota-sofa.js", "context-feedback.js", "interactions.js", "destinations.js", "reactions.js", "dialogue.js", "moments.js", "living-eggs.js", "rps-game.js", "affection.js", "living-plus.js", "local-roster.js", "daily-journal.js", "instant-card.js", "focus-mode.js", "waiting-window.js",
    "life-ledger.js", "resident-life.js", "life-keepsakes.js", "life-book.js", "life-collection.js", "life-photo.js", "life-clips.js",
    "manjing.js", "studio.js",
))
template = (ROOT / "studio.html").read_text(encoding="utf-8-sig")
life_styles = "\n".join((ROOT / file).read_text(encoding="utf-8") for file in
                        ("life-book.css", "life-collection.css", "life-photo.css"))
template = template.replace("</style>", (ROOT / "manjing.css").read_text(encoding="utf-8") + "\n" + tide + "\n" + life_styles + "\n</style>")
if "--room-only" not in sys.argv:
    make_guide(anchors, webp)
template = template.replace("<!-- Upstream license -->", escape((ASSETS / "apartments/ZysinESP-LICENSE.txt").read_text(encoding="utf-8")))
draft = output.with_suffix(".build")
draft.write_text(template.replace("<!-- Studio bundle -->", "<script>\n" + "\n".join(sources) + "\n</script>"), encoding="utf-8")
draft.replace(output)
print(output)
