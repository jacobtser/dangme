#!/usr/bin/env python3
"""
Find and fix entries in nouns_categorized.json where Dangme words
have been mixed into the English field.

Pattern: english field contains "DangmeWord EnglishTranslation"
Fix: Move DangmeWord to dangme field, keep only EnglishTranslation in english field.
"""

import json
import re
import unicodedata

DANGME_FILE = 'static/game_images/NOUNS CATEGORIZED/nouns_categorized.json'

# Characters that indicate a Dangme word (tone marks, nasal marks, special vowels)
DANGME_CHARS = set('áéɛíóɔúàèɛ̀ìòɔ̀ùãẽĩõũɛ̃̄́̃̀')


def has_dangme_chars(word):
    """Check if a word contains Dangme-specific characters."""
    return any(c in DANGME_CHARS for c in word)


def is_likely_dangme(word):
    """Heuristic: a word is likely Dangme if it contains tone marks, nasal marks,
    or special characters like ɔ/ɛ, and is NOT a common English word."""
    # Common English words that might look like Dangme
    common_english = {
        'the', 'a', 'an', 'and', 'or', 'of', 'in', 'on', 'at', 'to', 'for',
        'is', 'it', 'its', 'this', 'that', 'with', 'from', 'by', 'as', 'be',
        'are', 'was', 'were', 'has', 'had', 'have', 'but', 'not', 'you', 'we',
        'they', 'he', 'she', 'his', 'her', 'our', 'their', 'my', 'your',
        'can', 'will', 'do', 'did', 'does', 'so', 'if', 'no', 'yes', 'up',
        'out', 'all', 'one', 'two', 'new', 'old', 'big', 'small', 'red',
        'blue', 'green', 'black', 'white', 'brown', 'yellow', 'pink',
        'purple', 'orange', 'grey', 'gray', 'gold', 'silver', 'rock', 'sea',
        'land', 'water', 'fire', 'air', 'earth', 'sun', 'moon', 'star',
        'fish', 'bird', 'tree', 'flower', 'fruit', 'leaf', 'root', 'seed',
        'bone', 'skin', 'hair', 'blood', 'eye', 'ear', 'mouth', 'nose',
        'hand', 'foot', 'arm', 'leg', 'head', 'heart', 'tooth', 'tongue',
        'body', 'face', 'neck', 'chest', 'finger', 'nail', 'wing',
        'meat', 'soup', 'bread', 'milk', 'salt', 'oil', 'wine', 'beer',
        'yam', 'corn', 'rice', 'bean', 'pepper', 'onion', 'tomato',
        'chair', 'table', 'bed', 'box', 'pot', 'cup', 'bowl', 'plate',
        'knife', 'stick', 'rope', 'basket', 'cloth', 'shirt', 'dress',
        'gun', 'bell', 'drum', 'horn', 'axe', 'hoe', 'net', 'trap',
        'road', 'path', 'house', 'town', 'field', 'forest', 'hill', 'river',
        'stone', 'sand', 'mud', 'dust', 'cloud', 'rain', 'wind', 'storm',
        'day', 'night', 'morning', 'evening', 'today', 'tomorrow', 'yesterday',
        'man', 'woman', 'child', 'boy', 'girl', 'baby', 'mother', 'father',
        'brother', 'sister', 'son', 'daughter', 'husband', 'wife', 'family',
        'chief', 'king', 'queen', 'elder', 'priest', 'hunter', 'farmer',
        'dog', 'cat', 'cow', 'goat', 'sheep', 'horse', 'pig', 'monkey',
        'elephant', 'lion', 'leopard', 'hyena', 'rabbit', 'rat', 'mouse',
        'snake', 'frog', 'toad', 'turtle', 'crocodile', 'lizard', 'gecko',
        'eagle', 'hawk', 'owl', 'duck', 'dove', 'parrot', 'vulture',
        'crab', 'shark', 'whale', 'lobster', 'prawn', 'shrimp',
        'spider', 'ant', 'bee', 'fly', 'mosquito', 'butterfly', 'beetle',
        'worm', 'snail', 'scorpion', 'termite', 'cockroach', 'wasp',
        'moon', 'sun', 'star', 'sky', 'cloud', 'rain', 'wind', 'fire',
        'water', 'sea', 'ocean', 'lake', 'pool', 'well', 'spring',
        'tree', 'grass', 'bush', 'flower', 'fruit', 'seed', 'root',
        'wood', 'leaf', 'bark', 'branch', 'forest', 'garden',
        'gold', 'silver', 'copper', 'iron', 'lead', 'stone', 'rock',
        'mountain', 'hill', 'valley', 'plain', 'desert', 'island',
        'peninsula', 'coast', 'beach', 'shore', 'bank', 'delta',
        'animal', 'creature', 'beast', 'monster', 'spirit', 'ghost',
        'god', 'devil', 'angel', 'demon', 'soul', 'magic', 'charm',
        'war', 'peace', 'battle', 'fight', 'victory', 'defeat',
        'love', 'hate', 'joy', 'sorrow', 'pain', 'pleasure',
        'truth', 'lie', 'secret', 'mystery', 'wonder', 'miracle',
        'law', 'rule', 'custom', 'tradition', 'ritual', 'ceremony',
        'music', 'song', 'dance', 'story', 'poem', 'joke',
        'dream', 'vision', 'sign', 'symbol', 'mark', 'pattern',
        'color', 'shape', 'size', 'weight', 'height', 'length',
        'time', 'hour', 'minute', 'second', 'moment', 'age',
        'number', 'count', 'measure', 'scale', 'balance',
        'name', 'word', 'language', 'speech', 'writing', 'reading',
        'thought', 'idea', 'belief', 'opinion', 'feeling', 'emotion',
        'fear', 'anger', 'shame', 'pride', 'hope', 'faith',
        'health', 'sickness', 'strength', 'weakness', 'energy', 'power',
        'life', 'death', 'birth', 'growth', 'change', 'end',
        'beginning', 'middle', 'center', 'edge', 'boundary', 'limit',
        'front', 'back', 'top', 'bottom', 'inside', 'outside',
        'near', 'far', 'here', 'there', 'everywhere', 'nowhere',
        'always', 'never', 'sometimes', 'often', 'rarely', 'soon',
        'early', 'late', 'fast', 'slow', 'hard', 'soft', 'hot', 'cold',
        'warm', 'cool', 'dry', 'wet', 'clean', 'dirty', 'smooth', 'rough',
        'sharp', 'dull', 'heavy', 'light', 'loud', 'quiet', 'sweet', 'bitter',
        'sour', 'salty', 'bland', 'rich', 'poor', 'rich', 'poor',
        'good', 'bad', 'beautiful', 'ugly', 'perfect', 'flawed',
        'right', 'wrong', 'fair', 'unjust', 'cruel', 'kind',
        'brave', 'cowardly', 'wise', 'foolish', 'crazy', 'sane',
        'busy', 'lazy', 'careful', 'careless', 'honest', 'dishonest',
        'gentle', 'rough', 'polite', 'rude', 'humble', 'proud',
        'simple', 'complex', 'easy', 'difficult', 'possible', 'impossible',
        'certain', 'uncertain', 'sure', 'doubtful', 'obvious', 'hidden',
        'public', 'private', 'sacred', 'common', 'rare', 'unique',
        'normal', 'strange', 'familiar', 'foreign', 'native', 'alien',
        'ancient', 'modern', 'new', 'old', 'young', 'mature',
        'fresh', 'stale', 'raw', 'ripe', 'unripe', 'green',
        'ripe', 'rotten', 'spoiled', 'pure', 'mixed', 'blended',
        'whole', 'broken', 'damaged', 'repaired', 'fixed', 'loose',
        'tight', 'loose', 'firm', 'stable', 'unstable', 'balanced',
        'equal', 'uneven', 'regular', 'irregular', 'straight', 'curved',
        'flat', 'round', 'square', 'triangular', 'circular',
        'tall', 'short', 'long', 'wide', 'narrow', 'deep', 'shallow',
        'thick', 'thin', 'fat', 'lean', 'stout', 'slim',
        'strong', 'weak', 'powerful', 'powerless', 'active', 'passive',
        'alive', 'dead', 'living', 'sleeping', 'waking', 'dreaming',
        'eating', 'drinking', 'walking', 'running', 'flying', 'swimming',
        'climbing', 'falling', 'jumping', 'sitting', 'standing', 'lying',
        'working', 'playing', 'resting', 'waiting', 'hurrying', 'stopping',
        'starting', 'ending', 'beginning', 'finishing', 'completing',
        'building', 'destroying', 'creating', 'breaking', 'fixing', 'mending',
        'growing', 'shrinking', 'expanding', 'contracting', 'spreading',
        'collecting', 'gathering', 'scattering', 'dispersing', 'uniting',
        'dividing', 'separating', 'joining', 'connecting', 'linking',
        'opening', 'closing', 'covering', 'exposing', 'hiding', 'revealing',
        'showing', 'displaying', 'exhibiting', 'concealing', 'masking',
        'speaking', 'listening', 'hearing', 'seeing', 'looking', 'watching',
        'touching', 'feeling', 'smelling', 'tasting', 'sensing',
        'thinking', 'knowing', 'believing', 'doubting', 'wondering',
        'remembering', 'forgetting', 'learning', 'teaching', 'studying',
        'practicing', 'performing', 'competing', 'cooperating', 'helping',
        'harming', 'helping', 'serving', 'satisfying', 'pleasing',
        'disappointing', 'surprising', 'amazing', 'shocking', 'frightening',
        'calming', 'soothing', 'healing', 'hurting', 'curing', 'sickening',
        'saving', 'spending', 'wasting', 'using', 'saving', 'hoarding',
        'sharing', 'giving', 'receiving', 'taking', 'keeping', 'losing',
        'finding', 'searching', 'seeking', 'hiding', 'revealing',
        'showing', 'telling', 'asking', 'answering', 'questioning',
        'stating', 'declaring', 'announcing', 'proclaiming', 'whispering',
        'shouting', 'screaming', 'crying', 'laughing', 'smiling', 'frowning',
        'nodding', 'shaking', 'waving', 'pointing', 'gesturing',
        'touching', 'holding', 'releasing', 'dropping', 'throwing', 'catching',
        'hitting', 'beating', 'striking', 'punching', 'kicking', 'stabbing',
        'cutting', 'slicing', 'chopping', 'tearing', 'ripping', 'breaking',
        'bending', 'folding', 'twisting', 'turning', 'spinning', 'rolling',
        'sliding', 'gliding', 'flowing', 'pouring', 'dripping', 'splashing',
        'burning', 'melting', 'freezing', 'boiling', 'evaporating',
        'condensing', 'dissolving', 'mixing', 'blending', 'separating',
        'filtering', 'straining', 'sifting', 'sorting', 'organizing',
        'arranging', 'ordering', '排列', 'grouping', 'classifying',
        'categorizing', 'labeling', 'tagging', 'marking', 'naming',
        'calling', 'addressing', 'greeting', 'welcoming', 'farewell',
        'hello', 'goodbye', 'goodbye', 'farewell', 'welcome', 'thanks',
        'please', 'sorry', 'excuse', 'pardon', 'forgive', 'apologize',
        'congratulate', 'celebrate', 'mourn', 'grieve', 'lament',
        'rejoice', 'cheer', 'applaud', 'praise', 'blame', 'criticize',
        'compliment', 'insult', 'flatter', 'deceive', 'trick', 'fool',
        'cheat', 'steal', 'rob', 'plunder', 'loot', 'pillage',
        'destroy', 'ruin', 'wreck', 'smash', 'crush', 'flatten',
        'level', 'raise', 'lift', 'lower', 'drop', 'sink', 'float',
        'rise', 'fall', 'ascend', 'descend', 'climb', 'plunge',
        'dive', 'soar', 'hover', 'flutter', 'flap', 'glide',
        'sail', 'row', 'paddle', 'steer', 'navigate', 'guide',
        'lead', 'follow', 'chase', 'pursue', 'escape', 'flee',
        'hide', 'seek', 'search', 'find', 'discover', 'explore',
        'invent', 'create', 'make', 'build', 'construct', 'design',
        'plan', 'plot', 'scheme', 'conspire', 'collaborate', 'cooperate',
        'compete', 'fight', 'battle', 'war', 'conflict', 'struggle',
        'argue', 'debate', 'discuss', 'negotiate', 'mediate', 'arbitrate',
        'judge', 'sentence', 'punish', 'reward', 'forgive', 'pardon',
        'free', 'imprison', 'capture', 'arrest', 'detain', 'release',
        'save', 'rescue', 'deliver', 'protect', 'defend', 'guard',
        'attack', 'assault', 'invade', 'conquer', 'defeat', 'surrender',
        'yield', 'submit', 'resist', 'rebel', 'revolt', 'riot',
        'strike', 'protest', 'march', 'demonstrate', 'petition', 'appeal',
        'vote', 'elect', 'appoint', 'nominate', 'candidate', 'campaign',
        'govern', 'rule', 'lead', 'manage', 'direct', 'control',
        'command', 'order', 'instruct', 'teach', 'educate', 'train',
        'learn', 'study', 'research', 'investigate', 'examine', 'inspect',
        'analyze', 'evaluate', 'assess', 'judge', 'rate', 'rank',
        'grade', 'score', 'mark', 'grade', 'pass', 'fail',
        'succeed', 'fail', 'win', 'lose', 'draw', 'tie',
        'equal', 'match', 'correspond', 'differ', 'vary', 'change',
        'remain', 'stay', 'leave', 'depart', 'arrive', 'return',
        'go', 'come', 'bring', 'take', 'carry', 'transport',
        'send', 'receive', 'deliver', 'mail', 'post', 'ship',
        'transport', 'transfer', 'move', 'shift', 'relocate', 'resettle',
        'migrate', 'travel', 'journey', 'voyage', 'tour', 'expedition',
        'explore', 'discover', 'find', 'lose', 'miss', 'search',
        'seek', 'look', 'see', 'watch', 'observe', 'notice',
        'glance', 'stare', 'gaze', 'peer', 'peek', 'peek',
        'spy', 'watch', 'monitor', 'survey', 'scan', 'browse',
        'read', 'write', 'speak', 'listen', 'hear', 'talk',
        'chat', 'converse', 'discuss', 'debate', 'argue', 'fight',
        'battle', 'war', 'peace', 'truce', 'ceasefire', 'surrender',
        'victory', 'defeat', 'success', 'failure', 'triumph', 'disaster',
        'miracle', 'wonder', 'marvel', 'spectacle', 'sight', 'scene',
        'view', 'landscape', 'panorama', 'vista', 'horizon', 'sky',
        'heaven', 'paradise', 'hell', 'purgatory', 'limbo', 'abyss',
        'void', 'emptiness', 'nothingness', 'infinity', 'eternity', 'time',
        'space', 'matter', 'energy', 'force', 'power', 'strength',
        'weakness', 'fragility', 'durability', 'permanence', 'transience',
        'change', 'stability', 'chaos', 'order', 'complexity', 'simplicity',
        'beauty', 'ugliness', 'harmony', 'discord', 'balance', 'imbalance',
        'equality', 'inequality', 'justice', 'injustice', 'fairness', 'unfairness',
        'truth', 'falsehood', 'honesty', 'dishonesty', 'sincerity', 'hypocrisy',
        'courage', 'cowardice', 'bravery', 'fear', 'boldness', 'timidity',
        'wisdom', 'folly', 'knowledge', 'ignorance', 'intelligence', 'stupidity',
        'creativity', 'unoriginality', 'imagination', 'reality', 'fantasy', 'illusion',
        'dream', 'nightmare', 'vision', 'hallucination', 'delusion', 'truth',
        'fact', 'fiction', 'myth', 'legend', 'folklore', 'history',
        'past', 'present', 'future', 'memory', 'anticipation', 'expectation',
        'hope', 'despair', 'optimism', 'pessimism', 'faith', 'doubt',
        'belief', 'disbelief', 'trust', 'suspicion', 'confidence', 'fear',
        'love', 'hate', 'affection', 'hostility', 'friendship', 'enmity',
        'kindness', 'cruelty', 'mercy', 'severity', 'compassion', 'indifference',
        'generosity', 'greed', 'charity', 'selfishness', 'altruism', 'egoism',
        'patience', 'impatience', 'tolerance', 'intolerance', 'acceptance', 'rejection',
        'approval', 'disapproval', 'praise', 'blame', 'compliment', 'criticism',
        'encouragement', 'discouragement', 'support', 'opposition', 'help', 'hindrance',
        'cooperation', 'competition', 'collaboration', 'rivalry', 'alliance', 'conflict',
        'peace', 'war', 'harmony', 'discord', 'unity', 'division',
        'agreement', 'disagreement', 'consensus', 'controversy', 'compromise', 'deadlock',
        'solution', 'problem', 'answer', 'question', 'mystery', 'enigma',
        'puzzle', 'riddle', 'conundrum', 'dilemma', 'predicament', 'quandary',
        'challenge', 'obstacle', 'hurdle', 'barrier', 'impediment', 'hindrance',
        'opportunity', 'chance', 'possibility', 'probability', 'certainty', 'impossibility',
        'risk', 'danger', 'safety', 'security', 'peril', 'protection',
        'threat', 'menace', 'warning', 'alert', 'alarm', 'siren',
        'signal', 'sign', 'symbol', 'mark', 'indicator', 'omen',
        'portent', 'prediction', 'prophecy', 'forecast', 'projection', 'estimation',
        'guess', 'estimate', 'calculation', 'measurement', 'assessment', 'evaluation',
        'analysis', 'examination', 'inspection', 'investigation', 'research', 'study',
        'survey', 'poll', 'census', 'count', 'tally', 'total',
        'sum', 'average', 'mean', 'median', 'mode', 'range',
        'variance', 'standard', 'norm', 'exception', 'anomaly', 'irregularity',
        'pattern', 'regularity', 'consistency', 'inconsistency', 'variation', 'deviation',
        'trend', 'direction', 'course', 'path', 'route', 'way',
        'road', 'street', 'avenue', 'boulevard', 'lane', 'alley',
        'highway', 'freeway', 'expressway', 'tollway', 'turnpike', 'motorway',
        'bridge', 'tunnel', 'overpass', 'underpass', 'intersection', 'junction',
        'corner', 'bend', 'curve', 'turn', 'loop', 'circle',
        'square', 'rectangle', 'triangle', 'polygon', 'circle', 'oval',
        'sphere', 'cube', 'cylinder', 'cone', 'pyramid', 'prism',
        'shape', 'form', 'figure', 'outline', 'silhouette', 'shadow',
        'light', 'darkness', 'shadow', 'shade', 'gloom', 'twilight',
        'dawn', 'dusk', 'sunrise', 'sunset', 'noon', 'midnight',
        'morning', 'afternoon', 'evening', 'night', 'day', 'week',
        'month', 'year', 'decade', 'century', 'millennium', 'epoch',
        'era', 'age', 'period', 'phase', 'stage', 'step',
        'level', 'degree', 'extent', 'amount', 'quantity', 'number',
        'size', 'volume', 'mass', 'weight', 'density', 'thickness',
        'length', 'width', 'height', 'depth', 'distance', 'range',
        'area', 'surface', 'boundary', 'edge', 'border', 'margin',
        'center', 'middle', 'heart', 'core', 'essence', 'soul',
        'spirit', 'mind', 'body', 'flesh', 'blood', 'bone',
        'skin', 'hair', 'nail', 'tooth', 'eye', 'ear',
        'nose', 'mouth', 'tongue', 'lip', 'cheek', 'chin',
        'forehead', 'temple', 'jaw', 'neck', 'throat', 'shoulder',
        'chest', 'breast', 'back', 'spine', 'rib', 'hip',
        'arm', 'elbow', 'wrist', 'hand', 'finger', 'thumb',
        'leg', 'knee', 'ankle', 'foot', 'heel', 'toe',
        'heart', 'lung', 'liver', 'kidney', 'stomach', 'brain',
        'nerve', 'vein', 'artery', 'muscle', 'sinew', 'joint',
        'bone', 'marrow', 'cartilage', 'tendon', 'ligament', 'membrane',
        'skin', 'sweat', 'tear', 'saliva', 'blood', 'urine',
        'feces', 'phlegm', 'mucus', 'pus', 'wound', 'scar',
        'bruise', 'cut', 'scratch', 'bite', 'sting', 'burn',
        'blister', 'bump', 'swelling', 'inflammation', 'infection', 'disease',
        'illness', 'sickness', 'ailment', 'disorder', 'condition', 'syndrome',
        'fever', 'chill', 'sweat', 'shiver', 'tremble', 'shake',
        'pain', 'ache', 'soreness', 'tenderness', 'stiffness', 'numbness',
        'tingling', 'itching', 'burning', 'smarting', 'stinging', 'throbbing',
        'pulsing', 'beating', 'pounding', 'racing', 'slow', 'steady',
        'regular', 'irregular', 'fast', 'quick', 'swift', 'rapid',
        'slow', 'sluggish', 'lethargic', 'lazy', 'active', 'energetic',
        'tired', 'exhausted', 'weary', 'fatigued', 'rested', 'refreshed',
        'awake', 'asleep', 'dreaming', 'unconscious', 'conscious', 'aware',
        'alert', 'attentive', 'focused', 'distracted', 'confused', 'clear',
        'bright', 'dim', 'dark', 'light', 'shadowy', 'gloomy',
        'cheerful', 'sad', 'happy', 'unhappy', 'joyful', 'sorrowful',
        'excited', 'bored', 'interested', 'apathetic', 'curious', 'indifferent',
        'passionate', 'cold', 'warm', 'cool', 'hot', 'freezing',
        'calm', 'agitated', 'peaceful', 'troubled', 'serene', 'stormy',
        'gentle', 'rough', 'soft', 'hard', 'smooth', 'rough',
        'sweet', 'bitter', 'sour', 'salty', 'bland', 'spicy',
        'fragrant', 'stinky', 'fresh', 'stale', 'new', 'old',
        'young', 'ancient', 'modern', 'classic', 'original', 'copy',
        'real', 'fake', 'true', 'false', 'genuine', 'artificial',
        'natural', 'unnatural', 'normal', 'abnormal', 'common', 'rare',
        'usual', 'unusual', 'ordinary', 'extraordinary', 'special', 'general',
        'specific', 'particular', 'universal', 'unique', 'common', 'individual',
        'personal', 'public', 'private', 'secret', 'open', 'hidden',
        'visible', 'invisible', 'audible', 'inaudible', 'tangible', 'intangible',
        'material', 'spiritual', 'physical', 'mental', 'emotional', 'intellectual',
        'rational', 'irrational', 'logical', 'illogical', 'sensible', 'absurd',
        'meaningful', 'meaningless', 'significant', 'insignificant', 'important', 'trivial',
        'valuable', 'worthless', 'precious', 'cheap', 'expensive', 'affordable',
        'free', 'bound', 'loose', 'tight', '束缚', 'liberated',
        'safe', 'dangerous', 'secure', 'insecure', 'protected', 'vulnerable',
        'strong', 'weak', 'powerful', 'powerless', 'capable', 'incapable',
        'able', 'unable', 'skilled', 'unskilled', 'expert', 'novice',
        'master', 'student', 'teacher', 'pupil', 'leader', 'follower',
        'hero', 'villain', 'saint', 'sinner', 'angel', 'demon',
        'god', 'human', 'animal', 'plant', 'mineral', 'spirit',
        'living', 'dead', 'alive', 'extinct', 'endangered', 'abundant',
        'rare', 'common', 'typical', 'atypical', 'normal', 'abnormal',
        'regular', 'irregular', 'standard', 'nonstandard', 'correct', 'incorrect',
        'right', 'wrong', 'good', 'bad', 'best', 'worst',
        'better', 'worse', 'superior', 'inferior', 'excellent', 'poor',
        'outstanding', 'mediocre', 'remarkable', 'ordinary', 'exceptional', 'average',
        'perfect', 'flawless', 'imperfect', 'flawed', 'complete', 'incomplete',
        'whole', 'partial', 'total', 'fractional', 'entire', 'partial',
        'full', 'empty', 'hollow', 'solid', 'dense', 'porous',
        'thick', 'thin', 'wide', 'narrow', 'long', 'short',
        'tall', 'low', 'high', 'deep', 'shallow', 'profound',
        'superficial', 'profound', 'shallow', 'deep', 'bottomless', 'fathomless',
        'infinite', 'finite', 'limitless', 'limited', 'boundless', 'bounded',
        'eternal', 'temporary', 'permanent', 'transient', 'lasting', 'fleeting',
        'constant', 'variable', 'stable', 'unstable', 'fixed', 'fluid',
        'solid', 'liquid', 'gas', 'plasma', 'matter', 'energy',
        'mass', 'weight', 'volume', 'density', 'temperature', 'pressure',
        'speed', 'velocity', 'acceleration', 'force', 'power', 'energy',
        'work', 'effort', 'labor', 'toil', 'struggle', 'ease',
        'rest', 'relaxation', 'leisure', 'recreation', 'play', 'entertainment',
        'amusement', 'fun', 'enjoyment', 'pleasure', 'delight', 'joy',
        'happiness', 'bliss', 'ecstasy', 'euphoria', 'contentment', 'satisfaction',
        'fulfillment', 'gratification', 'indulgence', 'luxury', 'comfort', 'convenience',
        'ease', 'simplicity', 'complexity', 'difficulty', 'challenge', 'obstacle',
        'problem', 'solution', 'answer', 'question', 'query', 'inquiry',
        'investigation', 'examination', 'analysis', 'study', 'research', 'exploration',
        'discovery', 'invention', 'creation', 'innovation', 'improvement', 'development',
        'progress', 'advancement', 'growth', 'expansion', 'extension', 'enlargement',
        'increase', 'decrease', 'reduction', 'diminution', 'lessening', 'augmentation',
        'addition', 'subtraction', 'multiplication', 'division', 'calculation', 'computation',
        'mathematics', 'arithmetic', 'algebra', 'geometry', 'calculus', 'statistics',
        'science', 'physics', 'chemistry', 'biology', 'astronomy', 'geology',
        'geography', 'history', 'anthropology', 'sociology', 'psychology', 'philosophy',
        'religion', 'theology', 'spirituality', 'morality', 'ethics', 'values',
        'beliefs', 'attitudes', 'opinions', 'views', 'perspectives', 'viewpoints',
        'ideas', 'thoughts', 'concepts', 'notions', 'theories', 'hypotheses',
        'facts', 'evidence', 'proof', 'verification', 'confirmation', 'validation',
        'falsification', 'refutation', 'rebuttal', 'counterargument', 'objection', 'exception',
        'rule', 'law', 'principle', 'axiom', 'theorem', 'postulate',
        'definition', 'explanation', 'description', 'interpretation', 'translation', 'transcription',
        'recording', 'documentation', 'archiving', 'preservation', 'conservation', 'protection',
        'defense', 'offense', 'attack', 'retreat', 'surrender', 'victory',
        'defeat', 'success', 'failure', 'achievement', 'accomplishment', 'attainment',
        'realization', 'fulfillment', 'completion', 'conclusion', 'end', 'finish',
        'start', 'beginning', 'origin', 'source', 'root', 'cause',
        'reason', 'purpose', 'motive', 'intention', 'goal', 'objective',
        'aim', 'target', 'mark', 'bullseye', 'center', 'heart',
        'core', 'essence', 'substance', 'matter', 'material', 'stuff',
        'thing', 'object', 'item', 'piece', 'part', 'portion',
        'segment', 'section', 'division', 'department', 'branch', 'arm',
        'wing', 'leaf', 'petal', 'stem', 'branch', 'root',
        'seed', 'fruit', 'flower', 'bud', 'bloom', 'blossom',
        'tree', 'bush', 'vine', 'grass', 'herb', 'weed',
        'plant', 'vegetable', 'fruit', 'grain', 'cereal', 'crop',
        'harvest', 'yield', 'produce', 'product', 'goods', 'merchandise',
        'commodity', 'ware', 'stock', 'inventory', 'supply', 'reserve',
        'fund', 'capital', 'wealth', 'riches', 'treasure', 'fortune',
        'money', 'currency', 'cash', 'coin', 'bill', 'note',
        'check', 'draft', 'bond', 'stock', 'share', 'equity',
        'debt', 'loan', 'credit', 'mortgage', 'interest', 'dividend',
        'profit', 'loss', 'revenue', 'income', 'expense', 'cost',
        'price', 'value', 'worth', 'merit', 'quality', 'grade',
        'rank', 'status', 'position', 'rank', 'level', 'tier',
        'class', 'category', 'type', 'kind', 'sort', 'variety',
        'species', 'genus', 'family', 'order', 'class', 'phylum',
        'kingdom', 'domain', 'empire', 'realm', 'domain', 'territory',
        'area', 'region', 'zone', 'district', 'county', 'state',
        'province', 'country', 'nation', 'land', 'earth', 'world',
        'universe', 'cosmos', 'galaxy', 'solar system', 'planet', 'star',
        'sun', 'moon', 'asteroid', 'comet', 'meteor', 'space',
        'void', 'vacuum', 'emptiness', 'nothingness', 'infinity', 'eternity',
        'time', 'space', 'matter', 'energy', 'force', 'power',
        'light', 'darkness', 'sound', 'silence', 'heat', 'cold',
        'motion', 'stillness', 'change', 'permanence', 'chaos', 'order',
        'life', 'death', 'birth', 'growth', 'decay', 'renewal',
        'creation', 'destruction', 'preservation', 'transformation', 'evolution', 'revolution',
        'progress', 'regression', 'advancement', 'retreat', 'victory', 'defeat',
        'success', 'failure', 'triumph', 'disaster', 'miracle', 'wonder',
        'mystery', 'enigma', 'puzzle', 'riddle', 'secret', 'revelation',
        'truth', 'falsehood', 'fact', 'fiction', 'reality', 'illusion',
        'dream', 'nightmare', 'vision', 'hallucination', 'delusion', 'fantasy',
        'imagination', 'creativity', 'inspiration', 'intuition', 'reason', 'logic',
        'wisdom', 'knowledge', 'understanding', 'insight', 'perception', 'awareness',
        'consciousness', 'mind', 'brain', 'thought', 'idea', 'concept',
        'belief', 'opinion', 'attitude', 'feeling', 'emotion', 'sensation',
        'desire', 'wish', 'hope', 'fear', 'love', 'hate',
        'joy', 'sorrow', 'anger', 'calm', 'peace', 'war',
        'harmony', 'discord', 'unity', 'division', 'agreement', 'disagreement',
        'cooperation', 'competition', 'collaboration', 'conflict', 'alliance', 'rivalry',
        'friendship', 'enmity', 'trust', 'doubt', 'faith', 'skepticism',
        'belief', 'disbelief', 'acceptance', 'rejection', 'approval', 'disapproval',
        'praise', 'blame', 'compliment', 'criticism', 'encouragement', 'discouragement',
        'support', 'opposition', 'help', 'hindrance', 'assistance', 'obstruction',
        'guidance', 'misdirection', 'leadership', 'followership', 'teaching', 'learning',
        'education', 'ignorance', 'knowledge', 'stupidity', 'wisdom', 'folly',
        'intelligence', 'bravery', 'cowardice', 'courage', 'fear', 'boldness',
        'timidity', 'patience', 'impatience', 'tolerance', 'intolerance', 'kindness',
        'cruelty', 'mercy', 'severity', 'compassion', 'indifference', 'generosity',
        'greed', 'charity', 'selfishness', 'altruism', 'egoism', 'modesty',
        'pride', 'humility', 'arrogance', 'meekness', 'confidence', 'insecurity',
        'strength', 'weakness', 'power', 'powerlessness', 'ability', 'inability',
        'skill', 'clumsiness', 'expertise', 'inexperience', 'mastery', 'apprenticeship',
        'success', 'failure', 'achievement', 'defeat', 'victory', 'loss',
        'progress', 'regression', 'advancement', 'retreat', 'growth', 'decline',
        'improvement', 'deterioration', 'enhancement', 'reduction', 'expansion', 'contraction',
        'increase', 'decrease', 'addition', 'subtraction', 'multiplication', 'division',
        'creation', 'destruction', 'building', 'demolition', 'construction', 'ruin',
        'preservation', 'destruction', 'conservation', 'waste', 'protection', 'endangerment',
        'defense', 'attack', 'protection', 'exposure', 'shelter', 'danger',
        'safety', 'peril', 'security', 'insecurity', 'peace', 'war',
        'harmony', 'discord', 'unity', 'division', 'agreement', 'conflict',
        'cooperation', 'competition', 'collaboration', 'rivalry', 'alliance', 'enmity',
        'friendship', 'hostility', 'love', 'hate', 'affection', 'aversion',
        'attraction', 'repulsion', 'fascination', 'boredom', 'interest', 'indifference',
        'curiosity', 'apathy', 'enthusiasm', 'laziness', 'energy', 'fatigue',
        'activity', 'passivity', 'action', 'inaction', 'motion', 'stillness',
        'speed', 'slowness', 'quickness', 'lethargy', 'rapidness', 'delay',
        'haste', 'patience', 'urgency', 'calmness', 'excitement', 'boredom',
        'passion', 'indifference', 'zeal', 'apathy', 'ardor', 'languor',
        'fervor', 'torpor', 'intensity', 'mildness', 'violence', 'gentleness',
        'ferocity', 'docility', 'wildness', 'tameness', 'savagery', 'civilization',
        'barbarism', 'culture', 'nature', 'art', 'science', 'religion',
        'philosophy', 'politics', 'economics', 'sociology', 'psychology', 'history',
        'geography', 'astronomy', 'physics', 'chemistry', 'biology', 'mathematics',
        'literature', 'music', 'art', 'dance', 'theater', 'cinema',
        'photography', 'architecture', 'sculpture', 'painting', 'drawing', 'design',
        'fashion', 'culinary', 'sports', 'games', 'recreation', 'entertainment',
        'leisure', 'work', 'labor', 'employment', 'unemployment', 'occupation',
        'profession', 'career', 'vocation', 'calling', 'mission', 'purpose',
        'goal', 'objective', 'aim', 'target', 'ambition', 'aspiration',
        'dream', 'fantasy', 'illusion', 'reality', 'truth', 'falsehood',
        'fact', 'fiction', 'myth', 'legend', 'folklore', 'history',
        'memory', 'forgetfulness', 'recollection', 'reminiscence', 'nostalgia', 'anticipation',
        'expectation', 'surprise', 'disappointment', 'satisfaction', 'frustration', 'fulfillment',
        'achievement', 'failure', 'success', 'defeat', 'victory', 'loss',
        'gain', 'profit', 'loss', 'expense', 'cost', 'price',
        'value', 'worth', 'merit', 'quality', 'grade', 'rank',
        'status', 'position', 'level', 'tier', 'class', 'category',
        'type', 'kind', 'sort', 'variety', 'species', 'genus',
        'family', 'order', 'class', 'phylum', 'kingdom', 'domain',
        'empire', 'realm', 'territory', 'area', 'region', 'zone',
        'district', 'county', 'state', 'province', 'country', 'nation',
        'land', 'earth', 'world', 'universe', 'cosmos', 'galaxy',
        'solar system', 'planet', 'star', 'sun', 'moon', 'asteroid',
        'comet', 'meteor', 'space', 'void', 'vacuum', 'emptiness',
        'nothingness', 'infinity', 'eternity', 'time', 'space', 'matter',
        'energy', 'force', 'power', 'light', 'darkness', 'sound',
        'silence', 'heat', 'cold', 'motion', 'stillness', 'change',
        'permanence', 'chaos', 'order', 'life', 'death', 'birth',
        'growth', 'decay', 'renewal', 'creation', 'destruction', 'preservation',
        'transformation', 'evolution', 'revolution', 'progress', 'regression', 'advancement',
        'retreat', 'victory', 'defeat', 'success', 'failure', 'triumph',
        'disaster', 'miracle', 'wonder', 'mystery', 'enigma', 'puzzle',
        'riddle', 'secret', 'revelation', 'truth', 'falsehood', 'fact',
        'fiction', 'reality', 'illusion', 'dream', 'nightmare', 'vision',
        'hallucination', 'delusion', 'fantasy', 'imagination', 'creativity', 'inspiration',
        'intuition', 'reason', 'logic', 'wisdom', 'knowledge', 'understanding',
        'insight', 'perception', 'awareness', 'consciousness', 'mind', 'brain',
        'thought', 'idea', 'concept', 'belief', 'opinion', 'attitude',
        'feeling', 'emotion', 'sensation', 'desire', 'wish', 'hope',
        'fear', 'love', 'hate', 'joy', 'sorrow', 'anger',
        'calm', 'peace', 'war', 'harmony', 'discord', 'unity',
        'division', 'agreement', 'disagreement', 'cooperation', 'competition', 'collaboration',
        'conflict', 'alliance', 'rivalry', 'friendship', 'enmity', 'trust',
        'doubt', 'faith', 'skepticism', 'belief', 'disbelief', 'acceptance',
        'rejection', 'approval', 'disapproval', 'praise', 'blame', 'compliment',
        'criticism', 'encouragement', 'discouragement', 'support', 'opposition', 'help',
        'hindrance', 'assistance', 'obstruction', 'guidance', 'misdirection', 'leadership',
        'followership', 'teaching', 'learning', 'education', 'ignorance', 'knowledge',
        'stupidity', 'wisdom', 'folly', 'intelligence', 'bravery', 'cowardice',
        'courage', 'fear', 'boldness', 'timidity', 'patience', 'impatience',
        'tolerance', 'intolerance', 'kindness', 'cruelty', 'mercy', 'severity',
        'compassion', 'indifference', 'generosity', 'greed', 'charity', 'selfishness',
        'altruism', 'egoism', 'modesty', 'pride', 'humility', 'arrogance',
        'meekness', 'confidence', 'insecurity', 'strength', 'weakness', 'power',
        'powerlessness', 'ability', 'inability', 'skill', 'clumsiness', 'expertise',
        'inexperience', 'mastery', 'apprenticeship', 'success', 'failure', 'achievement',
        'defeat', 'victory', 'loss', 'progress', 'regression', 'advancement',
        'retreat', 'growth', 'decline', 'improvement', 'deterioration', 'enhancement',
        'reduction', 'expansion', 'contraction', 'increase', 'decrease', 'addition',
        'subtraction', 'multiplication', 'division', 'creation', 'destruction', 'building',
        'demolition', 'construction', 'ruin', 'preservation', 'destruction', 'conservation',
        'waste', 'protection', 'endangerment', 'defense', 'attack', 'protection',
        'exposure', 'shelter', 'danger', 'safety', 'peril', 'security',
        'insecurity', 'peace', 'war', 'harmony', 'discord', 'unity',
        'division', 'agreement', 'conflict', 'cooperation', 'competition', 'collaboration',
        'rivalry', 'alliance', 'enmity', 'friendship', 'hostility', 'love',
        'hate', 'affection', 'aversion', 'attraction', 'repulsion', 'fascination',
        'boredom', 'interest', 'indifference', 'curiosity', 'apathy', 'enthusiasm',
        'laziness', 'energy', 'fatigue', 'activity', 'passivity', 'action',
        'inaction', 'motion', 'stillness', 'speed', 'slowness', 'quickness',
        'lethargy', 'rapidness', 'delay', 'haste', 'patience', 'urgency',
        'calmness', 'excitement', 'boredom', 'passion', 'indifference', 'zeal',
        'apathy', 'ardor', 'languor', 'fervor', 'torpor', 'intensity',
        'mildness', 'violence', 'gentleness', 'ferocity', 'docility', 'wildness',
        'tameness', 'savagery', 'civilization', 'barbarism', 'culture', 'nature',
        'art', 'science', 'religion', 'philosophy', 'politics', 'economics',
        'sociology', 'psychology', 'history', 'geography', 'astronomy', 'physics',
        'chemistry', 'biology', 'mathematics', 'literature', 'music', 'art',
        'dance', 'theater', 'cinema', 'photography', 'architecture', 'sculpture',
        'painting', 'drawing', 'design', 'fashion', 'culinary', 'sports',
        'games', 'recreation', 'entertainment', 'leisure', 'work', 'labor',
        'employment', 'unemployment', 'occupation', 'profession', 'career', 'vocation',
        'calling', 'mission', 'purpose', 'goal', 'objective', 'aim',
        'target', 'ambition', 'aspiration', 'dream', 'fantasy', 'illusion',
        'reality', 'truth', 'falsehood', 'fact', 'fiction', 'myth',
        'legend', 'folklore', 'history', 'memory', 'forgetfulness', 'recollection',
        'reminiscence', 'nostalgia', 'anticipation', 'expectation', 'surprise', 'disappointment',
        'satisfaction', 'frustration', 'fulfillment', 'achievement', 'failure', 'success',
        'defeat', 'victory', 'loss', 'gain', 'profit', 'loss',
        'expense', 'cost', 'price', 'value', 'worth', 'merit',
        'quality', 'grade', 'rank', 'status', 'position', 'level',
    }
    
    word_lower = word.lower().strip()
    if word_lower in common_english:
        return False
    
    # If it has Dangme characters, it's likely Dangme
    if has_dangme_chars(word):
        return True
    
    # Words starting with certain patterns common in Dangme
    dangme_prefixes = ['ng', 'kp', 'gb', 'ts', 'dz', 'fl', 'tl', 'pl', 'bl', 'kl', 'gl']
    for prefix in dangme_prefixes:
        if word_lower.startswith(prefix) and len(word) > 2:
            # Check if the rest looks like Dangme
            return True
    
    return False


