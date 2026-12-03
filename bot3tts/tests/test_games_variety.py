"""Games must not repeat themselves and must offer four choices."""

import json
from pathlib import Path

LEXICON = json.loads(
    (Path(__file__).resolve().parents[1] / "data" / "game_lexicon.json").read_text(encoding="utf-8")
)
SOURCE = {k: v["english"] for k, v in LEXICON["words"].items() if (v["score"] or 0) >= 0.6}
SOURCE.update({k: [v["english"]] for k, v in LEXICON["sentences"].items() if (v["score"] or 0) >= 0.75})


def test_daily_challenge_has_ten_different_questions_with_four_options():
    from game_dailychallenge import DailyChallenge

    game = DailyChallenge(SOURCE)
    questions = [game.get_challenge(index=i) for i in range(10)]
    keys = {(q["mode"], q["correct_answer"], q.get("question") or q.get("sentence")) for q in questions}
    assert len(keys) == 10
    for q in questions:
        assert len(q["options"]) == 4
        assert q["correct_answer"] in q["options"]
        assert len({str(o).casefold() for o in q["options"]}) == 4
    # Same day, same index: same question for everyone.
    assert game.get_challenge(index=3)["correct_answer"] == questions[3]["correct_answer"]


def test_boggle_boards_differ_and_hold_words():
    from game_boggle import DangmeBoggle

    game = DangmeBoggle(SOURCE)
    boards = [game.generate_board(4) for _ in range(6)]
    assert all(board["possible_count"] >= 3 for board in boards)
    assert len({tuple(map(tuple, board["grid"])) for board in boards}) == 6


def test_vocabulary_quiz_uses_words_and_skips_recent_ones():
    from game_vocab import DangmeVocabGame

    game = DangmeVocabGame(SOURCE)
    seen = set()
    for _ in range(20):
        q = game.get_question("medium", exclude=seen)
        assert 1 <= len(q["dangme"].split()) <= 8
        assert len(q["options"]) == 4
        assert q["dangme"] not in seen
        seen.add(q["dangme"])


def test_math_has_four_options():
    from game_math import get_math_game

    for level in (1, 4, 6):
        q = get_math_game().get_question(level, "english")
        assert len(q["options"]) == 4
        assert str(q["correct_answer"]) in [str(o) for o in q["options"]]


def test_picture_game_four_options_one_name_per_thing():
    import collections

    from game_picture import get_picture_game

    game = get_picture_game()
    library = [e for entries in game.entries.values() for e in entries if e.get("file")]
    names = collections.defaultdict(set)
    for e in library:
        names[e["english"].strip().casefold()].add(e["dangme"])
    for _ in range(150):
        p2w = game.get_question(mode="p2w")
        assert len(p2w["options"]) == 4
        same_thing = names.get(p2w["english"].strip().casefold(), set())
        assert len([o for o in p2w["options"] if o in same_thing]) == 1
        w2p = game.get_question(mode="w2p")
        assert len({o["english"].strip().casefold() for o in w2p["options"]}) == 4


def test_minimal_pairs_has_six_intonation_options():
    from game_minimalpairs import MinimalPairsGame

    game = MinimalPairsGame(SOURCE)
    for _ in range(10):
        q = game.get_question()
        assert len(q["options"]) == 6
        assert q["correct_answer"] in q["options"]
        assert len({str(o).casefold() for o in q["options"]}) == 6


def test_boggle_check_matches_whole_tiles():
    from routes import _boggle_word_on_board
    grid = [["b", "ɛ́", "x"], ["y", "ɛ", "z"], ["q", "kp", "o"]]
    assert _boggle_word_on_board("bɛ́ɛ", grid)
    assert _boggle_word_on_board("ɛkpo", grid)
    assert not _boggle_word_on_board("bɛɛ", grid)
    assert not _boggle_word_on_board("bɛ́ɛ́", grid)


def test_tts_units_join_without_inner_silence():
    import numpy as np
    from routes import tighten_unit
    sr = 16000
    tone = (0.3 * np.sin(np.arange(int(sr * 0.15)) * 2 * np.pi * 220 / sr)).astype(np.float32)
    quiet = np.zeros(int(sr * 0.2), dtype=np.float32)
    unit = np.concatenate([quiet, tone, quiet, tone, quiet])
    out = tighten_unit(unit, sr)
    # Edges trimmed, the 200 ms inside pause shortened to about 30 ms,
    # and both voiced parts kept.
    assert 0.30 * sr <= len(out) <= 0.35 * sr + 400
