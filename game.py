"""
Picture and Names Game Module
Integrates with existing Flask app
"""

import json
import os
import random
import hashlib
from pathlib import Path
from typing import Dict, List, Optional, Tuple
import requests
from PIL import Image as PILImage
from io import BytesIO
import logging

logger = logging.getLogger(__name__)

class PictureGameManager:
    """Manages the picture game - images, nouns, and game logic"""
    
    def __init__(self, nouns_file: str = 'nouns.json', image_cache_dir: str = 'static/game_images'):
        """Initialize the picture game manager"""
        self.image_cache_dir = Path(image_cache_dir)
        self.image_cache_dir.mkdir(parents=True, exist_ok=True)
        
        # Load nouns
        self.nouns = self.load_nouns(nouns_file)
        self.all_concrete_nouns = self.extract_concrete_nouns()
        
        # Image metadata
        self.metadata_file = self.image_cache_dir / 'metadata.json'
        self.metadata = self.load_metadata()
        
        logger.info(f"📚 Loaded {len(self.all_concrete_nouns)} concrete nouns")
        logger.info(f"🖼️  Image cache: {self.image_cache_dir}")
    
    def load_nouns(self, nouns_file: str) -> Dict:
        """Load nouns from JSON file"""
        try:
            with open(nouns_file, 'r', encoding='utf-8') as f:
                return json.load(f)
        except FileNotFoundError:
            logger.error(f"Nouns file not found: {nouns_file}")
            return {}
        except Exception as e:
            logger.error(f"Error loading nouns: {e}")
            return {}
    
    def extract_concrete_nouns(self) -> List[Dict]:
        """Extract all concrete nouns (animals, plants, body parts, etc.)"""
        concrete_categories = ['animals', 'plants', 'body_parts', 'food_and_drink', 
                               'clothing_and_accessories', 'buildings_and_structures',
                               'furniture_and_household_items', 'tools_and_weapons']
        
        nouns = []
        
        def process_items(items, category_path=""):
            if isinstance(items, dict):
                for key, value in items.items():
                    if isinstance(value, dict):
                        process_items(value, f"{category_path}/{key}" if category_path else key)
                    elif isinstance(value, list) and value:
                        # This is a noun with translations
                        nouns.append({
                            'english': key,
                            'dangme': value[0] if value else key,
                            'all_dangme': value,
                            'category': category_path,
                            'is_concrete': True
                        })
                    elif isinstance(value, str):
                        nouns.append({
                            'english': key,
                            'dangme': value,
                            'all_dangme': [value],
                            'category': category_path,
                            'is_concrete': True
                        })
            elif isinstance(items, list):
                for item in items:
                    if isinstance(item, str):
                        nouns.append({
                            'english': item,
                            'dangme': item,
                            'all_dangme': [item],
                            'category': category_path,
                            'is_concrete': True
                        })
        
        for category, items in self.nouns.items():
            if category in concrete_categories or category == 'plants':
                process_items(items, category)
        
        # Filter out abstract/less visual nouns
        abstract_words = ['God', 'angel', 'demon', 'devil', 'sin', 'prayer', 'faith', 
                          'hope', 'love', 'peace', 'justice', 'mercy', 'grace', 'covenant',
                          'commandment', 'prophet', 'priest', 'sacrifice', 'offering', 
                          'temple', 'sanctuary', 'altar', 'abomination', 'account', 'advice',
                          'affliction', 'air', 'alarm', 'anger', 'anguish', 'anxiety',
                          'appearance', 'authority', 'bargain', 'battle', 'bead', 'birth',
                          'blame', 'blessing', 'breath', 'bride', 'calendar', 'captive',
                          'care', 'chance', 'change', 'character', 'choice', 'class',
                          'cleanliness', 'cleverness', 'comfort', 'command', 'companion',
                          'complaint', 'completion', 'confession', 'confusion', 'conscience',
                          'consequence', 'contentment', 'contribution', 'conversation',
                          'conviction', 'courage', 'course', 'cradle', 'craft', 'creation',
                          'credit', 'criminal', 'crown', 'cultivation', 'custom', 'damage',
                          'danger', 'darkness', 'death', 'debt', 'decade', 'decay', 'deceit',
                          'deception', 'decision', 'defeat', 'defense', 'deity', 'deliverance',
                          'demand', 'departure', 'descendant', 'desire', 'despair', 'destiny',
                          'destruction', 'devotion', 'dignity', 'disciple', 'discipline',
                          'discord', 'discount', 'discovery', 'discussion', 'disease',
                          'disgrace', 'disorder', 'dispensation', 'display', 'dispute',
                          'distance', 'district', 'disturbance', 'divination', 'divorce',
                          'doctrine', 'doubt', 'drama', 'dread', 'dream', 'drought',
                          'dryness', 'duty', 'education', 'effort', 'emergency', 'emotion',
                          'empire', 'end', 'energy', 'engagement', 'enmity', 'enthusiasm',
                          'entrance', 'envy', 'epidemic', 'equality', 'error', 'escape',
                          'eternity', 'event', 'evidence', 'evil', 'example', 'exchange',
                          'excitement', 'excuse', 'execution', 'exercise', 'exile', 'existence',
                          'exit', 'expectation', 'expense', 'experience', 'experiment',
                          'expert', 'explanation', 'exploration', 'explosion', 'extent',
                          'fact', 'faithfulness', 'fame', 'famine', 'fashion', 'fasting',
                          'fate', 'fatigue', 'fault', 'favor', 'fear', 'feast', 'festival',
                          'fever', 'figure', 'firmament', 'flame', 'flattery', 'flesh',
                          'flight', 'flood', 'flour', 'fog', 'fool', 'foolishness', 'foreign',
                          'forgiveness', 'form', 'fortune', 'foundation', 'fountain', 'freedom',
                          'friendship', 'fulfillment', 'future', 'gladness', 'glory', 'goodness',
                          'gossip', 'government', 'grace', 'gratitude', 'greatness', 'greed',
                          'grief', 'growth', 'guarantee', 'guidance', 'guilt', 'habit', 'happiness',
                          'hate', 'health', 'heat', 'height', 'help', 'hero', 'holiness',
                          'honesty', 'honor', 'hope', 'humility', 'hunger', 'hunting', 'hypocrisy',
                          'idea', 'idol', 'ignorance', 'illness', 'image', 'immorality', 'importance',
                          'imprisonment', 'independence', 'indifference', 'individual', 'industry',
                          'inflation', 'influence', 'inheritance', 'injury', 'injustice',
                          'innocence', 'insanity', 'insight', 'inspection', 'inspiration',
                          'instinct', 'insult', 'integrity', 'intelligence', 'intent', 'intercession',
                          'interest', 'interpretation', 'intrigue', 'invitation', 'jail', 'jealousy',
                          'joke', 'journey', 'joy', 'judgment', 'justice', 'knowledge', 'labor',
                          'language', 'laughter', 'law', 'leadership', 'learning', 'leisure', 'length',
                          'liberty', 'life', 'light', 'lightning', 'likeness', 'limit', 'line',
                          'linen', 'list', 'literature', 'litigation', 'living', 'load', 'loan',
                          'longing', 'luck', 'luxury', 'magic', 'management', 'mankind', 'manner',
                          'marriage', 'matter', 'meaning', 'measure', 'meeting', 'memory', 'merit',
                          'message', 'military', 'mind', 'miracle', 'misfortune', 'mission', 'mist',
                          'mistake', 'mixture', 'mockery', 'model', 'morality', 'mourning', 'movement',
                          'murder', 'music', 'mystery', 'name', 'nation', 'nature', 'need', 'news',
                          'nobility', 'noise', 'notice', 'noun', 'novel', 'number', 'oath', 'obedience',
                          'obligation', 'observation', 'obstacle', 'occasion', 'occupation', 'omen',
                          'opinion', 'opportunity', 'oppression', 'option', 'order', 'organization',
                          'origin', 'outcome', 'outcry', 'outside', 'pace', 'pain', 'pair', 'paradise',
                          'parent', 'passion', 'past', 'pasture', 'path', 'patience', 'patriarch',
                          'patrol', 'pattern', 'peace', 'people', 'perfection', 'performance',
                          'period', 'permission', 'persuasion', 'pestilence', 'petition', 'pharaoh',
                          'philosophy', 'picture', 'piece', 'pioneer', 'plain', 'plan', 'play',
                          'pleasure', 'pledge', 'plenty', 'plunder', 'poem', 'poet', 'point', 'poison',
                          'policy', 'politics', 'pollution', 'poor', 'portion', 'position',
                          'possession', 'possibility', 'posterity', 'potential', 'poverty', 'power',
                          'practice', 'praise', 'prayer', 'precious', 'prediction', 'preference',
                          'pregnancy', 'prejudice', 'preparation', 'presence', 'present', 'president',
                          'pressure', 'price', 'pride', 'prince', 'princess', 'prison', 'prisoner',
                          'privilege', 'prize', 'problem', 'procession', 'produce', 'profession',
                          'profit', 'program', 'progress', 'project', 'promise', 'proof', 'prophecy',
                          'prosperity', 'protection', 'protest', 'proud', 'provision', 'public',
                          'punishment', 'purpose', 'pursuit', 'quality', 'quantity', 'quarrel',
                          'queen', 'question', 'quota', 'race', 'rain', 'rainbow', 'raising', 'rank',
                          'ransom', 'rate', 'ray', 'reaction', 'reading', 'reality', 'reason',
                          'rebellion', 'recognition', 'reconciliation', 'record', 'recovery',
                          'redemption', 'reduction', 'refuge', 'refusal', 'region', 'rejoicing',
                          'relation', 'relative', 'release', 'religion', 'remedy', 'remembrance',
                          'remnant', 'renewal', 'repentance', 'repetition', 'replacement', 'report',
                          'reproach', 'reputation', 'request', 'requirement', 'rescue', 'research',
                          'resentment', 'residence', 'residue', 'resignation', 'resistance',
                          'resolution', 'resource', 'respect', 'responsibility', 'rest', 'restoration',
                          'result', 'resurrection', 'retaliation', 'retirement', 'retreat', 'return',
                          'revelation', 'revenge', 'reverence', 'review', 'revolution', 'reward',
                          'rhythm', 'rich', 'right', 'righteousness', 'risk', 'roundness', 'route',
                          'ruler', 'rumor', 'rural', 'sabbath', 'sacred', 'sacrifice', 'sadness',
                          'safety', 'sailor', 'saint', 'sake', 'salary', 'sale', 'salt', 'salvation',
                          'sample', 'sanctuary', 'sash', 'satisfaction', 'savior', 'scandal',
                          'scarcity', 'scene', 'scent', 'schedule', 'scheme', 'scholar', 'science',
                          'scoffer', 'scourge', 'scream', 'scripture', 'scroll', 'scrutiny', 'seal',
                          'season', 'seat', 'second', 'secret', 'security', 'seduction', 'seed',
                          'seeker', 'self', 'seller', 'sense', 'sentence', 'separateness', 'serpent',
                          'service', 'settlement', 'sewing', 'shade', 'shadow', 'shame', 'shape',
                          'share', 'shelter', 'shield', 'shoot', 'shore', 'shortness', 'shout',
                          'shrine', 'side', 'sight', 'sign', 'silence', 'sin', 'singer', 'situation',
                          'size', 'skill', 'skull', 'sky', 'sleep', 'slowness', 'smallness', 'smell',
                          'smile', 'smoke', 'smoothness', 'snake', 'snow', 'society', 'soil',
                          'solidarity', 'solution', 'song', 'sorcerer', 'sorrow', 'soul', 'sound',
                          'sovereign', 'space', 'speech', 'speed', 'spell', 'spirit', 'splendor',
                          'spoil', 'sponsor', 'sport', 'spouse', 'spring', 'sprout', 'spy', 'square',
                          'stability', 'stage', 'stain', 'stammer', 'standard', 'star', 'starch',
                          'state', 'statement', 'station', 'statue', 'status', 'statute',
                          'steadfastness', 'stealing', 'steam', 'step', 'steward', 'sting', 'stomach',
                          'store', 'storm', 'story', 'straightness', 'strain', 'stranger', 'strategy',
                          'strength', 'stress', 'strike', 'strip', 'stroke', 'structure', 'struggle',
                          'student', 'study', 'stuff', 'stupidity', 'style', 'subject', 'substance',
                          'substitute', 'suburb', 'success', 'suffering', 'suggestion', 'suicide',
                          'summer', 'sunset', 'support', 'supremacy', 'surface', 'surprise', 'surrender',
                          'surrounding', 'survival', 'suspect', 'suspension', 'suspicion', 'swamp',
                          'sweat', 'sweetness', 'swiftness', 'symbol', 'sympathy', 'synagogue',
                          'system', 'tabernacle', 'tablet', 'tail', 'tailor', 'talent', 'talk', 'taste',
                          'tavern', 'tax', 'teaching', 'team', 'tear', 'technique', 'technology',
                          'temple', 'temptation', 'tenacity', 'tendency', 'tender', 'tense', 'term',
                          'territory', 'terror', 'test', 'testimony', 'text', 'thanks', 'theft',
                          'theme', 'theory', 'thief', 'thought', 'threat', 'thrift', 'throne',
                          'throng', 'thunder', 'ticket', 'tide', 'time', 'tin', 'tire', 'tissue',
                          'title', 'tobacco', 'today', 'toil', 'tolerance', 'tomorrow', 'tool',
                          'top', 'torch', 'tower', 'town', 'toy', 'trace', 'track', 'trade',
                          'tradition', 'traffic', 'trail', 'train', 'trait', 'tramp', 'tranquility',
                          'transaction', 'transformation', 'transgression', 'translation',
                          'transparency', 'transport', 'trash', 'travel', 'treasure', 'treaty',
                          'trembling', 'trial', 'tribute', 'trick', 'triumph', 'trophy', 'trouble',
                          'truce', 'trumpet', 'trunk', 'trust', 'truth', 'tune', 'tunnel', 'turmoil',
                          'twilight', 'twin', 'twist', 'type', 'unbelief', 'uncle', 'unclean',
                          'understanding', 'undertaking', 'unity', 'universe', 'university', 'unjust',
                          'unrest', 'upright', 'upset', 'urban', 'urine', 'usage', 'use', 'utility',
                          'vacation', 'valley', 'value', 'vanity', 'variety', 'vengeance', 'venture',
                          'verdict', 'verification', 'verse', 'version', 'victory', 'view', 'vinegar',
                          'vineyard', 'violence', 'virgin', 'virtue', 'vision', 'visitor', 'voice',
                          'volume', 'vow', 'voyage', 'wages', 'wagon', 'waist', 'wait', 'wake', 'walk',
                          'war', 'ward', 'warmth', 'warning', 'warrior', 'waste', 'watch', 'wave',
                          'wealth', 'weather', 'weave', 'weed', 'week', 'weeping', 'weight', 'welcome',
                          'west', 'wheat', 'whisper', 'whistle', 'white', 'width', 'wilderness', 'will',
                          'willingness', 'willow', 'wind', 'window', 'wine', 'wing', 'winter', 'wisdom',
                          'wish', 'witch', 'witness', 'wonder', 'wool', 'word', 'work', 'world', 'worship',
                          'worth', 'wound', 'wrapping', 'wreath', 'writing', 'year', 'yell', 'yellow',
                          'yes', 'yesterday', 'yoke', 'young', 'youth', 'zeal', 'zero', 'zone']
        
        # Filter out abstract words
        filtered_nouns = []
        for noun in nouns:
            english_lower = noun['english'].lower()
            if english_lower not in abstract_words and len(noun['english']) >= 3:
                filtered_nouns.append(noun)
        
        return filtered_nouns
    
    def load_metadata(self) -> Dict:
        """Load image metadata"""
        if self.metadata_file.exists():
            try:
                with open(self.metadata_file, 'r', encoding='utf-8') as f:
                    return json.load(f)
            except:
                return {'images': {}}
        return {'images': {}}
    
    def save_metadata(self):
        """Save image metadata"""
        with open(self.metadata_file, 'w', encoding='utf-8') as f:
            json.dump(self.metadata, f, indent=2, ensure_ascii=False)
    
    def get_image_filename(self, english: str, dangme: str) -> str:
        """Generate a consistent filename for an image"""
        # Clean for filesystem
        clean_english = english.lower().replace(' ', '_').replace("'", "").replace('!', '').replace('?', '')
        clean_dangme = dangme.lower().replace(' ', '_').replace("'", "").replace('!', '').replace('?', '')
        # Remove other special chars
        for char in ['"', ',', '.', ';', ':', '(', ')', '[', ']', '/', '\\']:
            clean_english = clean_english.replace(char, '')
            clean_dangme = clean_dangme.replace(char, '')
        
        return f"{clean_english}_{clean_dangme}.jpg"
    
    def download_image(self, noun: Dict) -> Optional[str]:
        """Download image for a noun using free sources"""
        english = noun['english']
        dangme = noun['dangme']
        filename = self.get_image_filename(english, dangme)
        filepath = self.image_cache_dir / filename
        
        # Check if already cached
        if filepath.exists():
            return str(filepath)
        
        # Check metadata
        cache_key = f"{english}_{dangme}".lower()
        if cache_key in self.metadata['images']:
            cached = self.metadata['images'][cache_key].get('file')
            if cached and (self.image_cache_dir / cached).exists():
                return str(self.image_cache_dir / cached)
        
        # Try to download from free sources
        image_data = None
        
        # Try Picsum (free, random images)
        try:
            url = f"https://picsum.photos/seed/{hash(english)}/800/800"
            response = requests.get(url, timeout=10)
            if response.status_code == 200:
                image_data = response.content
        except:
            pass
        
        # Try Unsplash via direct URL (free)
        if not image_data:
            try:
                url = f"https://source.unsplash.com/800x800/?{english.replace(' ', ',')}"
                response = requests.get(url, timeout=10)
                if response.status_code == 200:
                    image_data = response.content
            except:
                pass
        
        # If download failed, create a placeholder with PIL
        if not image_data:
            try:
                img = PILImage.new('RGB', (800, 800), color=(52, 152, 219))
                from PIL import ImageDraw, ImageFont
                draw = ImageDraw.Draw(img)
                
                # Try to load a font
                try:
                    font = ImageFont.truetype("arial.ttf", 60)
                except:
                    font = ImageFont.load_default()
                
                # Draw text
                text = f"{english}\n{dangme}"
                draw.text((400, 350), text, fill=(255, 255, 255), font=font, anchor='mm', align='center')
                draw.rectangle([(10, 10), (790, 790)], outline=(255, 255, 255), width=4)
                
                # Save to bytes
                buffer = BytesIO()
                img.save(buffer, format='JPEG', quality=85)
                image_data = buffer.getvalue()
            except:
                return None
        
        # Save the image
        if image_data:
            with open(filepath, 'wb') as f:
                f.write(image_data)
            
            # Update metadata
            self.metadata['images'][cache_key] = {
                'english': english,
                'dangme': dangme,
                'file': filename,
                'category': noun.get('category', '')
            }
            self.save_metadata()
            
            return str(filepath)
        
        return None
    
    def download_batch(self, limit: int = 100):
        """Download images for a batch of nouns"""
        downloaded = 0
        for noun in self.all_concrete_nouns[:limit]:
            if self.download_image(noun):
                downloaded += 1
        return downloaded
    
    def get_random_question(self) -> Dict:
        """Get a random question for the game"""
        if not self.all_concrete_nouns:
            return {'error': 'No nouns available'}
        
        # Select a random noun
        selected = random.choice(self.all_concrete_nouns)
        
        # Ensure image exists
        image_path = self.download_image(selected)
        if not image_path:
            return {'error': f'Could not get image for {selected["english"]}'}
        
        # Get 3 distractors (wrong options)
        distractors = []
        for noun in self.all_concrete_nouns:
            if noun['english'] != selected['english'] and noun['dangme'] != selected['dangme']:
                distractors.append(noun['dangme'])
        
        random.shuffle(distractors)
        distractors = distractors[:3]
        
        # If not enough distractors, add some generic ones
        while len(distractors) < 3:
            distractors.append(f"Unknown {len(distractors) + 1}")
        
        # Build options
        options = distractors + [selected['dangme']]
        random.shuffle(options)
        
        correct_index = options.index(selected['dangme'])
        
        return {
            'english': selected['english'],
            'dangme': selected['dangme'],
            'category': selected.get('category', ''),
            'image_path': image_path,
            'options': options,
            'correct_index': correct_index,
            'image_filename': os.path.basename(image_path)
        }
    
    def get_game_state(self) -> Dict:
        """Get current game state for frontend"""
        question = self.get_random_question()
        if 'error' in question:
            return question
        
        return {
            'success': True,
            'question': question,
            'total_nouns': len(self.all_concrete_nouns)
        }


# Singleton instance
_picture_game = None

def get_picture_game() -> PictureGameManager:
    """Get or create the picture game instance"""
    global _picture_game
    if _picture_game is None:
        _picture_game = PictureGameManager()
    return _picture_game