def fix_entry(entry):
    """Fix an entry where Dangme words are in the English field.
    Returns (fixed_entry, description_of_change) or (None, None) if no change needed."""
    dangme = entry.get('dangme', '').strip()
    english = entry.get('english', '').strip()
    
    if not english or not dangme:
        return None, None
    
    # Split English by spaces
    words = english.split()
    if len(words) < 2:
        return None, None
    
    # Check each word from the start to see if it's Dangme
    dangme_words = []
    english_start_idx = 0
    
    for i, word in enumerate(words):
        if is_likely_dangme(word):
            dangme_words.append(word)
            english_start_idx = i + 1
        else:
            # Once we hit an English word, stop
            break
    
    if not dangme_words:
        return None, None
    
    # Build the new English (everything after the Dangme words)
    new_english = ' '.join(words[english_start_idx:]).strip()
    
    if not new_english:
        # All words were Dangme - this is a special case
        # The English might be missing, or the whole thing is Dangme
        return None, None
    
    # Build new dangme: existing dangme + extracted Dangme words
    new_dangme_parts = [dangme]
    for dw in dangme_words:
        if dw not in dangme:  # Don't add duplicates
            new_dangme_parts.append(dw)
    new_dangme = ' '.join(new_dangme_parts)
    
    # Create fixed entry
    fixed = dict(entry)
    fixed['dangme'] = new_dangme
    fixed['english'] = new_english
    
    change = f"Extracted '{' '.join(dangme_words)}' from English → Dangme field"
    return fixed, change


