import os
import shutil

# Vowel mapping: plain -> falling tone (grave accent)
# Using precomposed characters where possible
VOWEL_MAP = {
    'a': 'à', 'e': 'è', 'i': 'ì', 'o': 'ò', 'u': 'ù',
    'ɛ': 'ɛ̀', 'ɔ': 'ɔ̀',
    'A': 'À', 'E': 'È', 'I': 'Ì', 'O': 'Ò', 'U': 'Ù',
    'Ɛ': 'Ɛ̀', 'Ɔ': 'Ɔ̀'
}

# Characters that are diacritics (combining marks)
DIACRITICS = set([
    '\u0300',  # combining grave
    '\u0301',  # combining acute
    '\u0303',  # combining tilde
    '\u0304',  # combining macron
    '\u030C',  # combining caron
])

def get_falling_name(filename):
    """Convert filename to falling tone version if it has plain vowels."""
    if not filename.endswith('.wav'):
        return None
    
    name = filename[:-4]  # Remove .wav
    
    # Check if this file already has a falling tone
    if '\u0300' in name:  # combining grave
        return None
    for c in 'àèìòùÀÈÌÒÙ':
        if c in name:
            return None
    
    new_name = list(name)
    changed = False
    
    i = 0
    while i < len(new_name):
        char = new_name[i]
        if char in VOWEL_MAP:
            # Check if this vowel is followed by diacritics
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
    log = []
    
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
                log.append(f'{f} -> {new_name}')
            else:
                skipped += 1
    
    # Write log to file to avoid encoding issues
    with open('copy_log.txt', 'w', encoding='utf-8') as logf:
        logf.write(f'Created {copies_made} falling tone files\n')
        logf.write(f'Skipped {skipped} (already existed)\n\n')
        for line in log:
            logf.write(line + '\n')
    
    print(f'Created {copies_made} falling tone files, skipped {skipped}')
    print('Log written to copy_log.txt')

if __name__ == '__main__':
    main()
