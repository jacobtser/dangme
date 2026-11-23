"""
DANGME CURRENCY CONVERTER — Core Module
========================================
All currency units from the Dangme-English Dictionary (M.E. Kropp Dakubu).
Converts between Dangme traditional, cowry, British colonial, and Ghanaian units.
"""

UNITS = [
    ("cowry",        1,     "",        "1 shell",                         "C"),
    ("age",          2,     "age",     "2 cowries",                       "D"),
    ("meu",          12,    "meu",     "12 cowries",                      "D"),
    ("ta",           20,    "ta",      "half farthing = 2 meu",           "D"),
    ("taakpoo",      24,    "taakpoo", "= 2 meu; 2 taakpoo = 1 string",  "D"),
    ("jet",          40,    "jet/hle", "1 string = 1 farthing",           "D"),
    ("farthing",     40,    "jet/hle", "1/4 penny",                       "B"),
    ("penny",        160,   "kpaany e","1d = 4 strings",                  "B"),
    ("pesewa",       192,   "",        "old: 1/100 cedi (approx)",        "G"),
    ("twopence",     320,   "kpekpaany","2d = 8 strings",                 "B"),
    ("thruppence",   480,   "tre",     "3d = 12 strings",                 "B"),
    ("sixpence",     960,   "meu ke",  "6d = 24 strings",                "B"),
    ("shilling",     1920,  "sen/yi",  "1s = 12d",                      "B"),
    ("florin",       3840,  "ago",     "2s (coin worth 2/-, obsol.)",    "B"),
    ("halfcrown",    4800,  "",        "2s 6d",                          "B"),
    ("cedi",         19200, "yi nyo",  "old cedi = 10s = 1/2 pound",     "G"),
    ("pound",        38400, "paa/pao/yo","L1 = 240d = 20s = 2 cedis",    "B"),
]

STRING_MULTS = [
    ("kpaany nyo",   2,   "half penny"),
    ("kpatapu e",    3,   "3 strings"),
    ("kpaany e",     4,   "1 penny"),
    ("kpaany",       5,   "5 strings"),
    ("kpe e",        6,   "1 1/2 pence"),
    ("kpe nyo",      7,   "1 3/4 pence"),
    ("kpekpaany",    8,   "tuppence (2d)"),
    ("kpaany e e",   9,   "2 1/2d"),
    ("kpaany nyo o", 10,  "10 strings"),
    ("tre",          12,  "thruppence (3d)"),
]

CATEGORIES = {
    "C": "Cowry",
    "D": "Dangme Traditional",
    "B": "British Colonial",
    "G": "Ghanaian (old)",
}

CAT_COLORS = {
    "C": "#6b7280",
    "D": "#059669",
    "B": "#2563eb",
    "G": "#d97706",
}

ALIASES = {
    "cowries": "cowry", "cowrie": "cowry",
    "hlami": "jet", "hle": "jet", "huakpa": "jet", "string": "jet", "strings": "jet",
    "pence": "penny", "d": "penny",
    "shillings": "shilling", "s": "shilling",
    "pounds": "pound", "sterling": "pound",
    "cedis": "cedi",
    "pesewas": "pesewa",
    "farthings": "farthing",
    "sixpences": "sixpence",
    "florins": "florin",
    "halfcrowns": "halfcrown",
    "thruppences": "thruppence", "threepence": "thruppence",
    "tuppence": "twopence", "twopences": "twopence",
    "pennies": "penny",
    "age": "age", "ages": "age",
    "meu": "meu", "meus": "meu",
    "ta": "ta", "tas": "ta",
    "taakpoo": "taakpoo", "taakpoos": "taakpoo",
    "yo": "pound", "paa": "pound", "pao": "pound",
    "sen": "shilling", "yi": "shilling",
    "ago": "florin",
}

BUILT = {}
for name, cps, *_ in UNITS:
    BUILT[name] = cps
for k, v in ALIASES.items():
    if v in BUILT:
        BUILT[k] = BUILT[v]

INFO = {name: {"cowries": cps, "dangme": dang, "note": brit, "category": cat}
        for name, cps, dang, brit, cat in UNITS}


def resolve_unit(s):
    s = s.strip().lower().replace(" ", "_")
    if s in BUILT:
        return s, False
    for name, *_ in UNITS:
        if name.lower() == s:
            return name, False
    for k, v in ALIASES.items():
        if k.lower() == s:
            return v, False
    for sm_name, strs, *_ in STRING_MULTS:
        key = sm_name.replace(" ", "_")
        if key == s or sm_name.lower().replace(" ", "_") == s:
            return strs, True
    return None, False


def to_cowries(amount, unit):
    unit_r, is_sm = resolve_unit(unit)
    if unit_r is None:
        raise ValueError(f"Unknown unit: '{unit}'")
    if is_sm:
        return amount * unit_r * 40
    return amount * BUILT[unit_r]


def from_cowries(cowries, unit):
    unit_r, is_sm = resolve_unit(unit)
    if unit_r is None:
        raise ValueError(f"Unknown unit: '{unit}'")
    if is_sm:
        return cowries / (unit_r * 40)
    return cowries / BUILT[unit_r]


def convert(amount, from_u, to_u):
    return from_cowries(to_cowries(amount, from_u), to_u)


def show_all(amount, unit):
    cowries = to_cowries(amount, unit)
    unit_r, is_sm = resolve_unit(unit)

    if is_sm:
        dangme_label = unit
        cat_label = "Dangme Traditional"
    else:
        info = INFO.get(unit_r, {})
        dangme_label = info.get("dangme", unit) if info else unit

    rows = []
    for name, cps, dang, brit, cat in UNITS:
        val = cowries / cps
        rows.append({
            "name": name,
            "value": val,
            "dangme": dang or "-",
            "category": CATEGORIES.get(cat, cat),
            "cat_key": cat,
            "note": brit,
        })

    string_rows = []
    for sm_name, strs, sm_brit in STRING_MULTS:
        val = cowries / (strs * 40)
        string_rows.append({
            "name": sm_name,
            "value": val,
            "note": sm_brit,
            "strings": strs,
            "cowries": strs * 40,
        })

    summary = {
        "cowries": cowries,
        "age": cowries / 2,
        "meu": cowries / 12,
        "strings": cowries / 40,
        "pence": cowries / 160,
        "shillings": cowries / 1920,
        "pounds": cowries / 38400,
    }

    return {
        "amount": amount,
        "unit": unit,
        "dangme_label": dangme_label,
        "total_cowries": cowries,
        "rows": rows,
        "string_rows": string_rows,
        "summary": summary,
    }


def get_table_data():
    units_data = []
    for name, cps, dang, brit, cat in UNITS:
        units_data.append({
            "name": name,
            "cowries": cps,
            "dangme": dang or "-",
            "note": brit,
            "category": CATEGORIES.get(cat, cat),
            "cat_key": cat,
        })
    strings_data = []
    for sm_name, strs, brit in STRING_MULTS:
        strings_data.append({
            "name": sm_name,
            "strings": strs,
            "cowries": strs * 40,
            "note": brit,
        })
    return {"units": units_data, "string_mults": strings_data, "categories": CATEGORIES}


def get_units_list():
    return [{
        "name": name,
        "cowries": cps,
        "dangme": dang or "-",
        "note": brit,
        "category": CATEGORIES.get(cat, cat),
        "cat_key": cat,
    } for name, cps, dang, brit, cat in UNITS]