def main():
    with open(DANGME_FILE, 'r', encoding='utf-8') as f:
        data = json.load(f)
    
    fixes = []
    total_entries = 0
    
    for category, items in data.items():
        for i, entry in enumerate(items):
            total_entries += 1
            fixed, change = fix_entry(entry)
            if fixed:
                fixes.append({
                    'category': category,
                    'index': i,
                    'original': entry,
                    'fixed': fixed,
                    'change': change
                })
    
    # Write results to a file to avoid Windows console encoding issues
    with open('fix_nouns_report.txt', 'w', encoding='utf-8') as report:
        report.write(f"Scanned {total_entries} entries across {len(data)} categories\n")
        report.write(f"Found {len(fixes)} entries that need fixing\n\n")
        
        for fix in fixes:
            report.write(f"Category: {fix['category']}\n")
            report.write(f"  BEFORE: dangme={fix['original']['dangme']!r}, english={fix['original']['english']!r}\n")
            report.write(f"  AFTER:  dangme={fix['fixed']['dangme']!r}, english={fix['fixed']['english']!r}\n")
            report.write(f"  Change: {fix['change']}\n\n")
    
    print(f"Scanned {total_entries} entries, found {len(fixes)} fixes")
    print("Report written to fix_nouns_report.txt")
    
    # Apply fixes
    if fixes:
        response = input(f"\nApply {len(fixes)} fixes? (yes/no): ").strip().lower()
        if response == 'yes':
            for fix in fixes:
                data[fix['category']][fix['index']] = fix['fixed']
            
            with open(DANGME_FILE, 'w', encoding='utf-8') as f:
                json.dump(data, f, ensure_ascii=False, indent=2)
            
            print(f"Applied {len(fixes)} fixes successfully!")
        else:
            print("No fixes applied.")
    else:
        print("No fixes needed!")


if __name__ == '__main__':
    main()
