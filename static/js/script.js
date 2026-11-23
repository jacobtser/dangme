// Function to copy vowels to clipboard
function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        const successMsg = document.getElementById('success-message');
        successMsg.textContent = `Copied: ${text}`;
        successMsg.classList.add('show');
        setTimeout(() => successMsg.classList.remove('show'), 2000);
    }).catch(err => {
        console.error('Failed to copy:', err);
        const successMsg = document.getElementById('success-message');
        successMsg.textContent = 'Failed to copy text';
        successMsg.classList.add('show');
        setTimeout(() => successMsg.classList.remove('show'), 2000);
    });
}

// Function to insert vowel at cursor position in a textarea
function insertVowel(textareaId, vowel) {
    const textarea = document.getElementById(textareaId);
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;
    textarea.value = text.substring(0, start) + vowel + text.substring(end);
    textarea.selectionStart = textarea.selectionEnd = start + vowel.length;
    textarea.focus();
}

// Handle TTS form submission
document.getElementById('tts-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = document.getElementById('text-input').value;
    const speed = document.getElementById('speed-input').value;
    const voiceGender = document.querySelector('input[name="voice-option"]:checked').value;
    const pitch = voiceGender === 'female' ? document.getElementById('pitch-input').value : 0;

    // Clear previous audio
    const audioPlayer = document.getElementById('audio-player');
    audioPlayer.src = '';
    
    try {
        const response = await fetch('/tts', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ 
                text, 
                speed, 
                voiceGender,
                pitch 
            }),
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Error generating speech');
        }

        const blob = await response.blob();
        if (blob.size === 0) {
            throw new Error("Empty audio response");
        }

        console.log("Audio blob received:", blob);
        
        const audioUrl = URL.createObjectURL(blob);
        console.log("Audio URL created:", audioUrl);
        
        // Reset and play audio
        audioPlayer.src = audioUrl;
        audioPlayer.load(); // Important for Chrome
        
        const playPromise = audioPlayer.play();
        
        if (playPromise !== undefined) {
            playPromise.catch(err => {
                console.error('Playback failed:', err);
                showSuccessMessage('Audio playback error. Please try again.');
            });
        }
    } catch (error) {
        console.error('Error:', error);
        showSuccessMessage(error.message || 'An error occurred. Please try again.');
    }
});

// Show success message
function showSuccessMessage(message) {
    const successMsg = document.getElementById('success-message');
    successMsg.textContent = message;
    successMsg.classList.add('show');
    setTimeout(() => successMsg.classList.remove('show'), 3000);
}

// Initialize voice gender selection
document.querySelectorAll('input[name="voice-option"]').forEach(radio => {
    radio.addEventListener('change', function() {
        const pitchControl = document.getElementById('pitch-control-container');
        pitchControl.style.display = this.id === 'female-voice' ? 'block' : 'none';
    });
});

// Update pitch value display
document.getElementById('pitch-input').addEventListener('input', function() {
    document.getElementById('pitch-value').textContent = 
        (this.value > 0 ? '+' : '') + this.value;
});

// Animate elements
document.querySelectorAll('.card, .instructions, .vowel-section').forEach((el, index) => {
    setTimeout(() => {
        el.style.animation = 'fadeIn 0.6s ease-out forwards';
        el.style.opacity = '0';
    }, index * 150);
});