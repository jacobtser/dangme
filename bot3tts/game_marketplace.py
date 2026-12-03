import random
import logging
import unicodedata

logger = logging.getLogger(__name__)

class MarketplaceGame:
    def __init__(self, vocab_source):
        self.vocab = vocab_source
        self.scenarios = self._build_scenarios()
        logger.info(f"Marketplace game built {len(self.scenarios)} scenarios from system data")

    def _build_scenarios(self):
        v = self.vocab
        scenarios = []

        greeting_phrases = {
            'I ngã́ã́ mo': 'Good morning',
            'I ngã́ã́ nyɛ': 'Good morning (plural)',
            'Nyɛɛ je mi atuu': 'You are welcome',
            'Ko hao': "Don't worry",
        }
        query_phrases = {
            'Kɛ o ngɛ ha kɛɛ?': 'How are you?',
            'Jije o je?': 'Where are you from?',
            'Mɛ̃́nĩ́ jí ó biɛ': 'What is your name?',
            'Jije o yaa?': 'Where are you going?',
        }
        request_phrases = {
            'Ha mi nyũ̄': 'Give me water',
            'Kpa mo pɛɛ ha mi': 'Please help me',
            'Kpa mo pɛɛ': 'Please',
            'I suɔ nɛ ma ha mo': 'I want to give you',
        }
        market_phrases = {
            'O ngɛ hluīhĩ̄ ló?': 'Do you have eggs?',
            'Mɛ̃́nĩ́ o ngɛ hlae?': 'What are you looking for?',
            'E he wo': 'It is expensive',
            'I ma he mɔle': 'I want to buy rice',
        }
        direction_phrases = {
            'Jije o we ɔ ngɛ?': 'Where is your house?',
            'Jije e ngɛ?': 'Where is it?',
            'Jije ɔ ngɛ?': 'Where is the place?',
        }
        thanks_phrases = {
            'I na mo si': 'Thank you',
            'Nyɛɛ je mi atuu': 'You are welcome',
            'I na nyɛ si': 'Thank you (plural)',
        }
        reassurance_phrases = {
            'Ko hao': "Don't worry",
            'Koo hao': "Don't worry (polite)",
            'Koo gbe o he': "Don't be afraid",
        }

        scenarios.append({
            'title': 'Greeting an Elder',
            'context': 'You meet your grandmother in the morning. What do you say?',
            'options': [
                {'text': 'I ngã́ã́ mo', 'is_correct': True, 'feedback': 'Correct! "I ngã́ã́ mo" means "Good morning" in Dangme.'},
                {'text': 'Yoo! Wokay!', 'is_correct': False, 'feedback': 'Too casual for greeting an elder. Use a proper Dangme greeting.'},
                {'text': 'Hello, how are you?', 'is_correct': False, 'feedback': 'Try using Dangme to show respect to your elder.'},
                {'text': 'Nyɛɛ je mi atuu', 'is_correct': False, 'feedback': '"Nyɛɛ je mi atuu" means "You are welcome", not a morning greeting.'},
            ]
        })
        scenarios.append({
            'title': 'Asking How Someone Is',
            'context': 'You meet a friend and want to ask how they are doing.',
            'options': [
                {'text': 'Kɛ o ngɛ ha kɛɛ?', 'is_correct': True, 'feedback': 'Correct! "Kɛ o ngɛ ha kɛɛ?" = "How are you?" in Dangme.'},
                {'text': 'Jije o je?', 'is_correct': False, 'feedback': '"Jije o je?" = "Where are you from?" — wrong question.'},
                {'text': 'Mɛ̃́nĩ́ jí ó biɛ', 'is_correct': False, 'feedback': '"Mɛ̃́nĩ́ jí ó biɛ" = "What is your name?" — not how you ask how someone is.'},
                {'text': 'O ye nĩ́ ló?', 'is_correct': False, 'feedback': '"O ye nĩ́ ló?" = "Have you eaten?" — a different question entirely.'},
            ]
        })
        scenarios.append({
            'title': 'Introducing Yourself',
            'context': 'You meet someone new at a gathering. Introduce yourself.',
            'options': [
                {'text': 'Imi ji Yosef', 'is_correct': True, 'feedback': 'Correct! "Imi ji [name]" means "I am [name]" in Dangme.'},
                {'text': 'Hello, I am Name.', 'is_correct': False, 'feedback': 'Use Dangme to make a better impression!'},
                {'text': 'Mɛ̃́nĩ́ jí ó biɛ', 'is_correct': False, 'feedback': '"Mɛ̃́nĩ́ jí ó biɛ" = "What is your name?" — you are introducing yourself, not asking.'},
                {'text': 'Jije o je?', 'is_correct': False, 'feedback': '"Jije o je?" = "Where are you from?" — wrong for introducing yourself.'},
            ]
        })
        scenarios.append({
            'title': 'Asking for Water',
            'context': 'You are thirsty and want to ask someone for water politely.',
            'options': [
                {'text': 'Ha mi nyũ̄', 'is_correct': True, 'feedback': 'Correct! "Ha mi nyũ̄" = "Give me water" — a polite request.'},
                {'text': 'Nyũ̄ ngɛ', 'is_correct': False, 'feedback': '"Nyũ̄ ngɛ" = "There is water" — you are stating a fact, not requesting.'},
                {'text': 'Nyũ̄ be', 'is_correct': False, 'feedback': '"Nyũ̄ be" = "There is no water" — the opposite of what you need!'},
                {'text': 'I ye nĩ́ momo', 'is_correct': False, 'feedback': '"I ye nĩ́ momo" = "I have eaten already" — you need water, not food.'},
            ]
        })
        scenarios.append({
            'title': 'At the Market — Looking for Eggs',
            'context': 'You are at the market and want to ask if a seller has eggs.',
            'options': [
                {'text': 'O ngɛ hluīhĩ̄ ló?', 'is_correct': True, 'feedback': 'Correct! "O ngɛ hluīhĩ̄ ló?" = "Do you have eggs?"'},
                {'text': 'Mɛ̃́nĩ́ o ngɛ hlae?', 'is_correct': False, 'feedback': '"Mɛ̃́nĩ́ o ngɛ hlae?" = "What are you looking for?" — the seller asks you.'},
                {'text': 'E he wo', 'is_correct': False, 'feedback': '"E he wo" = "It is expensive" — you haven\'t asked about the price yet.'},
                {'text': 'I ma he mɔle', 'is_correct': False, 'feedback': '"I ma he mɔle" = "I want to buy rice" — you want eggs, not rice!'},
            ]
        })
        scenarios.append({
            'title': 'Asking for Help',
            'context': 'You are carrying heavy bags and need someone to help you.',
            'options': [
                {'text': 'Kpa mo, o maa ye bua mi lo?', 'is_correct': True, 'feedback': 'Correct! "Kpa mo, o maa ye bua mi lo?" is a polite way to ask, "Please, will you help me?"'},
                {'text': 'Kpa mo pɛɛ ha mi', 'is_correct': False, 'feedback': '"Kpa mo pɛɛ ha mi" is also polite, but the best fit here is "Kpa mo, o maa ye bua mi lo?"'},
                {'text': 'Ha mi nyũ̄', 'is_correct': False, 'feedback': '"Ha mi nyũ̄" = "Give me water" - you need help, not water.'},
                {'text': 'I be sika', 'is_correct': False, 'feedback': '"I be sika" = "I have no money" - not related to asking for help.'},
            ]
        })
        scenarios.append({
            'title': 'Asking for Directions',
            'context': 'You are looking for your friend\'s house. How do you ask?',
            'options': [
                {'text': 'Jije o we ɔ ngɛ?', 'is_correct': True, 'feedback': 'Correct! "Jije o we ɔ ngɛ?" = "Where is your house?"'},
                {'text': 'Jije e ngɛ?', 'is_correct': False, 'feedback': '"Jije e ngɛ?" = "Where is he/it?" — not specific enough.'},
                {'text': 'Jije o je?', 'is_correct': False, 'feedback': '"Jije o je?" = "Where are you from?" — you need directions, not origin.'},
                {'text': 'Jije o yaa?', 'is_correct': False, 'feedback': '"Jije o yaa?" = "Where are you going?" — wrong question.'},
            ]
        })
        scenarios.append({
            'title': 'Saying Thank You',
            'context': 'Someone just helped you carry your bags. How do you thank them?',
            'options': [
                {'text': 'I na mo si', 'is_correct': True, 'feedback': 'Correct! "I na mo si" = "Thank you" in Dangme.'},
                {'text': 'Thank you.', 'is_correct': False, 'feedback': 'While understood, saying it in Dangme is more appreciated.'},
                {'text': 'Ko hao', 'is_correct': False, 'feedback': '"Ko hao" = "Don\'t worry" — you want to thank, not reassure.'},
                {'text': 'Nyɛɛ je mi atuu', 'is_correct': False, 'feedback': '"Nyɛɛ je mi atuu" = "You are welcome" — the response to "thank you".'},
            ]
        })
        scenarios.append({
            'title': 'Receiving Your Change',
            'context': 'The seller gives you your change after you buy something.',
            'options': [
                {'text': 'O sedã́nĩmĩ̄ jí nɛ ɔ', 'is_correct': True, 'feedback': 'Correct! The seller says "This is your change."'},
                {'text': 'E he wo', 'is_correct': False, 'feedback': '"E he wo" = "It is expensive" — you are being given change, not complaining.'},
                {'text': 'I na mo si', 'is_correct': False, 'feedback': '"I na mo si" = "Thank you" — appropriate but this tests what the SELLER says.'},
                {'text': 'Mɛ̃́nĩ́ o ngɛ hlae?', 'is_correct': False, 'feedback': '"Mɛ̃́nĩ́ o ngɛ hlae?" = "What are you looking for?" — asked earlier.'},
            ]
        })
        scenarios.append({
            'title': 'Reassuring Someone',
            'context': 'Your friend is worried about something. You want to tell them not to worry.',
            'options': [
                {'text': 'Ko hao', 'is_correct': True, 'feedback': 'Correct! "Ko hao" = "Don\'t worry" — a reassuring phrase in Dangme.'},
                {'text': 'I na mo si', 'is_correct': False, 'feedback': '"I na mo si" = "Thank you" — not the right phrase for reassurance.'},
                {'text': 'Kɛ o ngɛ ha kɛɛ?', 'is_correct': False, 'feedback': '"Kɛ o ngɛ ha kɛɛ?" = "How are you?" — you should reassure, not ask.'},
                {'text': 'O maa ye bua mi lo?', 'is_correct': False, 'feedback': '"O maa ye bua mi lo?" = "Will you help me?" — you are asking for help, not reassuring.'},
            ]
        })
        scenarios.append({
            'title': 'At the Market — Bargaining',
            'context': 'The seller says a price that seems too high. How do you respond?',
            'options': [
                {'text': 'E he wo! Jeee jã?', 'is_correct': True, 'feedback': 'Correct! "E he wo! Jeee jã?" means "It is expensive! Isn\'t it?"'},
                {'text': 'I ma he', 'is_correct': False, 'feedback': '"I ma he" = "I will buy" — you are agreeing, not bargaining.'},
                {'text': 'Ha mi', 'is_correct': False, 'feedback': '"Ha mi" = "Give me" — too direct for bargaining.'},
                {'text': 'O ngɛ la?', 'is_correct': False, 'feedback': '"O ngɛ la?" = "Do you have fire?" — completely wrong context.'},
            ]
        })
        scenarios.append({
            'title': 'Asking for the Price',
            'context': 'You see something you like at the market. How do you ask the price?',
            'options': [
                {'text': 'E he ji mɛ̃́nĩ́?', 'is_correct': True, 'feedback': 'Correct! "E he ji mɛ̃́nĩ́?" = "What is the price?"'},
                {'text': 'Ha mi', 'is_correct': False, 'feedback': '"Ha mi" = "Give me" — you need to ask the price first.'},
                {'text': 'I suɔ nɛ ma he', 'is_correct': False, 'feedback': '"I suɔ nɛ ma he" = "I want to buy" — good, but ask the price first.'},
                {'text': 'O ngɛ sika lo?', 'is_correct': False, 'feedback': '"O ngɛ sika lo?" = "Do you have money?" — wrong person to ask.'},
            ]
        })
        scenarios.append({
            'title': 'Politely Refusing',
            'context': 'Someone offers you food but you are not hungry. How do you politely decline?',
            'options': [
                {'text': 'I na mo si, se i ye nĩ́ momo', 'is_correct': True, 'feedback': 'Correct! "Thank you, but I have eaten already" — polite refusal.'},
                {'text': 'Ní', 'is_correct': False, 'feedback': '"Ní" = "Food" — not a complete response.'},
                {'text': 'Jeee', 'is_correct': False, 'feedback': '"Jeee" = "No" — too abrupt. Use a polite phrase.'},
                {'text': 'I be nyɛe', 'is_correct': False, 'feedback': '"I be nyɛe" = "I cannot" — not the right context for refusing food.'},
            ]
        })
        scenarios.append({
            'title': 'Apologizing',
            'context': 'You accidentally step on someone\'s foot. What do you say?',
            'options': [
                {'text': 'Kpa mo pɛɛ, i pee lɛ ngɛ ye fɔli sa', 'is_correct': True, 'feedback': 'Correct! "Kpa mo pɛɛ" means "Please forgive me" — a polite apology.'},
                {'text': 'Kɛ o ngɛ ha kɛɛ?', 'is_correct': False, 'feedback': 'You should apologize, not ask how they are.'},
                {'text': 'I na mo si', 'is_correct': False, 'feedback': '"I na mo si" = "Thank you" — wrong sentiment.'},
                {'text': 'Ko hao', 'is_correct': False, 'feedback': '"Ko hao" = "Don\'t worry" — you are reassuring instead of apologizing.'},
            ]
        })
        scenarios.append({
            'title': 'Congratulating Someone',
            'context': 'Your friend just passed an important exam. How do you congratulate them?',
            'options': [
                {'text': 'E nyã tá! O pee lɛ saminya', 'is_correct': True, 'feedback': 'Correct! "E nyã tá" means "Well done!" in Dangme.'},
                {'text': 'I na mo si', 'is_correct': False, 'feedback': '"I na mo si" = "Thank you" — you should congratulate, not thank.'},
                {'text': 'Ko hao', 'is_correct': False, 'feedback': '"Ko hao" = "Don\'t worry" — your friend succeeded, no need to reassure.'},
                {'text': 'Kɛ o ngɛ ha kɛɛ?', 'is_correct': False, 'feedback': '"Kɛ o ngɛ ha kɛɛ?" = "How are you?" — not a congratulation.'},
            ]
        })
        scenarios.append({
            'title': 'Asking for Permission',
            'context': 'You want to borrow a book from your friend. How do you ask politely?',
            'options': [
                {'text': 'Anɛ ma nyɛ ma ngɔ o womi ɔ lo?', 'is_correct': True, 'feedback': 'Correct! "Anɛ ma nyɛ ma ngɔ o womi ɔ lo?" = "May I take your book?"'},
                {'text': 'Ha mi womi ɔ', 'is_correct': False, 'feedback': 'Too direct. Use a polite request form.'},
                {'text': 'I ma he womi ɔ', 'is_correct': False, 'feedback': '"I ma he womi ɔ" = "I will buy the book" — you want to borrow, not buy.'},
                {'text': 'Womi ɔ ngɛ jije?', 'is_correct': False, 'feedback': '"Womi ɔ ngɛ jije?" = "Where is the book?" — you want to borrow, not find.'},
            ]
        })
        scenarios.append({
            'title': 'Expressing Pain',
            'context': 'You have a headache and need to tell someone.',
            'options': [
                {'text': 'Ye yi mi ngɛ mi yeɔ', 'is_correct': True, 'feedback': 'Correct! "Ye yi mi ngɛ mi yeɔ" = "My head is hurting me."'},
                {'text': 'I ngɛ gbaa', 'is_correct': False, 'feedback': '"I ngɛ gbaa" = "I am sleeping" — not what you want to say.'},
                {'text': 'I ye nĩ́ momo', 'is_correct': False, 'feedback': '"I ye nĩ́ momo" = "I have eaten already" — not related.'},
                {'text': 'Ko hao', 'is_correct': False, 'feedback': '"Ko hao" = "Don\'t worry" — you should express your pain, not reassure.'},
            ]
        })
        scenarios.append({
            'title': 'Bidding Farewell',
            'context': 'You are leaving a gathering. How do you say goodbye?',
            'options': [
                {'text': 'Yoo! I hoo. Nyɛɛ hoo', 'is_correct': True, 'feedback': 'Correct! "I hoo" means "I am going" and "Nyɛɛ hoo" = "You all go" for farewell.'},
                {'text': 'Ba!', 'is_correct': False, 'feedback': '"Ba!" = "Come!" — you are leaving, not arriving.'},
                {'text': 'I na mo si', 'is_correct': False, 'feedback': '"I na mo si" = "Thank you" — appropriate but not a farewell.'},
                {'text': 'Kɛ o ngɛ ha kɛɛ?', 'is_correct': False, 'feedback': 'You are leaving, not asking how they are.'},
            ]
        })

        return scenarios

    def get_question(self, difficulty='medium'):
        scenario = random.choice(self.scenarios)
        options = scenario['options'][:]
        random.shuffle(options)
        correct_answer = next((opt['text'] for opt in options if opt['is_correct']), '')
        return {
            'success': True,
            'title': scenario['title'],
            'context': scenario['context'],
            'options': options,
            'correct_answer': correct_answer,
            'difficulty': difficulty
        }

    def check_answer(self, answer_text):
        answer_text = answer_text.strip()
        for s in self.scenarios:
            for opt in s['options']:
                if opt['text'] == answer_text:
                    return {'is_correct': opt['is_correct'], 'feedback': opt['feedback']}
        return {'is_correct': False, 'feedback': 'Answer not recognized.'}

_game_instance = None
def get_marketplace_game():
    global _game_instance
    if _game_instance is None:
        _game_instance = MarketplaceGame({})
    return _game_instance
