import random
import logging
import unicodedata

logger = logging.getLogger(__name__)

VERB_CONJUGATIONS = {
    'ye': {'present': 'ye', 'past': 'ye', 'future': 'ma ye', 'habitual': 'yeɔ', 'progressive': 'ye ngɛ', 'perfect': 'ye kɛ'},
    'he': {'present': 'he', 'past': 'he', 'future': 'ma he', 'habitual': 'heɔ', 'progressive': 'he ngɛ', 'perfect': 'he kɛ'},
    'ba': {'present': 'ba', 'past': 'bá', 'future': 'ma ba', 'habitual': 'baa', 'progressive': 'ba ngɛ', 'perfect': 'ba kɛ'},
    'ho': {'present': 'ho', 'past': 'hó', 'future': 'ma ho', 'habitual': 'hoɔ', 'progressive': 'ho ngɛ', 'perfect': 'ho kɛ'},
    'nu': {'present': 'nu', 'past': 'nú', 'future': 'ma nu', 'habitual': 'nuɔ', 'progressive': 'nu ngɛ', 'perfect': 'nu kɛ'},
    'kane': {'present': 'kane', 'past': 'kánɛ', 'future': 'ma kane', 'habitual': 'kaneɔ', 'progressive': 'kane ngɛ', 'perfect': 'kane kɛ'},
    'wie': {'present': 'wie', 'past': 'wíɛ', 'future': 'ma wie', 'habitual': 'wieɔ', 'progressive': 'wie ngɛ', 'perfect': 'wie kɛ'},
    'sumo': {'present': 'sumo', 'past': 'súmɔ', 'future': 'ma sumo', 'habitual': 'sumoɔ', 'progressive': 'sumo ngɛ', 'perfect': 'sumo kɛ'},
    'ngma': {'present': 'ngma', 'past': 'ngmá', 'future': 'ma ngma', 'habitual': 'ngmaɔ', 'progressive': 'ngma ngɛ', 'perfect': 'ngma kɛ'},
    'nyɛ': {'present': 'nyɛ', 'past': 'nyɛ́', 'future': 'ma nyɛ', 'habitual': 'nyɛɔ', 'progressive': 'nyɛ ngɛ', 'perfect': 'nyɛ kɛ'},
}

TENSES = ['present', 'past', 'future', 'habitual', 'progressive', 'perfect']
TENSE_LABELS = {
    'present': 'Present (O ye)',
    'past': 'Past (O ye ní)',
    'future': 'Future (Ma ye)',
    'habitual': 'Habitual (Yeɔ)',
    'progressive': 'Progressive (Ye ngɛ)',
    'perfect': 'Perfect (Ye kɛ)'
}

class VerbConjugationGame:
    def __init__(self, vocab_source):
        logger.info(f"Verb Conjugation loaded {len(VERB_CONJUGATIONS)} verbs")

    def get_question(self, difficulty='medium'):
        verb = random.choice(list(VERB_CONJUGATIONS.keys()))
        tense = random.choice(TENSES)
        correct = VERB_CONJUGATIONS[verb][tense]

        # Prefer confusable forms: same verb different tense, then same tense different verb.
        distractors = []
        for t in TENSES:
            f = VERB_CONJUGATIONS[verb][t]
            if f != correct and f not in distractors:
                distractors.append(f)
        for v, forms in VERB_CONJUGATIONS.items():
            f = forms.get(tense)
            if f and f != correct and f not in distractors:
                distractors.append(f)
        random.shuffle(distractors)
        options = [correct] + distractors[:3]
        random.shuffle(options)

        return {
            'success': True,
            'verb': verb,
            'verb_english': verb,
            'tense': tense,
            'tense_label': TENSE_LABELS.get(tense, tense),
            'correct_answer': correct,
            'options': options,
            'difficulty': difficulty
        }

    def check_answer(self, answer, correct_answer):
        return unicodedata.normalize('NFC', answer.strip().lower()) == unicodedata.normalize('NFC', correct_answer.strip().lower())


_game_instance = None
def get_verb_conjugation_game():
    global _game_instance
    if _game_instance is None:
        _game_instance = VerbConjugationGame({})
    return _game_instance
