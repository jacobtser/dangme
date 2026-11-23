# routes.py - FULLY UPDATED WITH NEURAL TRANSLATION MODEL

import logging
from flask import render_template, redirect, url_for, flash, request, jsonify, send_file, send_from_directory
from flask_login import login_user, login_required, logout_user, current_user
from werkzeug.security import generate_password_hash, check_password_hash
from extensions import db, login_manager
from models import User, ActivityLog
from translator import get_translator_service
from utils import valid_word_file_map # Use the central map
import os
import re
import soundfile as sf
import numpy as np
from io import BytesIO
from datetime import datetime
import json
from pathlib import Path
import torch
import math
from game_time_seasons import get_time_seasons_game
from game_vocabulary import get_vocabulary_game
from game_math import get_math_game

# Configure logging
logger = logging.getLogger(__name__)
logger.setLevel(logging.INFO)
formatter = logging.Formatter('%(asctime)s - %(name)s - %(levelname)s - %(message)s')
file_handler = logging.FileHandler('tts_app.log')
file_handler.setFormatter(formatter)
logger.addHandler(file_handler)

# Audio configuration
audio_dir = os.getenv('AUDIO_DIR', os.path.join(os.path.dirname(__file__), "static/audio_files"))
if not os.path.exists(audio_dir):
    os.makedirs(audio_dir)
    logger.info(f"Created audio directory at {audio_dir}")

# Initialize translator service
translator = get_translator_service()

# ============================================================
# NEURAL MODEL INTEGRATION
# ============================================================

# Global variables for neural model
neural_model = None
neural_src_vocab = None
neural_tgt_vocab = None
neural_config = None
neural_loaded = False
neural_model_path = None

def load_neural_model():
    """Load the trained neural model for translation"""
    global neural_model, neural_src_vocab, neural_tgt_vocab, neural_config, neural_loaded, neural_model_path
    
    try:
        # Import from new_trainer - use the SAME class
        from new_trainer import Transformer, Config, Vocabulary
        
        # Check for model file
        model_paths = [
            Path('checkpoints/best.pt'),
            Path('checkpoints/latest.pt'),
            Path('checkpoints_v54/best.pt'),
            Path('models_professional/best_translator.pt')
        ]
        
        model_path = None
        for path in model_paths:
            if path.exists():
                model_path = path
                break
        
        if model_path is None:
            logger.warning("⚠️ No neural model found. Using rule-based translation only.")
            return False
        
        logger.info(f"📂 Loading neural model from: {model_path}")
        neural_model_path = str(model_path)
        
        # Load checkpoint with weights_only=False
        checkpoint = torch.load(model_path, map_location='cpu', weights_only=False)
        
        # Get vocabularies
        neural_src_vocab = checkpoint.get('src_vocab')
        neural_tgt_vocab = checkpoint.get('tgt_vocab')
        
        if neural_src_vocab is None or neural_tgt_vocab is None:
            logger.error("❌ Vocabularies not found in checkpoint")
            return False
        
        # ============================================================
        # CRITICAL FIX: Use the EXACT architecture from checkpoint
        # Your checkpoint was trained with D_FF=512, D_MODEL=128, 3 layers
        # ============================================================
        neural_config = Config()
        
        # Force the correct values from your checkpoint
        neural_config.D_MODEL = 128
        neural_config.D_FF = 512
        neural_config.N_HEAD = 4
        neural_config.N_ENCODER_LAYERS = 3
        neural_config.N_DECODER_LAYERS = 3
        neural_config.MAX_LENGTH = 25
        
        # Override with any values from checkpoint if they exist
        config_dict = checkpoint.get('config', {})
        for key, value in config_dict.items():
            if hasattr(neural_config, key):
                setattr(neural_config, key, value)
        
        logger.info(f"📐 Model Config: D_MODEL={neural_config.D_MODEL}, D_FF={neural_config.D_FF}, Layers={neural_config.N_ENCODER_LAYERS}")
        
        # Build model with the EXACT same architecture as checkpoint
        neural_model = Transformer(
            len(neural_src_vocab),
            len(neural_tgt_vocab),
            neural_config
        )
        
        # Load weights
        neural_model.load_state_dict(checkpoint['model_state_dict'], strict=False)
        neural_model.eval()
        
        neural_loaded = True
        logger.info(f"✅ Neural model loaded successfully!")
        logger.info(f"   Source Vocab: {len(neural_src_vocab)} words")
        logger.info(f"   Target Vocab: {len(neural_tgt_vocab)} words")
        return True
        
    except ImportError as e:
        logger.warning(f"⚠️ Neural model dependencies not available: {str(e)}")
        return False
    except Exception as e:
        logger.error(f"❌ Failed to load neural model: {str(e)}")
        import traceback
        traceback.print_exc()
        return False
        
        # Load weights
        neural_model.load_state_dict(checkpoint['model_state_dict'])
        neural_model.eval()
        
        neural_loaded = True
        logger.info(f"✅ Neural model loaded successfully!")
        logger.info(f"   Source Vocab: {len(neural_src_vocab)} words")
        logger.info(f"   Target Vocab: {len(neural_tgt_vocab)} words")
        logger.info(f"   Model Config: {neural_config.D_MODEL}d, {neural_config.N_ENCODER_LAYERS}L")
        return True
        
    except ImportError as e:
        logger.warning(f"⚠️ Neural model dependencies not available: {str(e)}")
        return False
    except Exception as e:
        logger.error(f"❌ Failed to load neural model: {str(e)}")
        import traceback
        traceback.print_exc()
        return False

def translate_with_neural(text, from_lang='dangme', to_lang='english'):
    """Translate using the neural model"""
    global neural_model, neural_src_vocab, neural_tgt_vocab, neural_config, neural_loaded
    
    if not neural_loaded or neural_model is None:
        return ""
    
    try:
        # Only handle Dangme -> English for now
        if from_lang != 'dangme' or to_lang != 'english':
            return ""
        
        # Encode source
        src = neural_src_vocab.encode(text, neural_config.MAX_LENGTH, True, True)
        src = src.unsqueeze(0).to(neural_config.DEVICE)
        
        with torch.no_grad():
            # Encode
            src_mask = neural_model.make_src_mask(src)
            src_emb = neural_model.pos_enc(
                neural_model.src_embed(src) * math.sqrt(neural_model.d_model)
            )
            
            for layer in neural_model.encoder:
                src_emb = layer(src_emb, src_mask)
            
            # Decode
            tgt = torch.tensor([[neural_tgt_vocab.word2idx['<SOS>']]], device=neural_config.DEVICE)
            
            for _ in range(neural_config.MAX_LENGTH):
                tgt_mask = neural_model.make_tgt_mask(tgt)
                tgt_emb = neural_model.pos_enc(
                    neural_model.tgt_embed(tgt) * math.sqrt(neural_model.d_model)
                )
                
                for layer in neural_model.decoder:
                    tgt_emb = layer(tgt_emb, src_emb, src_mask, tgt_mask)
                
                logits = neural_model.fc_out(tgt_emb)
                next_token = logits[:, -1, :].argmax(dim=-1)
                
                if next_token.item() == neural_tgt_vocab.word2idx['<EOS>']:
                    break
                
                tgt = torch.cat([tgt, next_token.unsqueeze(0)], dim=1)
            
            result = neural_tgt_vocab.decode(tgt.squeeze(0))
            return result if result else ""
            
    except Exception as e:
        logger.error(f"Neural translation error: {str(e)}")
        return ""

def detect_language(text):
    """Detect if text is Dangme or English"""
    try:
        # Check if it's a number
        if re.match(r'^[\d,.\s]+$', text):
            return 'english'
        
        # Check against Dangme vocabulary
        dangme_words = set(translator.rules.translations.get('dangme_to_english', {}).keys())
        words = text.lower().split()
        
        if not words:
            return 'english'
        
        dangme_count = sum(1 for w in words if w in dangme_words)
        
        # Check for Dangme tone marks
        tone_chars = 'áãéɛ́ɛ̃íĩóɔ́ɔ̃úũ'
        has_tone = any(c in text for c in tone_chars)
        
        # If more than 30% of words are in Dangme vocab OR has tone marks
        if (dangme_count / len(words) > 0.3) or has_tone:
            return 'dangme'
        
        return 'english'
        
    except Exception as e:
        logger.debug(f"Language detection error: {str(e)}")
        return 'english'

# Load neural model on startup
logger.info("🔄 Loading neural translation model...")
load_neural_model()

# ============================================================
# VOICE EFFECT FUNCTIONS (keep existing)
# ============================================================

def apply_mature_male_effect(audio_data, sample_rate):
    """Apply effects for a mature male with a beautiful voice"""
    if len(audio_data) == 0:
        return audio_data

    old_length = len(audio_data)
    new_length = int(old_length * (2.0 ** (1/12.0)))
    x_old = np.linspace(0, 1, old_length)
    x_new = np.linspace(0, 1, new_length)
    pitched_audio = np.interp(x_new, x_old, audio_data)

    fft_data = np.fft.rfft(pitched_audio)
    freqs = np.fft.rfftfreq(len(pitched_audio), 1/sample_rate)

    fft_data[(freqs > 200) & (freqs < 800)] *= 1.3
    fft_data[(freqs > 3000) & (freqs < 5000)] *= 1.2
    fft_data[(freqs > 5000) & (freqs < 8000)] *= 0.8

    processed_audio = np.fft.irfft(fft_data, n=len(pitched_audio))

    reverb_time = 0.3
    reverb_samples = int(reverb_time * sample_rate)
    reverb = np.zeros_like(processed_audio)
    decay = np.linspace(1, 0, reverb_samples)

    limit = min(len(processed_audio), reverb_samples)
    reverb[:limit] = processed_audio[:limit] * decay[:limit]

    processed_audio = processed_audio * 0.8 + reverb * 0.2

    max_val = np.max(np.abs(processed_audio))
    if max_val > 0:
        processed_audio = (processed_audio / max_val) * 0.9

    return processed_audio

