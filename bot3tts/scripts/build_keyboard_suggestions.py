import json
import os
import re
import unicodedata
from pathlib import Path

# App folder (bot3tts/), resolved from this file's location.
BOT3 = Path(__file__).resolve().parents[1]
# Training corpora workspace (outside the repo). Override with DANGME_TRAINING_DIR;
# default: "FINAL MODEL TRAINING" next to the repo folder.
WS = Path(os.environ.get("DANGME_TRAINING_DIR") or (BOT3.parents[1] / "FINAL MODEL TRAINING"))

def norm(s):
    if s is None:
        return ""
    s = str(s).strip()
    s = re.sub(r"\s+", " ", s)
    return s

def norm_key(s):
    s = norm(s).lower()
    # keep diacritics but normalize spacing/case
    return s

def add_entry(store, dangme, english, source, weight=1):
    d = norm(dangme)
    e = norm(english)
    if not d or not e:
        return
    # avoid identical garbage
    if d == e and len(d) < 2:
        return
    k = (norm_key(d), norm_key(e))
    cur = store.get(k)
    if cur is None:
        store[k] = {"d": d, "e": e, "w": weight, "src": {source}}
    else:
        if weight > cur["w"]:
            cur["w"] = weight
            # prefer better-cased/original-looking forms from higher weight
            if len(d) >= len(cur["d"]):
                cur["d"] = d
            if len(e) >= len(cur["e"]):
                cur["e"] = e
        cur["src"].add(source)

def kind(entry):
    # w word, p phrase (few words), s sentence-like
    txt = entry["d"] + " " + entry["e"]
    words = max(len(entry["d"].split()), len(entry["e"].split()))
    if any(ch in txt for ch in ".?!;"):
        return "s"
    if words >= 5:
        return "s"
    if words >= 2:
        return "p"
    return "w"

def load_json(path):
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)

