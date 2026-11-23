// Translation Module JavaScript

class TranslationManager {
    constructor() {
        this.currentFromLang = 'dangme';
        this.currentToLang = 'english';
        this.init();
    }
    
    init() {
        // Set up event listeners
        this.setupLanguageSwitch();
        this.setupTranslationForm();
        this.setupTTSButtons();
    }
    
    setupLanguageSwitch() {
        const switchBtn = document.getElementById('switch-languages');
        if (switchBtn) {
            switchBtn.addEventListener('click', () => {
                const temp = this.currentFromLang;
                this.currentFromLang = this.currentToLang;
                this.currentToLang = temp;
                
                // Update UI
                this.updateLanguageLabels();
                this.switchTextAreas();
            });
        }
    }
    
    setupTranslationForm() {
        const form = document.getElementById('translation-form');
        if (form) {
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                this.translateText();
            });
        }
    }
    
    setupTTSButtons() {
        // Add TTS buttons to translation results
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('tts-btn')) {
                const text = e.target.dataset.text;
                const language = e.target.dataset.lang;
                this.playTTS(text, language);
            }
        });
    }
    
    async translateText() {
        const inputText = document.getElementById('input-text').value.trim();
        if (!inputText) {
            this.showAlert('Please enter text to translate', 'error');
            return;
        }
        
        // Show loading
        this.showLoading(true);
        
        try {
            const response = await fetch('/api/translate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    text: inputText,
                    from_language: this.currentFromLang,
                    to_language: this.currentToLang
                })
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.displayTranslation(data);
                
                // Show suggestions if available
                if (data.suggestions && data.suggestions.length > 0) {
                    this.showSuggestions(data.suggestions);
                }
            } else {
                this.showAlert(data.error || 'Translation failed', 'error');
            }
        } catch (error) {
            console.error('Translation error:', error);
            this.showAlert('Network error. Please try again.', 'error');
        } finally {
            this.showLoading(false);
        }
    }
    
    displayTranslation(data) {
        const resultDiv = document.getElementById('translation-result');
        if (!resultDiv) return;
        
        resultDiv.innerHTML = `
            <div class="translation-content">
                <h4>Translation Result:</h4>
                <p class="translated-text">${this.escapeHtml(data.translated_text)}</p>
                <div class="translation-actions">
                    <button class="btn btn-primary tts-btn" 
                            data-text="${this.escapeHtml(data.translated_text)}"
                            data-lang="${data.to_language}">
                        🔊 Listen to Translation
                    </button>
                    <button class="btn btn-outline" onclick="copyToClipboard('${this.escapeHtml(data.translated_text)}')">
                        📋 Copy
                    </button>
                </div>
            </div>
        `;
    }
    
    async playTTS(text, language) {
        try {
            // Use the existing TTS endpoint with appropriate voice
            const response = await fetch('/api/translate/with-tts', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    text: text,
                    gender: 'female',
                    age_group: 'adult'
                })
            });
            
            if (response.ok) {
                const audioBlob = await response.blob();
                const audioUrl = URL.createObjectURL(audioBlob);
                const audio = new Audio(audioUrl);
                audio.play();
            } else {
                throw new Error('TTS failed');
            }
        } catch (error) {
            console.error('TTS error:', error);
            this.showAlert('Could not play audio', 'error');
        }
    }
    
    showSuggestions(suggestions) {
        const suggestionsDiv = document.getElementById('suggestions');
        if (!suggestionsDiv) return;
        
        suggestionsDiv.innerHTML = `
            <div class="suggestions-container">
                <h5>Did you mean?</h5>
                <div class="suggestion-list">
                    ${suggestions.map(suggestion => `
                        <button class="suggestion-item" onclick="useSuggestion('${this.escapeHtml(suggestion)}')">
                            ${this.escapeHtml(suggestion)}
                        </button>
                    `).join('')}
                </div>
            </div>
        `;
        
        suggestionsDiv.style.display = 'block';
    }
    
    updateLanguageLabels() {
        const fromLabel = document.getElementById('from-language-label');
        const toLabel = document.getElementById('to-language-label');
        
        if (fromLabel && toLabel) {
            fromLabel.textContent = this.currentFromLang.charAt(0).toUpperCase() + this.currentFromLang.slice(1);
            toLabel.textContent = this.currentToLang.charAt(0).toUpperCase() + this.currentToLang.slice(1);
        }
    }
    
    switchTextAreas() {
        const inputText = document.getElementById('input-text');
        const resultDiv = document.getElementById('translation-result');
        
        // Swap the content
        if (inputText && resultDiv) {
            const translatedText = resultDiv.querySelector('.translated-text');
            if (translatedText) {
                const temp = inputText.value;
                inputText.value = translatedText.textContent;
                resultDiv.innerHTML = ''; // Clear result
                
                // If there was text in result, put it in input
                if (temp) {
                    // Don't auto-translate back to avoid loops
                }
            }
        }
    }
    
    showLoading(show) {
        const submitBtn = document.querySelector('#translation-form button[type="submit"]');
        if (submitBtn) {
            if (show) {
                submitBtn.innerHTML = '<span class="loading"></span> Translating...';
                submitBtn.disabled = true;
            } else {
                submitBtn.innerHTML = 'Translate';
                submitBtn.disabled = false;
            }
        }
    }
    
    showAlert(message, type) {
        // Create alert element
        const alertDiv = document.createElement('div');
        alertDiv.className = `alert alert-${type === 'error' ? 'danger' : 'success'}`;
        alertDiv.innerHTML = `
            ${type === 'error' ? '❌' : '✅'} ${message}
            <button type="button" class="close-alert" onclick="this.parentElement.remove()">&times;</button>
        `;
        
        // Insert at top of translation container
        const container = document.querySelector('.translation-container');
        if (container) {
            container.insertBefore(alertDiv, container.firstChild);
            
            // Auto-remove after 5 seconds
            setTimeout(() => {
                if (alertDiv.parentElement) {
                    alertDiv.remove();
                }
            }, 5000);
        }
    }
    
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// Global functions
function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        alert('Copied to clipboard!');
    });
}

function useSuggestion(suggestion) {
    document.getElementById('input-text').value = suggestion;
    document.getElementById('suggestions').style.display = 'none';
    // Auto-translate the suggestion
    const translationManager = window.translationManager;
    if (translationManager) {
        translationManager.translateText();
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.translationManager = new TranslationManager();
});