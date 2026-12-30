"""Check the offline life tables before embedding them into the room."""
import json
import re
from pathlib import Path

PERSONAS = "gpt claude deepseek dsh gemini glm qwen kimi grok doubao minimax".split()
GIFTS = "tea rice pastry snack flower warmer".split()
CONDITIONS = {"pat:1", "praise:1", "rps_win:1", "photo:1"} | {"gift:" + key for key in GIFTS}
REPLIES = "tired good comfort cheer quiet later note".split()
MOODS = "sunny cloudy rainy sleepy hopeful".split()
RECALL = "pat praise gift photo rpsWin rpsLose goalDone returnAfter visitStreak prop note duet".split()


def _unique_object(pairs):
    obj = {}
    for key, value in pairs:
        if key in obj:
            raise ValueError(f"Duplicate key in life table: {key}")
        obj[key] = value
    return obj


def _fields(value, keys, path):
    if not isinstance(value, dict) or set(value) != set(keys):
        raise ValueError(f"{path}: expected fields {', '.join(keys)}")


def _text(value, limit, path, paired=False):
    if not isinstance(value, str) or not value.strip() or not value.isprintable() or "<" in value:
        raise ValueError(f"{path}: invalid text")
    if value.count("{who}") != int(paired):
        raise ValueError(f"{path}: invalid partner placeholder")
    # The widest resident name must still fit after substitution.
    rendered = value.replace("{who}", "DeepSeek")
    if len(rendered) > limit or "{" in rendered or "}" in rendered:
        raise ValueError(f"{path}: invalid or oversized text ({limit} max): {value}")


def _group(lines, count, limit, path):
    if not isinstance(lines, list) or len(lines) != count:
        raise ValueError(f"{path}: expected {count} lines")
    for line in lines:
        _text(line, limit, path)
    if len({re.sub(r"\W+", "", line) for line in lines}) != count:
        raise ValueError(f"{path}: duplicate lines")


def _check_lines(data, key):
    _fields(data, ["reply", "gift", "mood", "secrets", "recall", "mention", "duet", "invite"], key)
    for section, names, count, limit in (("reply", REPLIES, 2, 26), ("mood", MOODS, 3, 24)):
        _fields(data[section], names, f"{key}.{section}")
        for name in names:
            _group(data[section][name], count, limit, f"{key}.{section}.{name}")
    _fields(data["gift"], GIFTS, f"{key}.gift")
    for name, gift in data["gift"].items():
        path = f"{key}.gift.{name}"
        _fields(gift, ["taste", "lines"], path)
        if gift["taste"] not in ("like", "neutral", "tease"):
            raise ValueError(f"{path}: unknown preference")
        _group(gift["lines"], 3, 26, path)
    _group(data["secrets"], 3, 30, f"{key}.secrets")
    _fields(data["recall"], RECALL, f"{key}.recall")
    _group(list(data["recall"].values()), len(RECALL), 28, f"{key}.recall")
    _fields(data["invite"], ["water", "window", "rps", "photo"], f"{key}.invite")
    _group(list(data["invite"].values()), 4, 26, f"{key}.invite")
    _text(data["mention"], 26, f"{key}.mention", paired=True)
    duet = data["duet"]
    if not isinstance(duet, list) or len(duet) != 2:
        raise ValueError(f"{key}.duet: expected two lines")
    _text(duet[0], 24, f"{key}.duet[0]", paired=True)
    _text(duet[1], 24, f"{key}.duet[1]")


def load_life_data(root: Path):
    data = {}
    for table in ("goals", "lines"):
        filename = root / f"life-{table}.json"
        data[table] = json.loads(filename.read_text(encoding="utf-8"), object_pairs_hook=_unique_object)
        _fields(data[table], PERSONAS, filename.name)
    ids = set()
    for key in PERSONAS:
        _check_lines(data["lines"][key], key)
        goals = data["goals"][key]
        if not isinstance(goals, list) or len(goals) != 3:
            raise ValueError(f"{key}: expected three goals")
        for i, goal in enumerate(goals):
            path = f"{key}.goals[{i}]"
            _fields(goal, ["id", "title", "condition", "doneLines"], path)
            name = goal["id"]
            if not isinstance(name, str) or not re.fullmatch("[a-z][a-z0-9_]{1,31}", name) or name in ids:
                raise ValueError(f"{path}: invalid or duplicate goal id")
            ids.add(name)
            if not isinstance(goal["condition"], str) or goal["condition"] not in CONDITIONS:
                raise ValueError(f"{path}: invalid condition")
            _group(goal["doneLines"], 3, 30, f"{path}.doneLines")
        _group([goal["title"] for goal in goals], 3, 12, f"{key}.titles")
    return data