def gather():
    store = {}

    # 1) MODEL TRAINER (big bidirectional map)
    for rel in ["MODEL TRAINER.json", "MODEL_TRAINER.json", "data/MODEL_TRAINER.json", "data/MODEL TRAINER.json"]:
        p = BOT3 / rel
        if not p.exists():
            continue
        try:
            data = load_json(p)
        except Exception:
            continue
        d2e = data.get("dangme_to_english") or {}
        for d, vals in d2e.items():
            if isinstance(vals, list):
                for v in vals:
                    add_entry(store, d, v, "MODEL_TRAINER", 5)
            elif isinstance(vals, str):
                add_entry(store, d, vals, "MODEL_TRAINER", 5)
        e2d = data.get("english_to_dangme") or {}
        for e, vals in e2d.items():
            if isinstance(vals, list):
                for v in vals:
                    add_entry(store, v, e, "MODEL_TRAINER", 5)
            elif isinstance(vals, str):
                add_entry(store, vals, e, "MODEL_TRAINER", 5)

    # 2) cleaned_pairs
    p = BOT3 / "data/cleaned_pairs.json"
    if p.exists():
        data = load_json(p)
        for split in ["train", "val", "test"]:
            for item in data.get(split, []) or []:
                en = item.get("en") or item.get("eng") or item.get("english")
                da = item.get("dag") or item.get("ada") or item.get("dangme")
                add_entry(store, da, en, "cleaned_pairs", 6)

    # 3) dangme_corpus
    p = BOT3 / "dangme_corpus.json"
    if p.exists():
        data = load_json(p)
        d2e = data.get("dangme_to_english") or {}
        for d, e in d2e.items():
            add_entry(store, d, e, "dangme_corpus", 6)

    # 4) concrete_nouns, nouns
    for rel, src in [("concrete_nouns.json", "concrete_nouns"), ("nouns.json", "nouns")]:
        p = BOT3 / rel
        if not p.exists():
            continue
        data = load_json(p)
        if isinstance(data, dict):
            for cat, items in data.items():
                if isinstance(items, list):
                    for it in items:
                        if isinstance(it, dict):
                            add_entry(store, it.get("dangme") or it.get("ada"), it.get("english") or it.get("eng"), src, 5)
        elif isinstance(data, list):
            for it in data:
                if isinstance(it, dict):
                    add_entry(store, it.get("dangme") or it.get("ada"), it.get("english") or it.get("eng"), src, 5)

    # 5) workspace MAIN_CORPORA_REFINED
    p = WS / "dangme_bundle/MAIN_CORPORA_REFINED.jsonl"
    if p.exists():
        with open(p, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#"):
                    continue
                try:
                    obj = json.loads(line)
                except Exception:
                    continue
                add_entry(store, obj.get("ada") or obj.get("dangme"), obj.get("eng") or obj.get("english"), "MAIN_CORPORA_REFINED", 4)

    # 6) workspace focused/verified corpora
    extra_jsonl = [
        WS / "system_improvements_and_corpora/TO_TRANSLATE_FOCUS/ALL_TO_TRANSLATE_PRIORITIZED.jsonl",
        WS / "system_improvements_and_corpora/VERIFIED_FUNDAMENTALS_CORRECTIONS_FOR_TRAIN.jsonl",
        WS / "system_improvements_and_corpora/TO_TRANSLATE_FUNDAMENTALS_v3.jsonl",
    ]
    for p in extra_jsonl:
        if not p.exists():
            continue
        with open(p, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                try:
                    obj = json.loads(line)
                except Exception:
                    continue
                ada = obj.get("ada") or obj.get("dangme")
                eng = obj.get("eng") or obj.get("english")
                if ada and eng:
                    add_entry(store, ada, eng, p.name, 7)

    # 7) all jsonl in system_improvements_and_corpora/v*/ and v3/v4 ALL files if exist? scan broadly for eng/ada pairs
    sic = WS / "system_improvements_and_corpora"
    if sic.exists():
        for p in sic.rglob("*.jsonl"):
            # skip very large manifests/images outputs and already included
            if "v7_missing_images" in str(p):
                continue
            if "BLANKS_SYSTEM_TRANSLATIONS" in p.name:
                continue
            try:
                with open(p, "r", encoding="utf-8") as f:
                    for line in f:
                        line = line.strip()
                        if not line:
                            continue
                        try:
                            obj = json.loads(line)
                        except Exception:
                            continue
                        if not isinstance(obj, dict):
                            continue
                        ada = obj.get("ada") or obj.get("dangme")
                        eng = obj.get("eng") or obj.get("english")
                        if ada and eng:
                            add_entry(store, ada, eng, "workspace_corpora", 4)
            except Exception:
                pass

    # Build final list
    entries = []
    for v in store.values():
        v["src"] = sorted(list(v["src"]))
        v["t"] = kind(v)
        entries.append(v)

    # sort: higher weight, shorter first (better for suggestions), then alpha
    def sort_key(x):
        return (-x["w"], len(x["d"]), len(x["e"]), x["d"].lower())
    entries.sort(key=sort_key)

    return entries

def main():
    entries = gather()
    out_web = BOT3 / "bot11-web/public/keyboard/suggestions.json"
    out_web.parent.mkdir(parents=True, exist_ok=True)
    with open(out_web, "w", encoding="utf-8") as f:
        json.dump({"version": 1, "count": len(entries), "entries": entries}, f, ensure_ascii=False, separators=(",", ":"))

    # android assets
    and_assets = BOT3 / "bot11-web/native-keyboard/android/app/src/main/assets"
    and_assets.mkdir(parents=True, exist_ok=True)
    with open(and_assets / "suggestions.json", "w", encoding="utf-8") as f:
        json.dump({"version": 1, "count": len(entries), "entries": entries}, f, ensure_ascii=False, separators=(",", ":"))

    # also keep a copy in android root assets for existing structure compatibility
    and_assets2 = BOT3 / "bot11-web/native-keyboard/android/assets"
    and_assets2.mkdir(parents=True, exist_ok=True)
    with open(and_assets2 / "suggestions.json", "w", encoding="utf-8") as f:
        json.dump({"version": 1, "count": len(entries), "entries": entries}, f, ensure_ascii=False, separators=(",", ":"))

    print("entries", len(entries))
    print("web", out_web)
    print("android", and_assets / "suggestions.json")

if __name__ == "__main__":
    main()