def apply_baby_voice_effect(audio_data, sample_rate, gender):
    """Apply baby voice characteristics"""
    if len(audio_data) == 0:
        return audio_data

    pitch_shift = 8 if gender == 'female' else 6
    old_length = len(audio_data)
    new_length = int(old_length * (2.0 ** (-pitch_shift/12.0)))
    x_old = np.linspace(0, 1, old_length)
    x_new = np.linspace(0, 1, new_length)
    pitched_audio = np.interp(x_new, x_old, audio_data)

    fft_data = np.fft.rfft(pitched_audio)
    freqs = np.fft.rfftfreq(len(pitched_audio), 1/sample_rate)

    fft_data[(freqs > 500) & (freqs < 3000)] *= 1.5
    fft_data[freqs < 200] *= 0.5
    fft_data[freqs > 5000] *= 0.7

    baby_audio = np.fft.irfft(fft_data)

    noise = np.random.normal(0, 0.01, len(baby_audio))
    noise_fft = np.fft.rfft(noise)
    noise_fft[freqs < 2000] = 0
    filtered_noise = np.fft.irfft(noise_fft)
    baby_audio = baby_audio + filtered_noise

    max_val = np.max(np.abs(baby_audio))
    if max_val > 0:
        baby_audio = (baby_audio / max_val) * 0.9

    return baby_audio

def apply_adolescent_voice_effect(audio_data, sample_rate, gender):
    """Apply adolescent voice characteristics"""
    if len(audio_data) == 0:
        return audio_data

    pitch_shift = 4 if gender == 'female' else 2
    old_length = len(audio_data)
    new_length = int(old_length * (2.0 ** (-pitch_shift/12.0)))
    x_old = np.linspace(0, 1, old_length)
    x_new = np.linspace(0, 1, new_length)
    pitched_audio = np.interp(x_new, x_old, audio_data)

    fft_data = np.fft.rfft(pitched_audio)
    freqs = np.fft.rfftfreq(len(pitched_audio), 1/sample_rate)

    fft_data[(freqs > 300) & (freqs < 2500)] *= 1.2
    adolescent_audio = np.fft.irfft(fft_data)

    if gender == 'male':
        instability = np.sin(np.linspace(0, 20*np.pi, len(adolescent_audio))) * 0.05
        adolescent_audio = adolescent_audio * (1 + instability)

    max_val = np.max(np.abs(adolescent_audio))
    if max_val > 0:
        adolescent_audio = (adolescent_audio / max_val) * 0.95

    return adolescent_audio

def apply_elderly_voice_effect(audio_data, sample_rate, gender):
    """Apply elderly voice characteristics"""
    if len(audio_data) == 0:
        return audio_data

    pitch_shift = -2 if gender == 'female' else -3
    old_length = len(audio_data)
    new_length = int(old_length * (2.0 ** (-pitch_shift/12.0)))
    x_old = np.linspace(0, 1, old_length)
    x_new = np.linspace(0, 1, new_length)
    pitched_audio = np.interp(x_new, x_old, audio_data)

    fft_data = np.fft.rfft(pitched_audio)
    freqs = np.fft.rfftfreq(len(pitched_audio), 1/sample_rate)

    fft_data[freqs > 3000] *= 0.6

    tremolo_depth = 0.1
    tremolo_rate = 5
    t = np.arange(len(pitched_audio)) / sample_rate
    tremolo = 1 - tremolo_depth * np.sin(2 * np.pi * tremolo_rate * t)
    pitched_audio = pitched_audio * tremolo

    elderly_audio = np.fft.irfft(fft_data)

    noise = np.random.normal(0, 0.005, len(elderly_audio))
    elderly_audio = elderly_audio + noise

    max_val = np.max(np.abs(elderly_audio))
    if max_val > 0:
        elderly_audio = (elderly_audio / max_val) * 0.9

    return elderly_audio

def apply_female_voice_effect(audio_data, sample_rate, pitch_shift=4):
    """Apply female voice characteristics"""
    if len(audio_data) == 0:
        return audio_data

    old_length = len(audio_data)
    new_length = int(old_length * (2.0 ** (-pitch_shift/12.0)))
    x_old = np.linspace(0, 1, old_length)
    x_new = np.linspace(0, 1, new_length)
    pitched_audio = np.interp(x_new, x_old, audio_data)

    fft_data = np.fft.rfft(pitched_audio)
    freqs = np.fft.rfftfreq(len(pitched_audio), 1/sample_rate)
    fft_data[freqs > 1000] *= 1.2
    fft_data[freqs < 100] *= 0.8

    female_audio = np.fft.irfft(fft_data)

    max_val = np.max(np.abs(female_audio))
    if max_val > 0:
        female_audio = (female_audio / max_val) * 0.8

    return female_audio

def apply_earth_shaking_effect(audio_data, sample_rate):
    """Apply earth-shaking bass boost effect"""
    if len(audio_data) == 0:
        return audio_data
    
    fft_data = np.fft.rfft(audio_data)
    freqs = np.fft.rfftfreq(len(audio_data), 1/sample_rate)
    
    fft_data[freqs > 200] *= 0.5
    fft_data[freqs < 100] *= 2.0
    processed_audio = np.fft.irfft(fft_data)
    processed_audio = processed_audio * 5
    
    max_val = np.max(np.abs(processed_audio))
    if max_val > 0:
        processed_audio = (processed_audio / max_val) * 0.9
    
    return processed_audio

def apply_monkey_voice_effect(audio_data, sample_rate):
    """Improved monkey voice effect"""
    if len(audio_data) == 0:
        return audio_data

    old_length = len(audio_data)
    new_length = int(old_length * (2.0 ** (-6/12.0)))
    x_old = np.linspace(0, 1, old_length)
    x_new = np.linspace(0, 1, new_length)
    pitched_audio = np.interp(x_new, x_old, audio_data)

    fft_data = np.fft.rfft(pitched_audio)
    freqs = np.fft.rfftfreq(len(pitched_audio), 1/sample_rate)

    fft_data[(freqs > 800) & (freqs < 3000)] *= 2.0
    fft_data[freqs < 200] *= 0.2
    fft_data[freqs > 6000] *= 0.4

    processed_audio = np.fft.irfft(fft_data)

    vibrato_rate = 7
    vibrato_depth = 0.1
    t = np.arange(len(processed_audio)) / sample_rate
    vibrato = 1 + vibrato_depth * np.sin(2 * np.pi * vibrato_rate * t)
    processed_audio = processed_audio * vibrato

    max_val = np.max(np.abs(processed_audio))
    if max_val > 0:
        processed_audio = (processed_audio / max_val) * 0.85

    return processed_audio

def apply_parrot_voice_effect(audio_data, sample_rate):
    """Create a pleasant parrot-like voice"""
    if len(audio_data) == 0:
        return audio_data

    old_length = len(audio_data)
    new_length = int(old_length * (2.0 ** (-6/12.0)))
    x_old = np.linspace(0, 1, old_length)
    x_new = np.linspace(0, 1, new_length)
    pitched_audio = np.interp(x_new, x_old, audio_data)

    fft_data = np.fft.rfft(pitched_audio)
    freqs = np.fft.rfftfreq(len(pitched_audio), 1/sample_rate)

    fft_data[(freqs > 1000) & (freqs < 4000)] *= 2.0
    fft_data[freqs < 500] *= 0.2

    processed_audio = np.fft.irfft(fft_data)

    echo_delay = int(0.1 * sample_rate)
    echo = np.zeros(len(processed_audio) + echo_delay)
    echo[:len(processed_audio)] += processed_audio * 0.7
    echo[echo_delay:] += processed_audio * 0.3

    max_val = np.max(np.abs(echo))
    if max_val > 0:
        echo = (echo / max_val) * 0.9

    return echo[:len(processed_audio)]

def apply_sparrow_voice_effect(audio_data, sample_rate):
    """Create a beautiful song sparrow-like voice"""
    if len(audio_data) == 0:
        return audio_data

    old_length = len(audio_data)
    new_length = int(old_length * (2.0 ** (-12/12.0)))
    x_old = np.linspace(0, 1, old_length)
    x_new = np.linspace(0, 1, new_length)
    pitched_audio = np.interp(x_new, x_old, audio_data)

    fft_data = np.fft.rfft(pitched_audio)
    freqs = np.fft.rfftfreq(len(pitched_audio), 1/sample_rate)

    fft_data[(freqs > 2000) & (freqs < 6000)] *= 2.5
    fft_data[freqs < 1000] *= 0.1

    processed_audio = np.fft.irfft(fft_data)

    tremolo_rate = 8
    tremolo_depth = 0.3
    t = np.arange(len(processed_audio)) / sample_rate
    tremolo = 1 - tremolo_depth * np.sin(2 * np.pi * tremolo_rate * t)
    processed_audio = processed_audio * tremolo

    max_val = np.max(np.abs(processed_audio))
    if max_val > 0:
        processed_audio = (processed_audio / max_val) * 0.7

    return processed_audio

def apply_dolphin_voice_effect(audio_data, sample_rate):
    """Create a pleasant dolphin-like voice"""
    if len(audio_data) == 0:
        return audio_data

    old_length = len(audio_data)
    new_sample_rate = sample_rate * 2
    x_old = np.linspace(0, 1, old_length)
    x_new = np.linspace(0, 1, int(old_length * 2))
    upsampled = np.interp(x_new, x_old, audio_data)

    pitched_length = int(len(upsampled) * (2.0 ** (-24/12.0)))
    x_pitched = np.linspace(0, 1, pitched_length)
    pitched_audio = np.interp(x_pitched, x_new, upsampled)

    fft_data = np.fft.rfft(pitched_audio)
    freqs = np.fft.rfftfreq(len(pitched_audio), 1/new_sample_rate)

    fft_data[(freqs > 8000) & (freqs < 20000)] *= 3.0
    fft_data[freqs < 5000] *= 0.1

    processed_audio = np.fft.irfft(fft_data)

    click_rate = 20
    click_samples = int(new_sample_rate / click_rate)
    click = np.zeros(len(processed_audio))

    for i in range(0, len(click), click_samples):
        if i + 100 < len(click):
            click[i:i+100] = np.random.normal(0, 0.2, 100)

    processed_audio = processed_audio * 0.7 + click * 0.3

    final_length = int(len(processed_audio) / 2)
    x_final = np.linspace(0, 1, final_length)
    final_audio = np.interp(x_final, np.linspace(0, 1, len(processed_audio)), processed_audio)

    max_val = np.max(np.abs(final_audio))
    if max_val > 0:
        final_audio = (final_audio / max_val) * 0.8

    return final_audio

