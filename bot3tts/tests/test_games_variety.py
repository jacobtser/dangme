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
        assert len(q["dangme"].split()) <= 3
        assert len(q["options"]) == 4
        assert q["dangme"] not in seen
        seen.add(q["dangme"])


def test_math_has_four_options():
    from game_math import get_math_game

    for level in (1, 4, 6):
        q = get_math_game().get_question(level, "english")
        assert len(q["options"]) == 4
        assert str(q["correct_answer"]) in [str(o) for o in q["options"]]
