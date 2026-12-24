"""Negative cases for the studio build gate, entirely in memory."""
import json
import sys
from pathlib import Path
from unittest.mock import Mock

room = Path(__file__).resolve().parents[1] / "room"
sys.path.insert(0, str(room))
from validate_anchors import load_anchors

source = room / "anchors.json"
load_anchors(source)
cases = [
    ("Seat too far", lambda r: r["courtyard"]["seats"]["seat0"].update(support=[90,90])),
    ("Missing screen", lambda r: r["courtyard"]["seats"]["desk0"].pop("screen")),
    ("Duplicate chair cut", lambda r: r["duo"]["seats"]["desk1"].update(backCut=3)),
    ("Tray size", lambda r: r["courtyard"]["seats"]["desk0"].update(tray=[0,1])),
    ("Ambiguous standing", lambda r: r["bay"]["stations"]["south"]["actions"].append("tea")),
    ("Invalid floor", lambda r: r["bay"]["stations"]["water"].update(floor=[1700,60])),
    ("Unreachable", lambda r: r["quad"]["waypoints"].update(island=[1,2])),
    ("Missing discussion", lambda r: r["quad"]["targets"].pop("discussionSurface")),
    ("Overlapping floor", lambda r: r["glm"]["waypoints"].update(bad=r["glm"]["waypoints"]["west"])),
    ("Surface dimensions", lambda r: r["attic"]["stations"]["water"].update(surface=[1,2,3])),
    ("Desk backrest mismatch", lambda r: r["gemini"]["seats"]["desk0"].pop("backrest")),
    ("Missing spindle gaps", lambda r: r["courtyard"]["seats"]["desk0"].update(backrest=[[[1175,450],[1282,480],[1282,575],[1200,568]]])),
    ("Backrest outside chair", lambda r: r["attic"]["seats"]["desk0"]["backrest"][0].append([100,200])),
    ("Degenerate backrest", lambda r: r["courtyard"]["seats"]["desk0"]["backrest"].append([[1308,560],[1308,561],[1308,562]])),
    ("Bay rail count", lambda r:r["bay"]["seats"]["desk0"]["backrest"].pop(2)),
    ("Bay far arm", lambda r:r["bay"]["seats"]["desk0"].pop("farArm")),
    ("Bay side entry", lambda r:r["bay"]["seats"]["desk0"].update(floor=[280,560])),
    ("Bay facing monitor", lambda r:r["bay"]["seats"]["desk0"].update(view="away-right")),
    ("Bay arm order", lambda r:r["bay"]["seats"]["desk0"]["farArm"][0][0].__setitem__(0,410)),
    ("Bay slide", lambda r:r["bay"]["seats"]["desk0"].update(slide=[55,25])),
    ("Side stool alignment", lambda r:r["minimax"]["seats"]["desk0"].update(view="back")),
    ("Mixer mount", lambda r:r["doubao"]["seats"]["desk0"].pop("tray")),
    ("Postal hand outside reach",lambda r:r["duo"]["targets"].update(mailRight=[1045,620,705])),
    ("Incorrect letter depth",lambda r:r["duo"]["targets"].update(mailLeft=[755,560,350])),
    ("Missing postal seats",lambda r:r["duo"]["groups"].pop("mail")),
    ("Missing flight screen or crew",lambda r:r["quad"]["groups"].pop("voyage")),
    ("Invalid quota sofa",lambda r:r["duo"].update(quotaSofa=["seat0","desk0"])),
    ("Duplicate anchor field", None)
]
for expected, change in cases:
    doc = load_anchors(source)
    if change:
        change(doc["rooms"])
    raw = json.dumps(doc)
    candidate = Mock()
    candidate.read_text.return_value = raw if change else '{"version":1,' + raw[1:]
    try:
        load_anchors(candidate)
    except ValueError as err:
        if expected not in str(err):
            raise
    else:
        raise AssertionError("Not rejected: " + expected)
print(f"Rejected {len(cases)} invalid layouts. Original layout OK.")