# ============================================================
# AUDIO PROCESSING FUNCTIONS
# ============================================================

def remove_silence(data, threshold=0.02):
    """Remove silence from the beginning and end of audio data"""
    if len(data) == 0:
        return data

    non_silent = np.where(np.abs(data) > threshold)[0]
    if len(non_silent) == 0:
        return np.array([])

    start = max(0, non_silent[0] - 100)
    end = min(len(data), non_silent[-1] + 100)

    return data[start:end]

def adjust_speed(audio, sample_rate, speed):
    """Adjust audio speed without changing pitch"""
    if speed == 1.0:
        return audio
    
    old_length = len(audio)
    new_length = int(old_length / speed)
    x_old = np.linspace(0, 1, old_length)
    x_new = np.linspace(0, 1, new_length)
    return np.interp(x_new, x_old, audio)

def concatenate_audio_original(files, speed=1.0):
    """Original voice with mature male effect"""
    combined = np.array([], dtype=np.float32)
    sample_rate = None

    for file in files:
        filepath = os.path.join(audio_dir, file)
        if os.path.exists(filepath):
            try:
                data, sr = sf.read(filepath, dtype='float32')
                if sample_rate is None:
                    sample_rate = sr

                if len(data.shape) > 1:
                    data = np.mean(data, axis=1)

                data = remove_silence(data, threshold=0.01)
                data = apply_mature_male_effect(data, sr)

                combined = np.concatenate((combined, data))
            except Exception as e:
                logger.error(f"Error processing {filepath}: {str(e)}")
                continue

    if speed != 1.0 and len(combined) > 0:
        combined = adjust_speed(combined, sample_rate, speed)

    return combined, sample_rate

def concatenate_audio_male(files, speed=1.0):
    """Adult male voice processing"""
    combined_audio = np.array([], dtype=np.float32)
    sample_rate = None

    for file in files:
        filepath = os.path.join(audio_dir, file)
        if os.path.exists(filepath):
            try:
                data, fs = sf.read(filepath, dtype='float32')
                if sample_rate is None:
                    sample_rate = fs

                if len(data.shape) > 1:
                    data = np.mean(data, axis=1)

                data = remove_silence(data)

                fft_data = np.fft.rfft(data)
                freqs = np.fft.rfftfreq(len(data), 1/fs)

                fft_data[(freqs > 80) & (freqs < 200)] *= 1.5
                fft_data[(freqs > 200) & (freqs < 1000)] *= 1.2
                fft_data[(freqs > 5000) & (freqs < 8000)] *= 0.7

                data = np.fft.irfft(fft_data)
                data = np.tanh(data * 1.1)

                combined_audio = np.concatenate((combined_audio, data))
            except Exception as e:
                logger.error(f"Error processing {filepath}: {str(e)}")

    if speed != 1.0 and len(combined_audio) > 0:
        combined_audio = adjust_speed(combined_audio, sample_rate, speed)

    return combined_audio, sample_rate

def concatenate_audio_female(files, speed=1.0, pitch_shift=4):
    """Female voice processing"""
    combined_audio = np.array([])
    sample_rate = None

    for file in files:
        filepath = os.path.join(audio_dir, file)
        if os.path.exists(filepath):
            try:
                data, fs = sf.read(filepath)
                if sample_rate is None:
                    sample_rate = fs

                if data.dtype != np.float32:
                    data = data.astype(np.float32)

                data = remove_silence(data)
                data = apply_female_voice_effect(data, fs, pitch_shift)

                combined_audio = np.concatenate((combined_audio, data))
            except Exception as e:
                logger.error(f"Error processing file {filepath}: {e}")

    if speed != 1.0:
        combined_audio = adjust_speed(combined_audio, sample_rate, speed)

    return combined_audio, sample_rate

def concatenate_audio_with_effect(files, speed=1.0, age_group='adult', gender='male'):
    """Concatenate audio with specified age and gender effects"""
    combined_audio = np.array([])
    sample_rate = None

    for file in files:
        filepath = os.path.join(audio_dir, file)
        if os.path.exists(filepath):
            try:
                data, fs = sf.read(filepath)
                if sample_rate is None:
                    sample_rate = fs

                if data.dtype != np.float32:
                    data = data.astype(np.float32)

                data = remove_silence(data)

                if age_group == 'baby':
                    data = apply_baby_voice_effect(data, fs, gender)
                elif age_group == 'adolescent':
                    data = apply_adolescent_voice_effect(data, fs, gender)
                elif age_group == 'elderly':
                    data = apply_elderly_voice_effect(data, fs, gender)
                else:
                    if gender == 'female':
                        data = apply_female_voice_effect(data, fs, 4)
                    else:
                        data = apply_earth_shaking_effect(data, fs)

                combined_audio = np.concatenate((combined_audio, data))
            except Exception as e:
                logger.error(f"Error processing file {filepath}: {e}")

    if speed != 1.0:
        combined_audio = adjust_speed(combined_audio, sample_rate, speed)

    return combined_audio, sample_rate

def concatenate_audio_bass(files, speed=1.0, silence_threshold=0.02):
    """Audio concatenation with bass boost effect"""
    combined_audio = np.array([])
    sample_rate = None

    for file in files:
        filepath = os.path.join(audio_dir, file)
        if os.path.exists(filepath):
            try:
                data, fs = sf.read(filepath)
                if sample_rate is None:
                    sample_rate = fs

                if data.dtype != np.float32:
                    data = data.astype(np.float32)

                data = remove_silence(data, threshold=silence_threshold)
                if len(data) == 0:
                    continue

                data = apply_earth_shaking_effect(data, fs)
                combined_audio = np.concatenate((combined_audio, data))
            except Exception as e:
                logger.error(f"Error processing file {filepath}: {e}")

    if sample_rate is None:
        raise ValueError("No valid audio files found to process.")

    if speed != 1.0:
        combined_audio = adjust_speed(combined_audio, sample_rate, speed)

    combined_audio = apply_earth_shaking_effect(combined_audio, sample_rate)

    return combined_audio, sample_rate

# ============================================================
# NUMBER TO WAV SEQUENCE FUNCTIONS
# ============================================================

master_code = {}

