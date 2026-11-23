import os
import shutil

# Vowel mapping: plain -> falling tone (grave accent)
VOWEL_MAP = {
    'a': 'à', 'e': 'è', 'i': 'ì', 'o': 'ò', 'u': 'ù',
    'ɛ': 'ɛ̀', 'ɔ': 'ɔ̀',
    'A': 'À', 'E': 'È', 'I': 'Ì', 'O': 'Ò', 'U': 'Ù',
    'Ɛ': 'Ɛ̀', 'Ɔ': 'Ɔ̀'
}

# Characters that indicate a vowel already has a diacritic
DIACRITICS = set('́̀̃̄̃̄̂')  # acute, grave, tilde, macron, etc.

def has_diacritic(vowel, next_chars):
    """Check if vowel is followed by diacritic marks."""
    for c in next_chars:
        if c in DIACRITICS:
            return True
    return False

def get_falling_name(filename):
    """Convert filename to falling tone version if it has plain vowels."""
    if not filename.endswith('.wav'):
        return None
    
    name = filename[:-4]  # Remove .wav
    new_name = list(name)
    changed = False
    
    i = 0
    while i < len(new_name):
        char = new_name[i]
        if char in VOWEL_MAP:
            # Check if this vowel has diacritics after it
            # Look ahead for diacritic characters
            has_diac = False
            j = i + 1
            while j < len(new_name) and new_name[j] in DIACRITICS:
                has_diac = True
                j += 1
            
            if not has_diac:
                # Plain vowel - convert to falling tone
                new_name[i] = VOWEL_MAP[char]
                changed = True
        i += 1
    
    if changed:
        return ''.join(new_name) + '.wav'
    return None

def main():
    audio_dir = 'static/audio_files'
    files = os.listdir(audio_dir)
    
    copies_made = 0
    skipped = 0
    
    for f in files:
        if not f.endswith('.wav'):
            continue
            
        new_name = get_falling_name(f)
        if new_name and new_name != f:
            src = os.path.join(audio_dir, f)
            dst = os.path.join(audio_dir, new_name)
            
            # Only copy if destination doesn't exist
            if not os.path.exists(dst):
                shutil.copy2(src, dst)
                copies_made += 1
                print(f'Copied: {f} -> {new_name}')
            else:
                skipped += 1
                print(f'Skipped (exists): {new_name}')
    
    print(f'\nDone! Created {copies_made} falling tone files, skipped {skipped}')

if __name__ == '__main__':
    main()