def generate_wav_sequence(number):
    if number in master_code:
        return master_code[number]
    elif number < 1:
        return []
    else:
        base_wavs = {
            1: "1.wav", 2: "2.wav", 3: "3.wav", 4: "4.wav", 5: "5.wav",
            6: "6.wav", 7: "7.wav", 8: "8.wav", 9: "9.wav", 10: "10.wav",
            20: "20-90.wav", 30: "20-90.wav", 40: "20-90.wav", 50: "20-90.wav",
            60: "20-90.wav", 70: "20-90.wav", 80: "20-90.wav", 90: "20-90.wav",
            100: "100.wav", 1000: "1000.wav", 1000000: "1000000.wav"
        }
        ke_wav = "KƐ.wav"
        e_wav = "E.wav"
        nya_wav = "NYÃ.wav"

        def get_wav(digit):
            return base_wavs.get(digit, "")

        if number < 11:
            return [get_wav(number)]
        elif number < 20:
            return [get_wav(10), ke_wav, get_wav(number % 10)]
        elif number < 100:
            tens = (number // 10) * 10
            units = number % 10
            if units == 0:
                return [get_wav(tens), get_wav(tens // 10)]
            else:
                return [get_wav(tens), get_wav(tens // 10), ke_wav, get_wav(units)]
        elif number < 1000:
            hundreds = number // 100
            remainder = number % 100
            if remainder == 0:
                return [get_wav(100), get_wav(hundreds)]
            else:
                return [get_wav(100), get_wav(hundreds)] + generate_wav_sequence(remainder)
        elif number < 1000000:
            thousands = number // 1000
            remainder = number % 1000
            thousand_part = [get_wav(1000)] + generate_wav_sequence(thousands)
            fixed_sequence = [ke_wav, e_wav, nya_wav]
            if remainder == 0:
                return thousand_part
            else:
                return thousand_part + fixed_sequence + generate_wav_sequence(remainder)
        else:
            millions = number // 1000000
            remainder = number % 1000000
            million_part = [get_wav(1000000)] + generate_wav_sequence(millions)
            connector_sequence = [ke_wav, e_wav, nya_wav]
            if remainder == 0:
                return million_part
            else:
                return million_part + connector_sequence + generate_wav_sequence(remainder)

# ============================================================
# TEXT PROCESSING FUNCTIONS
# ============================================================

def split_into_phonemes(text, phoneme_map):
    text = text.replace(" ", "")
    phonemes = []
    i = 0
    n = len(text)

    while i < n:
        matched = False
        for length in range(min(5, n - i), 0, -1):
            substring = text[i:i+length]
            if substring in phoneme_map:
                phonemes.append(phoneme_map[substring])
                i += length
                matched = True
                break
            elif substring.lower() in phoneme_map:
                phonemes.append(phoneme_map[substring.lower()])
                i += length
                matched = True
                break
            elif substring.upper() in phoneme_map:
                phonemes.append(phoneme_map[substring.upper()])
                i += length
                matched = True
                break
        if not matched:
            i += 1
    return phonemes

def process_text(text):
    """Handle decimal points only between numbers"""
    number_pattern = r'\d+\.\d+'
    processed = []
    last_end = 0
    for match in re.finditer(number_pattern, text):
        if match.start() > last_end:
            processed.append(text[last_end:match.start()])
        num_parts = match.group().split('.')
        processed.append(num_parts[0])
        processed.append('.')
        processed.append(num_parts[1])
        last_end = match.end()
    if last_end < len(text):
        processed.append(text[last_end:])
    return ''.join(processed)

def add_pauses_for_punctuation(audio_files):
    """Insert pause audio files after punctuation marks"""
    pause_wav = "PAUSE.wav"
    processed_files = []
    for i, file in enumerate(audio_files):
        processed_files.append(file)
        if (file.endswith('.wav') and
            any(file.startswith(p) for p in ['.', ',', '!', '?', ';', ':']) and
            not (i > 0 and audio_files[i-1].isdigit() and
                 i < len(audio_files)-1 and audio_files[i+1].isdigit())):
            processed_files.append(pause_wav)
    return processed_files

# ============================================================
# LOGGING FUNCTIONS
# ============================================================

def log_activity(user_id, username, ip_address, action):
    """Log user activity to the database."""
    activity = ActivityLog(
        user_id=user_id,
        username=username,
        ip_address=ip_address,
        action=action
    )
    db.session.add(activity)
    db.session.commit()

# ============================================================
# ROUTE INITIALIZATION
# ============================================================

def init_routes(app):
    if getattr(app, 'routes_initialized', False):
        return
    app.routes_initialized = True

    # ============= SHARED DATA CACHE =============
    _synonyms_cache = {}
    _all_dangme_words_cache = []
    _long_intonated_phrases_cache = []

    def get_synonyms_data():
        nonlocal _synonyms_cache, _all_dangme_words_cache
        if _synonyms_cache and _all_dangme_words_cache:
            return _synonyms_cache, _all_dangme_words_cache
            
        try:
            from collections import defaultdict
            source = translator.rules.translations.get('dangme_to_english', {})
            
            _all_dangme_words_cache = [w for w in source.keys() if len(w.split()) == 1 and len(w) >= 3]
            
            eng_to_dangme = defaultdict(set)
            for dangme, translations in source.items():
                if len(dangme.split()) > 1: continue
                    
                if isinstance(translations, str):
                    translations = [translations]
                for eng in translations:
                    if isinstance(eng, str):
                        eng_clean = eng.lower().strip()
                        if len(eng_clean) > 2:
                            eng_to_dangme[eng_clean].add(dangme)
                    
            synonyms = defaultdict(set)
            for eng, dangme_set in eng_to_dangme.items():
                if len(dangme_set) > 1:
                    for word in dangme_set:
                        synonyms[word].update(dangme_set - {word})
            
            _synonyms_cache = {k: list(v) for k, v in synonyms.items()}
            return _synonyms_cache, _all_dangme_words_cache
        except Exception as e:
            logger.error(f"Error loading synonym data: {e}")
            return {}, []

    def get_long_intonated_phrases():
        nonlocal _long_intonated_phrases_cache
        if _long_intonated_phrases_cache:
            return _long_intonated_phrases_cache
        try:
            source = translator.rules.translations.get('dangme_to_english', {})
            intonation_chars = 'áãéɛɛ́ɛ̃íĩóɔɔ́ɔ̃úũã́ɛ̃́ĩ́ɔ̃́ṹɔ̄ɛ̄ūōīēāɔ̃̄ɛ̃̄ũ̄ĩ̄ã̄'
            _long_intonated_phrases_cache = [
                w for w in source.keys()
                if len(w.split()) >= 4 and any(c in intonation_chars for c in w.lower())
            ]
            return _long_intonated_phrases_cache
        except Exception as e:
            logger.error(f"Error loading long intonated phrases: {e}")
            return []

    @app.route('/audio_files/<path:filename>')
    def serve_audio(filename):
        return send_from_directory(audio_dir, filename)

    @app.route('/')
    def home():
        return render_template('index.html')

    @app.route('/login', methods=['GET', 'POST'])
    def login():
        if request.method == 'POST':
            username = request.form['username']
            password = request.form['password']
            user = User.query.filter_by(username=username).first()

            if user and user.check_password(password):
                login_user(user)
                log_activity(user.id, user.username, request.remote_addr, "Logged in")
                names = []
                if user.full_names:
                    try:
                        names = json.loads(user.full_names)
                    except:
                        names = [user.full_names] if user.full_names else [user.username]
                else:
                    names = [user.username]
                names_param = ",".join(names)
                return redirect(url_for('app_route', names=names_param))
            flash('Login Unsuccessful. Please check username and password', 'danger')
        names = request.args.get('names', '')
        return render_template('login.html', names=names)

    @app.route('/forgot-password')
    def forgot_password_page():
        flash('Password reset is not available. Please contact administrator.', 'info')
        return redirect(url_for('login'))    

    @app.route('/register', methods=['GET', 'POST'])
    def register():
        if request.method == 'POST':
            username = request.form['username']
            email = request.form['email']
            password = request.form['password']
            confirm_password = request.form['confirm_password']
            names_input = request.form.get('names', '').strip()
            if names_input:
                clean_name = names_input.replace('"', '').replace("'", "").replace('[', '').replace(']', '').replace(',', '').strip()
            else:
                clean_name = username
            full_name = clean_name
            if not username or not password or not email:
                flash('Please fill in all fields', 'danger')
                return render_template('register.html')
            if password != confirm_password:
                flash('Passwords do not match', 'danger')
                return render_template('register.html')
            existing_user = User.query.filter_by(username=username).first()
            if existing_user:
                flash('Username already exists', 'danger')
                return render_template('register.html')
            existing_email = User.query.filter_by(email=email).first()
            if existing_email:
                flash('Email already registered', 'danger')
                return render_template('register.html')
            
            try:
                new_user = User(username=username, email=email)
                new_user.set_password(password)
                new_user.full_names = full_name
                db.session.add(new_user)
                db.session.commit()
                log_activity(new_user.id, new_user.username, request.remote_addr, "Registered")
                flash('Registration successful! Please log in.', 'success')
                return redirect(url_for('login'))
            except Exception as e:
                flash(f'Registration failed: {str(e)}', 'danger')
                return render_template('register.html')
        return render_template('register.html')

    @app.route('/logout')
    @login_required
    def logout():
        logout_user()
        flash('You have been logged out.', 'info')
        return redirect(url_for('home'))

    @app.route('/app')
    @login_required
    def app_route():
        names_param = request.args.get('names', '')
        if names_param:
            full_name = names_param
        else:
            full_name = current_user.full_names if current_user.full_names else current_user.username
        return render_template('app.html',
                            username=current_user.username,
                            full_names=full_name)

    # ============================================================
    # TRANSLATION ENDPOINT - UPDATED WITH NEURAL MODEL
    # ============================================================
    
    @app.route('/api/translate', methods=['POST'])
    @login_required
    def translate_text():
        """Unified translation service with neural model support"""
        try:
            data = request.get_json()
            text = data.get('text', '').strip()
            from_lang = data.get('from_language', 'auto')
            to_lang = data.get('to_language', 'english')
            
            if not text:
                return jsonify({'success': False, 'error': 'No text provided'}), 400
            
            result = ""
            method_used = "rule-based"
            
            # 1. Auto-detect language if needed
            if from_lang == 'auto':
                from_lang = detect_language(text)
                logger.debug(f"Auto-detected language: {from_lang}")
            
            # 2. Check if it's a number - use number translator
            if re.match(r'^[\d,.\s]+$', text.strip()) and to_lang == 'dangme':
                result = translator.translate(text, from_lang, to_lang)
                method_used = "number"
                logger.debug(f"Number translation: {text} -> {result}")
            
            # 3. Try Neural Model first (Dangme -> English)
            elif neural_loaded and from_lang == 'dangme' and to_lang == 'english':
                try:
                    neural_result = translate_with_neural(text, 'dangme', 'english')
                    if neural_result and neural_result != text:
                        result = neural_result
                        method_used = "neural"
                        logger.debug(f"Neural translation: {text} -> {result}")
                    else:
                        # Fallback to rule-based
                        result = translator.translate(text, from_lang, to_lang)
                        method_used = "rule-based"
                        logger.debug(f"Rule-based fallback: {text} -> {result}")
                except Exception as e:
                    logger.debug(f"Neural translation failed: {str(e)}")
                    result = translator.translate(text, from_lang, to_lang)
                    method_used = "rule-based"
            
            # 4. Try Neural for English -> Dangme (if available)
            elif neural_loaded and from_lang == 'english' and to_lang == 'dangme':
                try:
                    neural_result = translate_with_neural(text, 'english', 'dangme')
                    if neural_result and neural_result != text:
                        result = neural_result
                        method_used = "neural"
                    else:
                        result = translator.translate(text, from_lang, to_lang)
                        method_used = "rule-based"
                except Exception as e:
                    logger.debug(f"Neural translation failed: {str(e)}")
                    result = translator.translate(text, from_lang, to_lang)
                    method_used = "rule-based"
            
            # 5. Fallback to rule-based for everything else
            else:
                result = translator.translate(text, from_lang, to_lang)
                method_used = "rule-based"
                logger.debug(f"Rule-based translation: {text} -> {result}")
            
            # If result is empty or same as input, try harder with rule-based
            if not result or result == text:
                result = translator.translate(text, from_lang, to_lang)
                method_used = "rule-based-fallback"
            
            # Log the translation
            log_activity(current_user.id, current_user.username, request.remote_addr,
                        f"Translation ({method_used}): {text[:50]}... -> {result[:50]}...")
            
            return jsonify({
                'success': True,
                'translated_text': result,
                'original': text,
                'method': method_used,
                'from_language': from_lang,
                'to_language': to_lang,
                'neural_loaded': neural_loaded
            })
            
        except Exception as e:
            logger.error(f"Translation error: {str(e)}")
            import traceback
            traceback.print_exc()
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/translate/suggest', methods=['POST'])
    @login_required
    def suggest_translation():
        """Get suggestions for similar words."""
        try:
            data = request.json
            text = data.get('text', '').strip()
            language = data.get('language', 'dangme').lower()

            if not text:
                return jsonify({'success': False, 'error': 'No text provided'}), 400

            suggestions = translator.find_similar_words(text, language)

            return jsonify({
                'success': True,
                'text': text,
                'suggestions': suggestions,
                'count': len(suggestions)
            })
        except Exception as e:
            logger.error(f"Suggestion error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/translate/add', methods=['POST'])
    @login_required
    def add_translation():
        """Add a new translation to the database (admin only)."""
        try:
            if not current_user.is_admin:
                return jsonify({'success': False, 'error': 'Admin access required'}), 403

            data = request.json
            dangme = data.get('dangme', '').strip()
            english = data.get('english', '').strip()

            if not dangme or not english:
                return jsonify({'success': False, 'error': 'Both Dangme and English are required'}), 400

            translator.add_translation(dangme, english)
            
            log_activity(current_user.id, current_user.username, request.remote_addr,
                        f"Added translation: {dangme} -> {english}")
            
            return jsonify({
                'success': True,
                'message': f'Translation added: {dangme} -> {english}'
            })
        except Exception as e:
            logger.error(f"Add translation error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/translate/stats', methods=['GET'])
    @login_required
    def get_translation_stats():
        """Get translation database statistics including neural model status"""
        try:
            stats = {
                'dangme_words': len(translator.rules.translations.get('dangme_to_english', {})),
                'english_words': len(translator.rules.translations.get('english_to_dangme', {})),
                'neural': {
                    'loaded': neural_loaded,
                    'model_path': neural_model_path,
                    'src_vocab_size': len(neural_src_vocab) if neural_src_vocab else 0,
                    'tgt_vocab_size': len(neural_tgt_vocab) if neural_tgt_vocab else 0
                }
            }

            return jsonify({
                'success': True,
                'stats': stats
            })
        except Exception as e:
            logger.error(f"Translation stats error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    # ============================================================
    # TTS ENDPOINT - KEEP EXISTING
    # ============================================================
    
    @app.route('/tts', methods=['POST'])
    @login_required
    def tts():
        try:
            data = request.json
            text = data.get('text')
            speed = float(data.get('speed', 1.0))
            voice_type = data.get('voiceType', 'adult-female')

            if not text:
                return jsonify({"error": "No text provided"}), 400

            processed_text = process_text(text)
            tokens = re.findall(r'\d+\.\d+|\d+|\D+', processed_text)
            logger.info(f"TTS: Text='{text}', ProcessedText='{processed_text}', Tokens={tokens}, VoiceType={voice_type}")
            audio_files = []

            for token in tokens:
                logger.debug(f"TTS: Processing token='{token}'")
                if '.' in token and token.replace('.', '').isdigit():
                    parts = token.split('.')
                    audio_files.extend(generate_wav_sequence(int(parts[0])))
                    audio_files.append("NGMLÓBI.wav")
                    for digit in parts[1]:
                        audio_files.extend(generate_wav_sequence(int(digit)))
                elif token.isdigit():
                    audio_files.extend(generate_wav_sequence(int(token)))
                else:
                    cleaned_token = re.sub(r'[.,!?;:]$', '', token)
                    if cleaned_token:
                        word_wav = f"{cleaned_token}.wav"
                        word_found = False
                        word_wav_path = os.path.join(audio_dir, word_wav)
                        if os.path.exists(word_wav_path):
                            audio_files.append(word_wav)
                            word_found = True
                        else:
                            for f in os.listdir(audio_dir):
                                if f.lower() == word_wav.lower():
                                    audio_files.append(f)
                                    word_found = True
                                    break
                        if not word_found:
                            phonemes = split_into_phonemes(cleaned_token, valid_word_file_map)
                            audio_files.extend(phonemes)
                    if token[-1] in '.,!?;:':
                        audio_files.append(token[-1] + '.wav')

            audio_files = add_pauses_for_punctuation(audio_files)
            logger.info(f"TTS: Audio files collected: {audio_files}")

            if voice_type == 'original':
                combined_audio, sample_rate = concatenate_audio_original(audio_files, speed)
            elif voice_type == 'mature-male':
                combined_audio, sample_rate = concatenate_audio_bass(audio_files, speed)
                combined_audio = apply_mature_male_effect(combined_audio, sample_rate)
            elif voice_type == 'baby-male':
                combined_audio, sample_rate = concatenate_audio_with_effect(audio_files, speed, 'baby', 'male')
            elif voice_type == 'baby-female':
                combined_audio, sample_rate = concatenate_audio_with_effect(audio_files, speed, 'baby', 'female')
            elif voice_type == 'adolescent-male':
                combined_audio, sample_rate = concatenate_audio_with_effect(audio_files, speed, 'adolescent', 'male')
            elif voice_type == 'adolescent-female':
                combined_audio, sample_rate = concatenate_audio_with_effect(audio_files, speed, 'adolescent', 'female')
            elif voice_type == 'adult-male':
                combined_audio, sample_rate = concatenate_audio_male(audio_files, speed)
            elif voice_type == 'adult-female':
                combined_audio, sample_rate = concatenate_audio_female(audio_files, speed, 4)
            elif voice_type == 'elderly-male':
                combined_audio, sample_rate = concatenate_audio_with_effect(audio_files, speed, 'elderly', 'male')
            elif voice_type == 'elderly-female':
                combined_audio, sample_rate = concatenate_audio_with_effect(audio_files, speed, 'elderly', 'female')
            elif voice_type == 'monkey':
                combined_audio, sample_rate = concatenate_audio_bass(audio_files, speed)
                combined_audio = apply_monkey_voice_effect(combined_audio, sample_rate)
            elif voice_type == 'parrot':
                combined_audio, sample_rate = concatenate_audio_bass(audio_files, speed)
                combined_audio = apply_parrot_voice_effect(combined_audio, sample_rate)
            elif voice_type == 'sparrow':
                combined_audio, sample_rate = concatenate_audio_bass(audio_files, speed)
                combined_audio = apply_sparrow_voice_effect(combined_audio, sample_rate)
            elif voice_type == 'dolphin':
                combined_audio, sample_rate = concatenate_audio_bass(audio_files, speed)
                combined_audio = apply_dolphin_voice_effect(combined_audio, sample_rate)
            else:
                combined_audio, sample_rate = concatenate_audio_bass(audio_files, speed)

            is_game_request = (len(text.strip().split()) == 1 and
                              text.strip() in valid_word_file_map and
                              request.referrer and '/app' in request.referrer)

            if is_game_request:
                log_activity(current_user.id, current_user.username, request.remote_addr, f"Game word played: {text}")
            else:
                log_activity(current_user.id, current_user.username, request.remote_addr, f"TTS generated: {text[:50]}...")

            if combined_audio is None or len(combined_audio) == 0:
                logger.error(f"TTS: No audio generated. Text: {text}, Voice: {voice_type}, Files attempted: {audio_files}")
                return jsonify({"error": "Failed to generate audio. No matching sounds found."}), 400

            if sample_rate is None:
                logger.error(f"TTS: Sample rate is None. Text: {text}, Voice: {voice_type}")
                return jsonify({"error": "Failed to generate audio. Sample rate not detected."}), 400

            logger.info(f"TTS: Audio generated successfully. Length: {len(combined_audio)} samples, Sample rate: {sample_rate}")
            
            audio_buffer = BytesIO()
            sf.write(audio_buffer, combined_audio, sample_rate, format='WAV')
            audio_buffer.seek(0)
            logger.info(f"TTS: WAV file written, size: {audio_buffer.getbuffer().nbytes} bytes")

            return send_file(audio_buffer, mimetype='audio/wav')

        except Exception as e:
            logger.error(f"TTS error: {str(e)}")
            return jsonify({"error": str(e)}), 500

    @app.route('/api/translate/with-tts', methods=['POST'])
    @login_required
    def translate_with_tts():
        """Special endpoint for translation followed by immediate TTS"""
        try:
            data = request.json
            text = data.get('text', '').strip()
            gender = data.get('gender', 'female')
            age_group = data.get('age_group', 'adult')
            language = data.get('language', 'dangme')
            speed = float(data.get('speed', 1.0))
            
            if not text:
                return jsonify({"error": "No text provided"}), 400

            # First translate using the unified translator
            from_lang = 'dangme' if language == 'dangme' else 'english'
            to_lang = 'english' if language == 'dangme' else 'dangme'
            
            # Use the same translation logic as /api/translate
            if neural_loaded and from_lang == 'dangme' and to_lang == 'english':
                translated_text = translate_with_neural(text, 'dangme', 'english')
                if not translated_text or translated_text == text:
                    translated_text = translator.translate(text, from_lang, to_lang)
            else:
                translated_text = translator.translate(text, from_lang, to_lang)
            
            if not translated_text or translated_text == text:
                translated_text = text  # Keep original if translation fails

            # 1. Process text to get audio sequence
            processed_text = process_text(translated_text)
            tokens = re.findall(r'\d+\.\d+|\d+|\D+', processed_text)
            audio_files = []

            for token in tokens:
                if '.' in token and token.replace('.', '').isdigit():
                    parts = token.split('.')
                    audio_files.extend(generate_wav_sequence(int(parts[0])))
                    audio_files.append("NGMLÓBI.wav")
                    for digit in parts[1]:
                        audio_files.extend(generate_wav_sequence(int(digit)))
                elif token.isdigit():
                    audio_files.extend(generate_wav_sequence(int(token)))
                else:
                    cleaned_token = re.sub(r'[.,!?;:]$', '', token)
                    if cleaned_token:
                        word_wav = f"{cleaned_token}.wav"
                        word_found = False
                        word_wav_path = os.path.join(audio_dir, word_wav)
                        if os.path.exists(word_wav_path):
                            audio_files.append(word_wav)
                            word_found = True
                        else:
                            for f in os.listdir(audio_dir):
                                if f.lower() == word_wav.lower():
                                    audio_files.append(f)
                                    word_found = True
                                    break
                        if not word_found:
                            phonemes = split_into_phonemes(cleaned_token, valid_word_file_map)
                            audio_files.extend(phonemes)
                    if token[-1] in '.,!?;:':
                        audio_files.append(token[-1] + '.wav')

            audio_files = add_pauses_for_punctuation(audio_files)

            # 2. Map frontend parameters to backend voice types
            voice_type = f"{age_group}-{gender}"
            
            # 3. Generate combined audio
            if voice_type == 'adult-female':
                combined_audio, sample_rate = concatenate_audio_female(audio_files, speed, 4)
            elif voice_type == 'adult-male':
                combined_audio, sample_rate = concatenate_audio_male(audio_files, speed)
            elif voice_type == 'baby-male':
                combined_audio, sample_rate = concatenate_audio_with_effect(audio_files, speed, 'baby', 'male')
            elif voice_type == 'baby-female':
                combined_audio, sample_rate = concatenate_audio_with_effect(audio_files, speed, 'baby', 'female')
            elif voice_type == 'adolescent-male':
                combined_audio, sample_rate = concatenate_audio_with_effect(audio_files, speed, 'adolescent', 'male')
            elif voice_type == 'adolescent-female':
                combined_audio, sample_rate = concatenate_audio_with_effect(audio_files, speed, 'adolescent', 'female')
            elif voice_type == 'elderly-male':
                combined_audio, sample_rate = concatenate_audio_with_effect(audio_files, speed, 'elderly', 'male')
            elif voice_type == 'elderly-female':
                combined_audio, sample_rate = concatenate_audio_with_effect(audio_files, speed, 'elderly', 'female')
            else:
                combined_audio, sample_rate = concatenate_audio_original(audio_files, speed)

            if combined_audio is None or len(combined_audio) == 0:
                return jsonify({"error": "Failed to generate audio for translated text."}), 400

            # 4. Prepare response
            audio_buffer = BytesIO()
            sf.write(audio_buffer, combined_audio, sample_rate, format='WAV')
            audio_buffer.seek(0)

            log_activity(current_user.id, current_user.username, request.remote_addr, f"Translate+TTS: {text[:50]}...")
            return send_file(audio_buffer, mimetype='audio/wav')

        except Exception as e:
            logger.error(f"Translate with TTS error: {str(e)}")
            return jsonify({"error": str(e)}), 500

    @app.route('/activity_logs')
    @login_required
    def activity_logs():
        if not current_user.is_admin:
            return "Access denied", 403
        logs = ActivityLog.query.order_by(ActivityLog.timestamp.desc()).all()
        return render_template('activity_logs.html', logs=logs)

    @app.route('/api/user', methods=['GET'])
    @login_required
    def get_current_user():
        user = {
            'id': current_user.id,
            'username': current_user.username,
            'is_admin': current_user.is_admin
        }
        return jsonify(user)

    # ============================================================
    # GAME ROUTES - KEEP EXISTING
    # ============================================================

    @app.route('/api/game/words')
    @login_required
    def api_game_words():
        try:
            import random
            import os
            
            audio_files = [f for f in os.listdir(audio_dir) if f.endswith('.wav')]
            intonation_chars = 'áãéɛɛ́ɛ̃íĩóɔɔ́ɔ̃úũã́ɛ̃́ĩ́ɔ̃́ṹɔ̄ɛ̄ūōīēāɔ̃̄ɛ̃̄ũ̄ĩ̄ã̄'
            
            recorded_words = []
            for f in audio_files:
                stem = os.path.splitext(f)[0].strip()
                if not stem or stem.isdigit() or stem in ['PAUSE', 'NGMLÓBI', 'Welcomewert8'] or len(stem) < 2:
                    continue
                recorded_words.append(stem)
            
            long_intonated = [w for w in recorded_words if len(w) >= 4 and any(c in intonation_chars for c in w.lower())]
            other_words = [w for w in recorded_words if w not in long_intonated]
            
            total_target = min(50, len(recorded_words))
            selected = []
            
            import math
            n_long_intonated = math.ceil(total_target * 0.95)
            n_long_intonated = min(n_long_intonated, total_target)
            if len(long_intonated) >= n_long_intonated:
                selected.extend(random.sample(long_intonated, n_long_intonated))
            elif len(long_intonated) > 0:
                selected.extend(long_intonated)
            
            remaining = total_target - len(selected)
            if remaining > 0 and other_words:
                pool = [w for w in other_words if w not in selected]
                random.shuffle(pool)
                selected.extend(pool[:remaining])
            
            while len(selected) < total_target:
                remaining_pool = [w for w in recorded_words if w not in selected]
                if not remaining_pool:
                    break
                selected.append(random.choice(remaining_pool))
                
            random.shuffle(selected)
            return jsonify({'success': True, 'words': selected, 'count': len(selected)})
        except Exception as e:
            logger.error(f"Error getting game words: {str(e)}")
            return jsonify({'success': False, 'error': 'Failed to get game words'}), 500

    @app.route('/api/game/pronounce', methods=['POST'])
    @login_required
    def game_pronounce_word():
        try:
            data = request.json
            word = data.get('word', '').strip()
            if not word:
                return jsonify({"error": "No word provided"}), 400
            
            filename = f"{word}.wav"
            filepath = os.path.join(audio_dir, filename)
            
            if not os.path.exists(filepath):
                all_files = os.listdir(audio_dir)
                found = False
                for f in all_files:
                    if f.lower() == filename.lower():
                        filepath = os.path.join(audio_dir, f)
                        found = True
                        break
                
                if not found:
                    processed_text = process_text(word)
                    tokens = re.findall(r'\d+\.\d+|\d+|\D+', processed_text)
                    audio_seq = []

                    for token in tokens:
                        if token.isdigit():
                            audio_seq.extend(generate_wav_sequence(int(token)))
                        else:
                            cleaned_token = re.sub(r'[.,!?;:]$', '', token)
                            phonemes = split_into_phonemes(cleaned_token, valid_word_file_map)
                            audio_seq.extend(phonemes)
                            if token[-1] in '.,!?;:':
                                audio_seq.append(token[-1] + '.wav')

                    audio_seq = add_pauses_for_punctuation(audio_seq)
                    
                    if not audio_seq:
                        return jsonify({"error": f"No audio components for '{word}'"}), 404
                        
                    combined_audio, sample_rate = concatenate_audio_original(audio_seq, 1.0)

                    if combined_audio is None or len(combined_audio) == 0:
                         return jsonify({"error": f"Audio for '{word}' could not be generated"}), 404

                    audio_buffer = BytesIO()
                    sf.write(audio_buffer, combined_audio, sample_rate, format='WAV')
                    audio_buffer.seek(0)
                    return send_file(audio_buffer, mimetype='audio/wav')
            
            return send_file(filepath, mimetype='audio/wav')
        except Exception as e:
            logger.error(f"Game pronunciation error: {str(e)}")
            return jsonify({"error": str(e)}), 500

    @app.route('/api/game/available-words')
    @login_required
    def get_available_game_words():
        return api_game_words()

    @app.route('/api/game/synonyms/question')
    @login_required
    def get_synonym_question():
        import random
        syns, all_words = get_synonyms_data()
        if not syns:
            return jsonify({'success': False, 'error': 'No synonym data available'}), 404
            
        word = random.choice(list(syns.keys()))
        correct_synonym = random.choice(syns[word])
        
        distractors = []
        attempts = 0
        while len(distractors) < 3 and attempts < 100:
            attempts += 1
            d = random.choice(all_words)
            if d != word and d != correct_synonym and d not in syns.get(word, []) and d not in distractors:
                distractors.append(d)
        
        while len(distractors) < 3:
            d = random.choice(list(syns.keys()))
            if d != word and d != correct_synonym and d not in syns.get(word, []) and d not in distractors:
                distractors.append(d)
            
        options = distractors + [correct_synonym]
        random.shuffle(options)
        
        return jsonify({
            'success': True,
            'word': word,
            'correct_answer': correct_synonym,
            'options': options
        })

    # ============= MENTION MODE GAME =============

    @app.route('/api/game/mention/question')
    @login_required
    def get_mention_question():
        import random
        import os
        intonation_chars = 'áãéɛɛ́ɛ̃íĩóɔɔ́ɔ̃úũã́ɛ̃́ĩ́ɔ̃́ṹɔ̄ɛ̄ūōīēāɔ̃̄ɛ̃̄ũ̄ĩ̄ã̄'
        
        audio_files = [f for f in os.listdir(audio_dir) if f.endswith('.wav')]
        stems = [os.path.splitext(f)[0] for f in audio_files if not os.path.splitext(f)[0].isdigit() and len(os.path.splitext(f)[0]) > 1]
        
        long_intonated = [w for w in stems if len(w) >= 4 and any(c in intonation_chars for c in w.lower())]
        
        if not stems:
            return jsonify({'success': False, 'error': 'No recordings available'}), 404
        
        word = random.choice(long_intonated if long_intonated else stems)
        return jsonify({
            'success': True,
            'word': word
        })

    @app.route('/api/game/mention/compare', methods=['POST'])
    @login_required
    def compare_mention():
        try:
            import base64
            import librosa
            import numpy as np
            from scipy.spatial.distance import cosine
            
            data = request.json
            user_audio_b64 = data.get('audio')
            target_word = data.get('word')
            
            if not user_audio_b64 or not target_word:
                return jsonify({'success': False, 'error': 'Missing audio or word'}), 400
                
            header, encoded = user_audio_b64.split(",", 1) if ',' in user_audio_b64 else (None, user_audio_b64)
            audio_bytes = base64.b64decode(encoded)
            user_buffer = BytesIO(audio_bytes)
            
            user_y, user_sr = librosa.load(user_buffer, sr=None)
            
            if np.max(np.abs(user_y)) < 0.01:
                return jsonify({
                    'success': True, 'is_correct': False, 'accuracy_score': 0,
                    'pitch_feedback': 'No speech detected. Please speak louder and closer to the microphone.',
                    'user_pitch': 0, 'ref_pitch': 0
                })
            
            ref_path = os.path.join(audio_dir, f"{target_word}.wav")
            if not os.path.exists(ref_path):
                for f in os.listdir(audio_dir):
                    if f.lower() == f"{target_word.lower()}.wav":
                        ref_path = os.path.join(audio_dir, f)
                        break
            
            if not os.path.exists(ref_path):
                return jsonify({'success': False, 'error': 'Reference audio not found'}), 404
                
            ref_y, ref_sr = librosa.load(ref_path, sr=user_sr)
            
            def extract_pitch_contour(y, sr):
                pitches, magnitudes = librosa.piptrack(y=y, sr=sr)
                contour = []
                for t in range(pitches.shape[1]):
                    idx = magnitudes[:, t].argmax()
                    p = pitches[idx, t]
                    if p > 0:
                        contour.append(p)
                return np.array(contour) if contour else np.array([])
            
            user_pc = extract_pitch_contour(user_y, user_sr)
            ref_pc = extract_pitch_contour(ref_y, ref_sr)
            
            user_pitch = float(np.mean(user_pc)) if len(user_pc) > 0 else 0
            ref_pitch = float(np.mean(ref_pc)) if len(ref_pc) > 0 else 0
            
            pitch_feedback = "No pitch detected"
            user_has_pitch = user_pitch > 0 and len(user_pc) > len(user_pc) * 0.1
            ref_has_pitch = ref_pitch > 0
            
            if user_has_pitch and ref_has_pitch:
                diff_ratio = (user_pitch - ref_pitch) / ref_pitch
                if abs(diff_ratio) < 0.15:
                    pitch_feedback = f"Pitch correct! ({user_pitch:.0f} Hz, target {ref_pitch:.0f} Hz)"
                elif diff_ratio >= 0.15 and diff_ratio < 0.3:
                    pitch_feedback = f"⬆ Slightly high ({user_pitch:.0f} Hz vs {ref_pitch:.0f} Hz). Lower your voice a little."
                elif diff_ratio >= 0.3:
                    pitch_feedback = f"⬆⬆ OVER-TONE! Too high ({user_pitch:.0f} Hz vs {ref_pitch:.0f} Hz). Speak in a lower register."
                elif diff_ratio <= -0.15 and diff_ratio > -0.3:
                    pitch_feedback = f"⬇ Slightly low ({user_pitch:.0f} Hz vs {ref_pitch:.0f} Hz). Raise your voice a little."
                else:
                    pitch_feedback = f"⬇⬇ UNDER-TONE! Too low ({user_pitch:.0f} Hz vs {ref_pitch:.0f} Hz). Speak in a higher register."
            elif not user_has_pitch and ref_has_pitch:
                pitch_feedback = "Could not detect pitch. Try speaking more clearly into the microphone."
            elif ref_has_pitch:
                pitch_feedback = "Pitch detected but unclear. Speak with more force."

            user_mfcc = librosa.feature.mfcc(y=user_y, sr=user_sr, n_mfcc=13)
            ref_mfcc = librosa.feature.mfcc(y=ref_y, sr=ref_sr, n_mfcc=13)
            
            def normalize_mfcc(mfcc):
                mu = np.mean(mfcc, axis=1, keepdims=True)
                sigma = np.std(mfcc, axis=1, keepdims=True) + 1e-10
                return (mfcc - mu) / sigma
            
            user_mfcc_norm = normalize_mfcc(user_mfcc)
            ref_mfcc_norm = normalize_mfcc(ref_mfcc)
            
            user_mfcc_mean = np.mean(user_mfcc_norm, axis=1)
            ref_mfcc_mean = np.mean(ref_mfcc_norm, axis=1)
            
            similarity = max(0, 1 - cosine(user_mfcc_mean, ref_mfcc_mean))
            accuracy_score = int(similarity * 100)
            is_correct = accuracy_score > 65
            
            return jsonify({
                'success': True,
                'is_correct': is_correct,
                'accuracy_score': accuracy_score,
                'pitch_feedback': pitch_feedback,
                'user_pitch': float(user_pitch),
                'ref_pitch': float(ref_pitch),
                'user_has_pitch': bool(user_has_pitch),
                'ref_has_pitch': bool(ref_has_pitch)
            })
            
        except Exception as e:
            logger.error(f"Error in mention comparison: {str(e)}")
            import traceback
            logger.error(traceback.format_exc())
            return jsonify({'success': False, 'error': str(e)}), 500

    # ============= CROSSWORD PUZZLE ROUTES =============

    @app.route('/api/crossword/generate', methods=['POST'])
    @login_required
    def crossword_generate():
        try:
            from game_crossword import get_crossword_generator, get_puzzle_store

            data = request.json or {}
            difficulty = data.get('difficulty', 'easy')
            if difficulty not in ('easy', 'medium', 'hard'):
                difficulty = 'easy'

            source = translator.rules.translations.get('dangme_to_english', {})
            if not source:
                return jsonify({'success': False, 'error': 'No vocabulary data available'}), 404

            generator = get_crossword_generator(source)
            puzzle = generator.generate(difficulty=difficulty)
            if not puzzle:
                return jsonify({'success': False, 'error': 'Could not generate puzzle. Try again.'}), 500

            store = get_puzzle_store()
            puzzle_id = store.save(puzzle)

            log_activity(
                current_user.id, current_user.username, request.remote_addr,
                f"Crossword generated: {difficulty}, {puzzle['word_count']} words"
            )

            return jsonify({
                'success': True,
                'puzzle_id': puzzle_id,
                'size': puzzle['size'],
                'grid': puzzle['grid'],
                'clues': puzzle['clues'],
                'word_count': puzzle['word_count'],
                'difficulty': puzzle['difficulty'],
            })
        except Exception as e:
            logger.error(f"Crossword generate error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/crossword/check', methods=['POST'])
    @login_required
    def crossword_check():
        try:
            from game_crossword import get_puzzle_store

            data = request.json or {}
            puzzle_id = data.get('puzzle_id')
            answers = data.get('answers', [])

            if not puzzle_id:
                return jsonify({'success': False, 'error': 'Missing puzzle_id'}), 400

            store = get_puzzle_store()
            result = store.check_answers(puzzle_id, answers)
            if not result.get('success'):
                return jsonify(result), 404

            log_activity(
                current_user.id, current_user.username, request.remote_addr,
                f"Crossword check: {result['correct_letters']}/{result['total_letters']} letters, score {result['score']}"
            )

            return jsonify(result)
        except Exception as e:
            logger.error(f"Crossword check error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/crossword/hint', methods=['POST'])
    @login_required
    def crossword_hint():
        try:
            from game_crossword import get_puzzle_store

            data = request.json or {}
            puzzle_id = data.get('puzzle_id')
            row = data.get('row')
            col = data.get('col')
            hint_type = data.get('type', 'letter')

            if not puzzle_id or row is None or col is None:
                return jsonify({'success': False, 'error': 'Missing puzzle_id, row, or col'}), 400

            store = get_puzzle_store()
            result = store.get_hint(puzzle_id, int(row), int(col), hint_type)
            if not result.get('success'):
                return jsonify(result), 404

            log_activity(
                current_user.id, current_user.username, request.remote_addr,
                f"Crossword hint: {hint_type} at ({row},{col})"
            )

            return jsonify(result)
        except Exception as e:
            logger.error(f"Crossword hint error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    # ============= PICTURE GAME ROUTES =============

    @app.route('/api/picture-game/question')
    @login_required
    def picture_game_question():
        try:
            from game_picture import get_picture_game
            game = get_picture_game()
            result = game.get_game_state()
            
            if 'error' in result:
                return jsonify({'success': False, 'error': result['error']}), 404
            
            log_activity(current_user.id, current_user.username, request.remote_addr, 
                        f"Picture game: {result['question']['english']} -> {result['question']['dangme']}")
            
            return jsonify({
                'success': True,
                'question': result['question'],
                'total_nouns': result['total_nouns']
            })
        except Exception as e:
            logger.error(f"Picture game error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/picture-game/check', methods=['POST'])
    @login_required
    def picture_game_check():
        try:
            data = request.json
            selected_answer = data.get('answer', '').strip()
            correct_answer = data.get('correct_answer', '').strip()
            
            is_correct = selected_answer.lower() == correct_answer.lower()
            
            log_activity(current_user.id, current_user.username, request.remote_addr,
                        f"Picture game answer: {selected_answer} -> {'Correct' if is_correct else 'Incorrect'}")
            
            return jsonify({
                'success': True,
                'is_correct': is_correct,
                'correct_answer': correct_answer
            })
        except Exception as e:
            logger.error(f"Picture game check error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/picture-game/stats')
    @login_required
    def picture_game_stats():
        try:
            from game_picture import get_picture_game
            game = get_picture_game()
            
            return jsonify({
                'success': True,
                'total_concrete_nouns': len(game.all_concrete_nouns),
                'cached_images': len(game.metadata['images']),
                'cache_dir': str(game.image_cache_dir)
            })
        except Exception as e:
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/picture-game')
    @login_required
    def picture_game_page():
        return render_template('picture_game.html',
                              username=current_user.username,
                              full_names=current_user.full_names or current_user.username)

    # ============= TIME & SEASONS GAME ROUTES =============

    @app.route('/time-seasons')
    @login_required
    def time_seasons_page():
        return render_template('time_seasons.html',
                              username=current_user.username,
                              full_names=current_user.full_names or current_user.username)

    @app.route('/api/time-game/question', methods=['GET'])
    @login_required
    def time_game_question():
        try:
            from game_time_seasons import get_time_seasons_game
            
            category = request.args.get('category', 'mixed')
            difficulty = request.args.get('difficulty', 'medium')
            direction = request.args.get('direction', 'english_to_dangme')
            
            game = get_time_seasons_game()
            
            if direction == 'dangme_to_english':
                question = game.get_reverse_question(category, difficulty)
            else:
                question = game.get_question(category, difficulty)
            
            if not question.get('success'):
                return jsonify({'success': False, 'error': 'Failed to generate question'}), 500
            
            log_activity(
                current_user.id, current_user.username, request.remote_addr,
                f"Time game question: {question['category']} - {question['question'][:30]}"
            )
            
            return jsonify(question)
            
        except Exception as e:
            logger.error(f"Time game question error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500
    
    @app.route('/api/time-game/check', methods=['POST'])
    @login_required
    def time_game_check():
        try:
            data = request.json
            selected_answer = data.get('answer', '').strip()
            correct_answer = data.get('correct_answer', '').strip()
            
            is_correct = selected_answer.lower() == correct_answer.lower()
            
            from models import TimeGameProgress
            
            progress = TimeGameProgress.query.filter_by(
                user_id=current_user.id
            ).first()
            
            if not progress:
                progress = TimeGameProgress(user_id=current_user.id)
                db.session.add(progress)
            
            progress.total_questions = (progress.total_questions or 0) + 1
            
            if is_correct:
                progress.correct_answers = (progress.correct_answers or 0) + 1
                progress.streak = (progress.streak or 0) + 1
                progress.score = (progress.score or 0) + 10 + (progress.streak // 5) * 5
                progress.high_score = max(progress.high_score or 0, progress.score or 0)
            else:
                progress.streak = 0
            
            progress.played_at = datetime.now()
            db.session.commit()
            
            log_activity(
                current_user.id, current_user.username, request.remote_addr,
                f"Time game check: {selected_answer} -> {'Correct' if is_correct else 'Incorrect'}"
            )
            
            return jsonify({
                'success': True,
                'is_correct': is_correct,
                'correct_answer': correct_answer,
                'score': progress.score,
                'streak': progress.streak,
                'total_questions': progress.total_questions,
                'correct_answers': progress.correct_answers
            })
            
        except Exception as e:
            logger.error(f"Time game check error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500
    
    @app.route('/api/time-game/stats')
    @login_required
    def time_game_stats():
        try:
            from game_time_seasons import get_time_seasons_game
            from models import TimeGameProgress
            
            game = get_time_seasons_game()
            vocab_stats = game.get_stats()
            
            progress = TimeGameProgress.query.filter_by(
                user_id=current_user.id
            ).first()
            
            return jsonify({
                'success': True,
                'vocabulary': vocab_stats,
                'progress': {
                    'score': progress.score if progress else 0,
                    'high_score': progress.high_score if progress else 0,
                    'streak': progress.streak if progress else 0,
                    'total_questions': progress.total_questions if progress else 0,
                    'correct_answers': progress.correct_answers if progress else 0,
                    'accuracy': round((progress.correct_answers / progress.total_questions * 100) if progress and progress.total_questions > 0 else 0, 1)
                }
            })
            
        except Exception as e:
            logger.error(f"Time game stats error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    # ============= VOCABULARY GAME ROUTES =============

    @app.route('/api/vocab-game/question', methods=['GET'])
    @login_required
    def vocab_game_question():
        try:
            from game_vocab import get_vocab_game
            difficulty = request.args.get('difficulty', 'medium')
            source = translator.rules.translations.get('dangme_to_english', {})
            game = get_vocab_game(source)
            question = game.get_question(difficulty)
            return jsonify(question)
        except Exception as e:
            logger.error(f"Vocab game question error: {e}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/vocab-game/check', methods=['POST'])
    @login_required
    def vocab_game_check():
        try:
            data = request.json or {}
            answer = data.get('answer', '').strip()
            correct_answer = data.get('correct_answer', '').strip()
            dangme = data.get('dangme', '').strip()
            difficulty = data.get('difficulty', 'medium')
            
            is_correct = answer.lower() == correct_answer.lower()
            
            # Simple scoring rules: easy=10, medium=20, hard=30
            score_map = {'easy': 10, 'medium': 20, 'hard': 30}
            points = score_map.get(difficulty, 20) if is_correct else 0
            
            log_activity(
                current_user.id, current_user.username, request.remote_addr,
                f"Vocab game check: {dangme} -> {'Correct' if is_correct else 'Incorrect'}"
            )
            
            return jsonify({
                'success': True,
                'is_correct': is_correct,
                'correct_answer': correct_answer,
                'score': points
            })
        except Exception as e:
            logger.error(f"Vocab game check error: {e}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/vocab-game/difficulty', methods=['GET', 'POST'])
    @login_required
    def vocab_game_difficulty():
        return jsonify({'success': True, 'msg': 'Difficulty set successfully'})

    # ============= NUMBERING GAME ROUTES =============

    @app.route('/api/number-game/question', methods=['GET'])
    @login_required
    def number_game_question():
        try:
            from game_number import get_number_game
            mode = request.args.get('mode', 'A')
            level = int(request.args.get('level', 1))
            format_type = request.args.get('format', 'words')
            
            game = get_number_game()
            question = game.get_question(mode, level, format_type)
            return jsonify(question)
        except Exception as e:
            logger.error(f"Number game question error: {e}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/number-game/check', methods=['POST'])
    @login_required
    def number_game_check():
        try:
            data = request.json or {}
            answer = data.get('answer', '').strip()
            correct_answer = data.get('correct_answer', '').strip()
            level = int(data.get('level', 1))
            multiplier = float(data.get('multiplier', 1.0))
            
            is_correct = answer.lower() == correct_answer.lower()
            points = int(10 * multiplier) if is_correct else 0
            
            log_activity(
                current_user.id, current_user.username, request.remote_addr,
                f"Number game check: Level {level} -> {'Correct' if is_correct else 'Incorrect'}"
            )
            
            return jsonify({
                'success': True,
                'is_correct': is_correct,
                'correct_answer': correct_answer,
                'score': points
            })
        except Exception as e:
            logger.error(f"Number game check error: {e}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/number-game/level', methods=['GET', 'POST'])
    @login_required
    def number_game_level():
        return jsonify({'success': True, 'msg': 'Level progression loaded'})

    # ============= MATHEMATICS GAME ROUTES =============

    @app.route('/api/math-game/question', methods=['GET'])
    @login_required
    def math_game_question():
        try:
            level = int(request.args.get('level', 1))
            display = request.args.get('display', 'english')
            
            game = get_math_game()
            question = game.get_question(level, display)
            
            if not question.get('success'):
                return jsonify({'success': False, 'error': 'Failed to generate question'}), 500
            
            log_activity(
                current_user.id, current_user.username, request.remote_addr,
                f"Math game question: Level {level}, {question['operation']}"
            )
            
            return jsonify(question)
            
        except Exception as e:
            logger.error(f"Math game question error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/math-game/check', methods=['POST'])
    @login_required
    def math_game_check():
        try:
            data = request.json
            selected = data.get('selected', '').strip()
            correct = data.get('correct', '').strip()
            level = data.get('level', 1)
            
            is_correct = selected.lower() == correct.lower()
            
            from models import MathGameProgress
            progress = MathGameProgress.query.filter_by(
                user_id=current_user.id
            ).first()
            
            if not progress:
                progress = MathGameProgress(user_id=current_user.id)
                db.session.add(progress)
            
            progress.total_questions = (progress.total_questions or 0) + 1
            
            if is_correct:
                progress.correct_answers = (progress.correct_answers or 0) + 1
                progress.streak = (progress.streak or 0) + 1
                multiplier = {1: 1, 2: 1.5, 3: 2, 4: 2.5, 5: 3, 6: 4, 7: 5, 8: 6}.get(level, 1)
                points = int(10 * multiplier)
                progress.score = (progress.score or 0) + points
                progress.high_score = max(progress.high_score or 0, progress.score or 0)
            else:
                progress.streak = 0
            
            progress.played_at = datetime.now()
            db.session.commit()
            
            # Check level progression
            if progress.total_questions >= 10:
                accuracy = progress.correct_answers / progress.total_questions
                current_level = progress.current_level or 1
                if accuracy >= 0.7 and current_level < 8:
                    progress.current_level = current_level + 1
                    db.session.commit()
                    level_up = True
                else:
                    level_up = False
            else:
                level_up = False
            
            return jsonify({
                'success': True,
                'is_correct': is_correct,
                'correct_answer': correct,
                'score': progress.score,
                'streak': progress.streak,
                'total_questions': progress.total_questions,
                'correct_answers': progress.correct_answers,
                'current_level': progress.current_level or 1,
                'level_up': level_up
            })
            
        except Exception as e:
            logger.error(f"Math game check error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/math-game/levels')
    @login_required
    def math_game_levels():
        try:
            game = get_math_game()
            levels = game.get_level_info()
            
            from models import MathGameProgress
            progress = MathGameProgress.query.filter_by(
                user_id=current_user.id
            ).first()
            
            return jsonify({
                'success': True,
                'levels': levels,
                'current_level': progress.current_level if progress else 1
            })
            
        except Exception as e:
            logger.error(f"Math game levels error: {str(e)}")
            return jsonify({'success': False, 'error': str(e)}), 500


# ============= LOOK & TELL (AI vision + Dangme translation) =============

@app.route('/api/look-tell', methods=['POST'])
@login_required
@limiter.limit("10/minute")
def look_tell():
    """Accept image (multipart or JSON base64) and identify with AI, returning English label."""
    try:
        import base64
        if 'image' in request.files and request.files['image'].filename:
            img_bytes = request.files['image'].read()
        else:
            data = request.get_json(silent=True) or {}
            b64_data = str(data.get('image_base64', '')).split(',')[-1] if ',' in str(data.get('image_base64','')) else str(data.get('image_base64',''))
            if not b64_data:
                return jsonify({'success': False, 'error': 'No image provided.'}), 400
            img_bytes = base64.b64decode(b64_data)

        # Try Groq vision model
        try:
            from api_gateway import GROQ_API_KEY
            if not GROQ_API_KEY:
                return jsonify({'success': False, 'error': 'Vision AI not configured'}), 503
            url = "https://api.groq.com/openai/v1/chat/completions"
            headers = {"Authorization": f"Bearer {GROQ_API_KEY}", "Content-Type": "application/json"}
            b64_str = base64.b64encode(img_bytes).decode('ascii')
            payload = {
                "model": "meta-llama/llama-4-maverick-17b-128e-instruct",
                "messages": [
                    {"role": "user", "content": [
                        {"type": "text", "text": "Identify the main object in this photo. Reply with only a brief English name (e.g. 'apple', 'book', 'car'). Be concise."},
                        {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64_str}"}}
                    ]}
                ],
                "temperature": 0.2,
                "max_tokens": 60
            }
            resp = requests.post(url, json=payload, headers=headers, timeout=30)
            if resp.status_code == 200:
                result = resp.json()
                content = result.get('choices', [{}])[0].get('message', {}).get('content', '').strip()
                label = content.split('.')[0].split('\n')[0].strip().replace('"', '').replace("'", '').strip()
                if label and len(label) > 1:
                    log_activity(getattr(current_user, 'id', None) or 0, getattr(current_user, 'username', None) or 'anonymous', request.remote_addr, f"Look&Tell: {label[:60]}")
                    return jsonify({'success': True, 'label': label, 'object': label})
        except Exception as vision_err:
            logger.warning(f"Vision model failed: {vision_err}")

        # Fallback: return a helpful message rather than fail
        return jsonify({'success': False, 'error': 'Vision service temporarily unavailable. Try a clearer photo of a common object.'}), 500
    except Exception as e:
        logger.error(f"Look&Tell error: {str(e)}")
        return jsonify({'success': False, 'error': str(e)}), 500
