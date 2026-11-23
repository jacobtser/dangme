// Server-side user names for welcome message
window.__USER_NAMES__ = window.__BOOTSTRAP_USER_NAMES__;

// Auto-inject CSRF token into all fetch POST/PUT/DELETE/PATCH requests
(function() {
  const originalFetch = window.fetch;
  window.fetch = function(url, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(method)) {
      const token = document.querySelector('meta[name="csrf-token"]');
      if (token) {
        if (options.headers instanceof Headers) {
          if (!options.headers.has('X-CSRFToken')) {
            options.headers.set('X-CSRFToken', token.content);
          }
        } else {
          options.headers = options.headers || {};
          options.headers['X-CSRFToken'] = token.content;
        }
      }
    }
    return originalFetch.call(this, url, options);
  };
})();

function escapeHTML(s) {
  var d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

function insertVowel(textareaId, vowel) {
  var textarea = document.getElementById(textareaId);
  if (!textarea) return;
  var start = textarea.selectionStart;
  var end = textarea.selectionEnd;
  var text = textarea.value;
  textarea.value = text.substring(0, start) + vowel + text.substring(end);
  textarea.selectionStart = textarea.selectionEnd = start + vowel.length;
  textarea.focus();
  // Trigger input event so frameworks/validators detect the change
  textarea.dispatchEvent(new Event('input', { bubbles: true }));
}

// Safe fetch wrapper with error handling, loading states, and CSRF support
async function safeFetch(url, options = {}) {
  const loadingId = options.loadingId;
  let loadingEl = null;
  if (loadingId) {
    loadingEl = document.getElementById(loadingId);
    if (loadingEl) loadingEl.style.display = 'block';
  }
  
  // Get CSRF token from meta tag
  const csrfToken = document.querySelector('meta[name="csrf-token"]')?.content;
  
  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': csrfToken,
        ...options.headers,
      },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
      throw new Error(err.error || err.message || `Request failed: ${res.status}`);
    }
    return await res.json();
  } catch (e) {
    showToast(e.message || 'Something went wrong', 'error');
    throw e;
  } finally {
    if (loadingEl) loadingEl.style.display = 'none';
  }
}

// ============================================================
// DANGME WORD SUGGESTIONS (autocomplete)
// ============================================================
(function() {
  var cache = {};
  var activeDropdown = null;
  var activeInput = null;
  var debounceTimer = null;

  function createDropdown(input) {
    var dd = document.createElement('div');
    dd.className = 'dangme-suggest-dropdown';
    dd.style.cssText = 'position:absolute;display:none;background:#fff;border:1px solid #d1ddd6;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,0.12);max-height:240px;overflow-y:auto;z-index:3500;width:' + input.offsetWidth + 'px;';
    input.parentNode.style.position = 'relative';
    input.parentNode.appendChild(dd);
    return dd;
  }

  function fetchSuggestions(query, callback) {
    if (cache[query]) { callback(cache[query]); return; }
    fetch('/api/dangme-suggest?q=' + encodeURIComponent(query))
      .then(function(r) { return r.json(); })
      .then(function(data) {
        var results = (data && data.success) ? data.suggestions : [];
        cache[query] = results;
        callback(results);
      })
      .catch(function() { callback([]); });
  }

  function showSuggestions(input) {
    var val = input.value.trim();
    // Get the last word being typed
    var words = val.split(/\s+/);
    var lastWord = words[words.length - 1];
    if (!lastWord || lastWord.length < 1) {
      hideDropdown();
      return;
    }
    fetchSuggestions(lastWord.toLowerCase(), function(results) {
      if (!results || results.length === 0) { hideDropdown(); return; }
      if (!activeDropdown) activeDropdown = createDropdown(input);
      activeInput = input;
      var html = '';
      results.forEach(function(item) {
        html += '<div class="dangme-suggest-item" data-word="' + item.word.replace(/"/g, '&quot;') + '" style="padding:10px 14px;cursor:pointer;border-bottom:1px solid #f0f0f0;display:flex;justify-content:space-between;align-items:center;gap:8px;">' +
          '<span style="font-weight:600;color:#1a1a1a;font-size:0.95rem;">' + item.word + '</span>' +
          '<span style="color:#4a5568;font-size:0.8rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:180px;">' + item.meaning + '</span>' +
          '</div>';
      });
      activeDropdown.innerHTML = html;
      activeDropdown.style.display = 'block';

      activeDropdown.querySelectorAll('.dangme-suggest-item').forEach(function(el) {
        el.addEventListener('mousedown', function(e) {
          e.preventDefault();
          var word = el.getAttribute('data-word');
          insertSuggestion(input, word);
        });
        el.addEventListener('mouseenter', function() {
          el.style.background = '#f0f7f4';
        });
        el.addEventListener('mouseleave', function() {
          el.style.background = '';
        });
      });
    });
  }

  function insertSuggestion(input, word) {
    var val = input.value;
    var words = val.split(/\s+/);
    words[words.length - 1] = word;
    input.value = words.join(' ') + ' ';
    input.focus();
    hideDropdown();
  }

  function hideDropdown() {
    if (activeDropdown) {
      activeDropdown.style.display = 'none';
      activeDropdown.innerHTML = '';
    }
  }

  // Attach to all textareas that accept Dangme input
  function attachSuggestion(input) {
    input.addEventListener('input', function() {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(function() { showSuggestions(input); }, 150);
    });
    input.addEventListener('blur', function() {
      setTimeout(hideDropdown, 200);
    });
    input.addEventListener('focus', function() {
      if (input.value.trim()) showSuggestions(input);
    });
  }

  // Auto-attach to known Dangme inputs
  document.addEventListener('DOMContentLoaded', function() {
    var ids = ['text-input', 'translationInput', 'chatInput'];
    ids.forEach(function(id) {
      var el = document.getElementById(id);
      if (el) attachSuggestion(el);
    });
  });

  window.attachDangmeSuggestion = attachSuggestion;
})();

// ============================================================
// MOBILE INTERFACE: Bottom Nav, Vowel Drawer, Swipe, Keyboard
// ============================================================

(function() {
  var html = document.documentElement;
  if (!html.classList.contains('device-phone')) return; // Desktop/tablet: skip entirely

  // ── Bottom Navigation ──
  var bnavItems = document.querySelectorAll('.mobile-bottom-nav .bnav-item');
  bnavItems.forEach(function(item) {
    item.addEventListener('click', function(e) {
      bnavItems.forEach(function(i) { i.classList.remove('active'); });
      item.classList.add('active');
    });
  });

  // ── Vowel Sheet ──
  var VOWELS = [
    { group: 'A', chars: ['á','ā','ã','ã̄','ã́'] },
    { group: 'E', chars: ['é','ē'] },
    { group: 'Ɛ', chars: ['ɛ́','ɛ̄','ɛ̃','ɛ̃̄','ɛ̃́'] },
    { group: 'I', chars: ['í','ī','ĩ','ĩ̄','ĩ́'] },
    { group: 'O', chars: ['ó','ō'] },
    { group: 'Ɔ', chars: ['ɔ́','ɔ̄','ɔ̃','ɔ̃̄','ɔ̃́'] },
    { group: 'U', chars: ['ú','ū','ũ','ũ̄','ṹ'] },
    { group: 'Special', chars: ['Ɔ','Ɛ','₵'] }
  ];

  var vowelSheet = document.getElementById('vowelSheet');
  var vowelOverlay = document.getElementById('vowelSheetOverlay');
  var vowelClose = document.getElementById('vowelSheetClose');
  var vowelBody = document.getElementById('vowelSheetBody');
  var activeTextareaId = null;

  if (vowelBody) {
    VOWELS.forEach(function(group) {
      var div = document.createElement('div');
      div.className = 'vowel-group';
      div.innerHTML = '<div class="vowel-group-label">' + group.group + '</div>';
      var items = document.createElement('div');
      items.className = 'vowel-group-items';
      group.chars.forEach(function(ch) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = ch;
        btn.setAttribute('aria-label', 'Insert vowel ' + group.group + ': ' + ch);
        btn.addEventListener('click', function() {
          if (activeTextareaId) insertVowel(activeTextareaId, ch);
        });
        items.appendChild(btn);
      });
      div.appendChild(items);
      vowelBody.appendChild(div);
    });
  }

  function openSheet(textareaId) {
    activeTextareaId = textareaId;
    if (vowelSheet) vowelSheet.classList.add('open');
    if (vowelOverlay) vowelOverlay.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeSheet() {
    if (vowelSheet) vowelSheet.classList.remove('open');
    if (vowelOverlay) vowelOverlay.classList.remove('open');
    document.body.style.overflow = '';
    activeTextareaId = null;
  }

  if (vowelOverlay) vowelOverlay.addEventListener('click', closeSheet);
  if (vowelClose) vowelClose.addEventListener('click', closeSheet);

  window.openVowelSheet = function(textareaId) {
    openSheet(textareaId);
  };

  // ── Swipe Gestures for Sidebar ──
  var sidebar = document.getElementById('sidebar');
  var sidebarOverlay = document.getElementById('sidebarOverlay');
  var sidebarClose = document.getElementById('sidebarClose');
  var touchStartX = 0, touchStartY = 0, touchDeltaX = 0;
  var EDGE_THRESHOLD = 25;
  var SWIPE_THRESHOLD = 60;
  var isSwiping = false;

  document.addEventListener('touchstart', function(e) {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
    touchDeltaX = 0;
    isSwiping = false;

    // Only start swipe detection from left edge when sidebar is closed
    if (sidebar && !sidebar.classList.contains('open') && touchStartX < EDGE_THRESHOLD) {
      isSwiping = true;
    }
    // Or when sidebar is open (to close it)
    if (sidebar && sidebar.classList.contains('open')) {
      isSwiping = true;
    }
  }, { passive: true });

  document.addEventListener('touchmove', function(e) {
    if (!isSwiping) return;
    touchDeltaX = e.touches[0].clientX - touchStartX;
    var deltaY = Math.abs(e.touches[0].clientY - touchStartY);
    if (deltaY > 30) { isSwiping = false; return; } // vertical scroll, cancel
  }, { passive: true });

  document.addEventListener('touchend', function() {
    if (!isSwiping) return;
    isSwiping = false;
    if (sidebar && !sidebar.classList.contains('open') && touchDeltaX > SWIPE_THRESHOLD) {
      // Swipe right from edge: open sidebar
      sidebar.classList.add('open');
      if (sidebarOverlay) sidebarOverlay.classList.add('active');
    } else if (sidebar && sidebar.classList.contains('open') && touchDeltaX < -SWIPE_THRESHOLD) {
      // Swipe left: close sidebar
      sidebar.classList.remove('open');
      if (sidebarOverlay) sidebarOverlay.classList.remove('active');
    }
  }, { passive: true });

  if (sidebarOverlay) {
    sidebarOverlay.addEventListener('click', function() {
      if (sidebar) sidebar.classList.remove('open');
      sidebarOverlay.classList.remove('active');
    });
  }

  // ── Chat Keyboard Handling ──
  if (window.visualViewport) {
    var lastHeight = window.visualViewport.height;
    window.visualViewport.addEventListener('resize', function() {
      var diff = lastHeight - window.visualViewport.height;
      if (diff > 100) {
        // Keyboard likely opened
        document.body.classList.add('chat-keyboard-open');
      } else {
        // Keyboard likely closed
        document.body.classList.remove('chat-keyboard-open');
      }
      lastHeight = window.visualViewport.height;
    });
  }

})();

// ── Translation Tab Switcher (mobile) ──
function switchTranslationTab(tab) {
  var inputSection = document.getElementById('translationInputSection');
  var resultSection = document.getElementById('translationResultSection');
  var tabBar = document.getElementById('translationTabBar');
  if (!tabBar) return;

  var buttons = tabBar.querySelectorAll('button');
  buttons.forEach(function(b) { b.classList.remove('active'); });

  if (tab === 'input') {
    if (inputSection) inputSection.style.display = '';
    if (resultSection) resultSection.style.display = 'none';
    buttons[0].classList.add('active');
  } else {
    if (inputSection) inputSection.style.display = 'none';
    if (resultSection) resultSection.style.display = '';
    buttons[1].classList.add('active');
  }
}

// ── Mobile Bottom Nav handler ──
function mobileNav(section) {
  var cards = {
    home: 'mode-selection',
    games: 'mode-selection',
    chat: 'chat-interface',
    profile: null
  };

  // Reset translation tab
  switchTranslationTab('input');

  if (section === 'home' || section === 'games') {
    switchToModeSelection();
  } else if (section === 'chat') {
    // Show chat interface
    document.querySelectorAll('.card').forEach(function(c) { c.style.display = 'none'; });
    var chatCard = document.getElementById('chat-interface');
    if (chatCard) chatCard.style.display = 'block';
  } else if (section === 'profile') {
    // Open sidebar to profile page
    var sidebar = document.getElementById('sidebar');
    var sidebarOverlay = document.getElementById('sidebarOverlay');
    if (sidebar) sidebar.classList.add('open');
    if (sidebarOverlay) sidebarOverlay.classList.add('active');
    // Switch to profile page in sidebar
    var profileItem = document.querySelector('.sidebar-nav-item[data-page="profile-page"]');
    if (profileItem) profileItem.click();
  }
}

// ============================================================
// PAGE LOADER
// ============================================================
document.addEventListener('DOMContentLoaded', function() {
  // Hide loader after page loads
  window.addEventListener('load', function() {
    // hide loader as soon as the page is genuinely ready (min display 350ms)
    setTimeout(function() {
      const loader = document.getElementById('pageLoader');
      if (loader) {
        loader.classList.add('hidden');
        setTimeout(function() {
          loader.style.display = 'none';
        }, 600);
      }
    }, 350);
  });
  // hard fallback so a stuck resource never traps the user
  setTimeout(function() {
    const loader = document.getElementById('pageLoader');
    if (loader && !loader.classList.contains('hidden')) {
      loader.classList.add('hidden');
      loader.style.display = 'none';
    }
  }, 4000);

  // ── Lazy Loading for Images ──
  if ('IntersectionObserver' in window) {
    var imgObserver = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        if (entry.isIntersecting) {
          var img = entry.target;
          if (img.dataset.src) {
            img.src = img.dataset.src;
            img.removeAttribute('data-src');
          }
          imgObserver.unobserve(img);
        }
      });
    }, { rootMargin: '200px' });
    document.querySelectorAll('img[data-src]').forEach(function(img) {
      imgObserver.observe(img);
    });
  }

  // ── Focus Management: move focus to first interactive element in modals/cards ──
  document.querySelectorAll('.modal').forEach(function(modal) {
    modal.addEventListener('shown.bs.modal', function() {
      var first = modal.querySelector('button, [href], input, select, textarea');
      if (first) first.focus();
    });
  });

  // ── Focus trap for vowel sheet ──
  var vowelSheet = document.getElementById('vowelSheet');
  if (vowelSheet) {
    vowelSheet.addEventListener('keydown', function(e) {
      if (e.key === 'Escape') {
        var closeBtn = document.getElementById('vowelSheetClose');
        if (closeBtn) closeBtn.click();
      }
    });
  }
});

// ============================================================
// WELCOME SYSTEM WITH TIME-BASED GREETING
// ============================================================
// Greetings are taken verbatim from the project's parallel corpus
// (MODEL_TRAINER.json). Keep them in sync if the corpus is revised.
function getTimeBasedGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Mɔtu o ngɛ ha kɛɛ?';
  if (hour >= 12 && hour < 17) return 'Pĩ́ã́nĩ́ o ngɛ ha kɛɛ?';
  if (hour >= 17 && hour < 21) return 'Gbɔkuɛhe o ngɛ ha kɛɛ?';
  return 'Nyɛɛ ha nɛ o hwɔ kpakpa.';
}

function displayWelcomeMessage() {
  const raw = (window.__USER_NAMES__ || '').trim();
  const localName = localStorage.getItem('full_name') || '';
  let fullName;
  if (raw) {
    let names;
    try {
      const parsed = JSON.parse(raw);
      names = Array.isArray(parsed) ? parsed.map(String) : [String(parsed)];
    } catch {
      names = raw.replace(/^\[+|\]+$/g, '').split(',').map(s => s.replace(/^["']+|["']+$/g, '').trim()).filter(Boolean);
    }
    fullName = names.join(' ');
    localStorage.setItem('full_name', fullName);
  } else {
    fullName = localName || 'Anyɛ̃mĩ';
  }
  const greeting = getTimeBasedGreeting();
  const welcomeTitle = document.getElementById('welcomeTitle');
  const welcomeMessage = document.getElementById('welcomeMessage');
  const welcomeTime = document.getElementById('welcomeTime');

  if (welcomeTitle) {
    // Greetings end in "?" (Mɔtu o ngɛ ha kɛɛ?) — don't glue a comma after them.
    const tail = /[?!.]$/.test(greeting) ? '' : ',';
    welcomeTitle.textContent = `${greeting}${tail} ${fullName}!`;
  }

  if (welcomeMessage) {
    const hour = new Date().getHours();
    let message = 'Welcome to Dã́ngme Kãnélɔ - Your interactive Dangme language learning platform';
    if (hour >= 5 && hour < 12) {
      message = 'O bɔ mɔ́dé kã̄ o je ligbī ɔ sĩ̄sĩ̄ kɛ Dã́ngme kasémĩ̄';
    } else if (hour >= 12 && hour < 17) {
      message = 'Pí mo nɛ̃́ o pee, ímĩ̄ hṹ í sũɔ̃̄ Dã́ngme be kĩ́kɛ̃ nɛ ɔ ';
    } else if (hour >= 17 && hour < 21) {
      message = 'Gbɔkuɛ nĩ́kasémĩ be su!';
    } else {
      message = 'Gbɔkuɛ nĩ́kasémĩ ngɔɔ';
    }
    welcomeMessage.textContent = message;
  }

  if (welcomeTime) {
    const now = new Date();
    const timeStr = now.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: true 
    });
    welcomeTime.innerHTML = `<i class="fas fa-clock"></i> ${timeStr}`;
  }
}

// Set user name from registration
function setUserName(names) {
  if (names && names.length > 0) {
    const fullName = names.join(', ');
    localStorage.setItem('full_name', fullName);
    // Store all names for reference
    localStorage.setItem('all_names', JSON.stringify(names));
    displayWelcomeMessage();
  }
}

// Profile: load names from server
async function loadProfile() {
  const usernameEl = document.getElementById('profile-username');
  const container = document.getElementById('profile-names-container');
  if (!usernameEl || !container) return;
  try {
    const r = await fetch('/api/user');
    const d = await r.json();
    usernameEl.value = d.username || '';
    const names = d.full_names || [d.username];
    container.innerHTML = '';
    names.forEach((n, i) => {
      const row = document.createElement('div');
      row.className = 'name-input-row';
      row.style.cssText = 'display:flex;gap:6px;margin-bottom:6px;';
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'form-control profile-name-input';
      input.value = n;
      input.placeholder = 'Enter your full name';
      row.appendChild(input);
      if (names.length > 1) {
        const btn = document.createElement('button');
        btn.className = 'btn btn-sm btn-outline-danger';
        btn.onclick = function() { this.parentElement.remove(); };
        btn.innerHTML = '<i class="fas fa-times"></i>';
        row.appendChild(btn);
      }
      container.appendChild(row);
    });
  } catch (e) {
    console.error('Failed to load profile:', e);
  }
}

function addProfileNameRow() {
  const container = document.getElementById('profile-names-container');
  if (!container) return;
  const row = document.createElement('div');
  row.className = 'name-input-row';
  row.style.cssText = 'display:flex;gap:6px;margin-bottom:6px;';
  row.innerHTML = '<input type="text" class="form-control profile-name-input" placeholder="Enter another name">'
    + '<button class="btn btn-sm btn-outline-danger" onclick="this.parentElement.remove()"><i class="fas fa-times"></i></button>';
  container.appendChild(row);
  row.querySelector('input').focus();
}

async function saveProfileNames() {
  const inputs = document.querySelectorAll('.profile-name-input');
  const names = [];
  inputs.forEach(inp => {
    const v = inp.value.trim();
    if (v) names.push(v);
  });
  if (names.length === 0) {
    document.getElementById('profile-feedback').textContent = 'Please enter at least one name.';
    return;
  }
  try {
    const r = await fetch('/api/user/names', {
      method: 'PUT',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({names})
    });
    const d = await r.json();
    if (d.success) {
      document.getElementById('profile-feedback').innerHTML = '<span style="color:#2ecc71;"><i class="fas fa-check"></i> Names saved!</span>';
      localStorage.setItem('full_name', names.join(' '));
      displayWelcomeMessage();
    } else {
      document.getElementById('profile-feedback').textContent = 'Error: ' + (d.error || 'save failed');
    }
  } catch (e) {
    document.getElementById('profile-feedback').textContent = 'Network error: ' + e.message;
  }
}

// ============================================================
// THEME SYSTEM
// ============================================================
const themes = [
  {name: "Matte Black", primary: "#1a1a1a", primaryLight: "#2d2d2d", secondary: "#333333", accent: "#e74c3c"},
  {name: "Charcoal", primary: "#1e1e1e", primaryLight: "#2e2e2e", secondary: "#4a4a4a", accent: "#ff7e5f"},
  {name: "Slate", primary: "#1c2331", primaryLight: "#2c3341", secondary: "#5a7a9a", accent: "#e74c3c"},
  {name: "Midnight Blue", primary: "#0d1b2a", primaryLight: "#1b2838", secondary: "#2c4a6e", accent: "#ff7e5f"},
  {name: "Gunmetal", primary: "#1a1c20", primaryLight: "#2a2c30", secondary: "#6c6f76", accent: "#e74c3c"},
  {name: "Obsidian", primary: "#0a0a0a", primaryLight: "#1a1a1a", secondary: "#2a2a2a", accent: "#ff7e5f"},
  {name: "Dark Steel", primary: "#1e2229", primaryLight: "#2e3239", secondary: "#7b8794", accent: "#e74c3c"},
  {name: "Cobalt", primary: "#0f172a", primaryLight: "#1e293b", secondary: "#3b82f6", accent: "#f59e0b"},
  {name: "Graphite", primary: "#111827", primaryLight: "#1f2937", secondary: "#6b7280", accent: "#ef4444"},
  {name: "Shadow", primary: "#0c0c0c", primaryLight: "#1c1c1c", secondary: "#3c3c3c", accent: "#ff7e5f"}
];

function initThemeSystem() {
  const themeModal = document.getElementById('themeModal');
  const themeGrid = document.getElementById('themeGrid');
  const themeSelectorBtn = document.getElementById('themeSelectorBtn');
  const themeModalClose = document.getElementById('themeModalClose');
  const savedTheme = localStorage.getItem('selectedTheme');
  if (savedTheme) applyTheme(JSON.parse(savedTheme));
  themes.forEach((theme, index) => {
    const themeCard = document.createElement('div');
    themeCard.className = 'theme-card';
    const primaryColor = theme.primary;
    const secondaryColor = theme.secondary;
    themeCard.style.background = `linear-gradient(135deg, ${primaryColor}, ${secondaryColor})`;
    themeCard.innerHTML = `<div class="theme-name">${theme.name}</div>`;
    themeCard.addEventListener('click', () => {
      applyTheme(theme);
      localStorage.setItem('selectedTheme', JSON.stringify(theme));
      document.querySelectorAll('.theme-card').forEach(c => c.classList.remove('active'));
      themeCard.classList.add('active');
    });
    if (savedTheme && JSON.parse(savedTheme).name === theme.name) themeCard.classList.add('active');
    themeGrid.appendChild(themeCard);
  });
  themeSelectorBtn.addEventListener('click', () => { themeModal.style.display = 'flex'; document.body.style.overflow = 'hidden'; });
  themeModalClose.addEventListener('click', () => { themeModal.style.display = 'none'; document.body.style.overflow = document.body.classList.contains('fs-open') ? 'hidden' : 'auto'; });
  themeModal.addEventListener('click', (e) => { if (e.target === themeModal) { themeModal.style.display = 'none'; document.body.style.overflow = document.body.classList.contains('fs-open') ? 'hidden' : 'auto'; } });
}

function applyTheme(theme) {
  document.documentElement.style.setProperty('--primary', theme.primary);
  document.documentElement.style.setProperty('--primary-light', theme.primaryLight || theme.primary);
  document.documentElement.style.setProperty('--secondary', theme.secondary);
  document.documentElement.style.setProperty('--accent', theme.accent || '#e74c3c');
  document.body.style.background = `linear-gradient(135deg, ${theme.primary}, ${theme.primaryLight || theme.primary})`;
}

// ============================================================
// ROLE SYSTEM
// ============================================================


// Init accordion on DOM ready and after role switching
// initAccordion is called inside applyRole() which is invoked during init

// ============================================================
// TOAST NOTIFICATION SYSTEM
// ============================================================
function showToast(message, type = 'info', duration = 3000) {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast-notification ${type}`;
  
  const icons = {
    success: '<i class="fas fa-check-circle"></i>',
    error: '<i class="fas fa-times-circle"></i>',
    warning: '<i class="fas fa-exclamation-triangle"></i>',
    info: '<i class="fas fa-info-circle"></i>'
  };
  
  toast.innerHTML = `
    <span class="toast-icon">${icons[type] || '<i class="fas fa-info-circle"></i>'}</span>
    <span class="toast-message">${message}</span>
    <button class="toast-close" onclick="this.parentElement.remove()">&times;</button>
  `;
  
  container.appendChild(toast);
  
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(50px)';
    setTimeout(() => {
      if (toast.parentElement) toast.remove();
    }, 300);
  }, duration);
}

// ============================================================
// CROSSWORD GAME
// ============================================================
let crosswordPuzzle = null;
let crosswordSelected = null;
let crosswordSize = 0;
let crosswordUserGrid = null;

const DANGME_CHARS = ['á','ā','ã','ã̄','ã́','é','ē','ɛ́','ɛ̄','ɛ̃','ɛ̃̄','ɛ̃́','í','ī','ĩ','ĩ̄','ĩ́','ó','ō','ɔ́','ɔ̄','ɔ̃','ɔ̃̄','ɔ̃́','ú','ū','ũ','ũ̄','ṹ','₵','à','è','ì','ò','ù','ɛ̀','ɔ̀','â','ê','î','ô','û','ã̀','ɛ̃̀','ĩ̀','ɔ̃̀','ũ̀','ŋ','ɲ','Ɔ','Ɛ'];

function initCrosswordCharPicker() {
  const container = document.getElementById('crossword-char-picker');
  if (!container || container.children.length > 0) return;
  for (const ch of DANGME_CHARS) {
    const btn = document.createElement('button');
    btn.className = 'crossword-char-btn';
    btn.textContent = ch;
    btn.onclick = () => {
      if (!crosswordSelected) return;
      const { row, col } = crosswordSelected;
      const cells = document.querySelectorAll('.crossword-grid-cell');
      const idx = row * crosswordSize + col;
      if (idx < cells.length && !cells[idx].classList.contains('blocked')) {
        cells[idx].textContent = ch;
        cells[idx].classList.add('filled');
        crosswordUserGrid[row][col] = ch;
        let nr = row, nc = col + 1;
        if (nc >= crosswordSize) { nr = row + 1; nc = 0; }
        if (nr < crosswordSize && nc < crosswordSize) selectCrosswordCell(nr, nc);
      }
    };
    container.appendChild(btn);
  }
}

async function loadCrossword() {
  try {
    const response = await fetch('/api/crossword/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ difficulty: 'medium' })
    });
    const data = await response.json();
    if (data.success) {
      crosswordPuzzle = data;
      crosswordSize = data.size;
      crosswordUserGrid = data.grid.map(r => r.map(c => c === '#' ? '#' : ''));
      renderCrosswordGrid();
      renderCrosswordClues(data.words);
      document.getElementById('crossword-score').textContent = '0';
      document.getElementById('crossword-words').textContent = '0/' + data.word_count;
      document.getElementById('crossword-feedback').textContent = 'New puzzle loaded! Click a cell to start.';
      document.getElementById('crossword-feedback').className = 'game-feedback feedback-correct';
      showToast('New crossword puzzle loaded!', 'success');
    } else {
      document.getElementById('crossword-feedback').textContent = 'Failed to load puzzle.';
      document.getElementById('crossword-feedback').className = 'game-feedback feedback-incorrect';
    }
  } catch (e) {
    document.getElementById('crossword-feedback').textContent = 'Failed to load puzzle.';
    document.getElementById('crossword-feedback').className = 'game-feedback feedback-incorrect';
    showToast('Failed to load puzzle', 'error');
  }
}

function revealCrossword() {
  const words = crosswordPuzzle.words;
  for (const w of words) {
    for (let j = 0; j < w.word.length; j++) {
      let r, c;
      if (w.direction === 'across') {
        r = w.row;
        c = w.col + j;
      } else {
        r = w.row + j;
        c = w.col;
      }
      crosswordUserGrid[r][c] = w.word[j];
    }
  }
  renderCrosswordGrid();
  document.getElementById('crossword-feedback').textContent = 'Answers revealed!';
  document.getElementById('crossword-feedback').className = 'game-feedback feedback-info';
  document.getElementById('crossword-score').textContent = crosswordPuzzle.size * crosswordPuzzle.size * 10;
}

function renderCrosswordGrid() {
  const container = document.getElementById('crossword-grid');
  const size = crosswordSize;
  const cellSize = size <= 6 ? 50 : size <= 8 ? 42 : 36;
  container.style.gridTemplateColumns = `repeat(${size}, ${cellSize}px)`;
  container.innerHTML = '';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const cell = document.createElement('div');
      cell.className = 'crossword-grid-cell';
      cell.dataset.row = r;
      cell.dataset.col = c;
      if (crosswordPuzzle.grid[r][c] === '#') {
        cell.classList.add('blocked');
      } else {
        const userCh = crosswordUserGrid[r][c];
        if (userCh) {
          cell.textContent = userCh;
          cell.classList.add('filled');
        }
        // show clue numbers
        for (const w of crosswordPuzzle.words) {
          if (w.row === r && w.col === c) {
            const numSpan = document.createElement('span');
            numSpan.style.cssText = 'position:absolute;top:1px;left:3px;font-size:9px;color:#888;pointer-events:none;';
            numSpan.textContent = w.clue_num;
            cell.style.position = 'relative';
            cell.appendChild(numSpan);
            break;
          }
        }
      }
      cell.onclick = () => selectCrosswordCell(r, c);
      container.appendChild(cell);
    }
  }
}

function renderCrosswordClues(words) {
  const container = document.getElementById('crossword-clues');
  container.innerHTML = '';
  const across = words.filter(w => w.direction === 'across').sort((a, b) => a.clue_num - b.clue_num);
  const down = words.filter(w => w.direction === 'down').sort((a, b) => a.clue_num - b.clue_num);
  if (across.length) {
    const h = document.createElement('h4');
    h.style.cssText = 'margin:8px 0 4px;font-size:0.95rem;color:var(--gradient-start);';
    h.textContent = 'Across';
    container.appendChild(h);
    for (const w of across) {
      const p = document.createElement('p');
      p.style.cssText = 'margin:2px 0;padding:2px 4px;';
      p.innerHTML = `<strong>${w.clue_num}.</strong> ${w.clue} <em style="color:#888;font-size:0.8rem;">(${w.length})</em>`;
      p.dataset.word = w.word;
      container.appendChild(p);
    }
  }
  if (down.length) {
    const h = document.createElement('h4');
    h.style.cssText = 'margin:8px 0 4px;font-size:0.95rem;color:var(--gradient-start);';
    h.textContent = 'Down';
    container.appendChild(h);
    for (const w of down) {
      const p = document.createElement('p');
      p.style.cssText = 'margin:2px 0;padding:2px 4px;';
      p.innerHTML = `<strong>${w.clue_num}.</strong> ${w.clue} <em style="color:#888;font-size:0.8rem;">(${w.length})</em>`;
      p.dataset.word = w.word;
      container.appendChild(p);
    }
  }
}

function selectCrosswordCell(row, col) {
  crosswordSelected = { row, col };
  const cells = document.querySelectorAll('.crossword-grid-cell');
  cells.forEach(c => { c.classList.remove('selected'); });
  const idx = row * crosswordSize + col;
  if (idx < cells.length && !cells[idx].classList.contains('blocked')) {
    cells[idx].classList.add('selected');
  }
}

document.addEventListener('keydown', function(e) {
  if (!crosswordSelected || document.getElementById('crossword-interface').style.display === 'none') return;
  const row = crosswordSelected.row;
  const col = crosswordSelected.col;
  const ch = e.key;
  if (ch.length === 1 && ch.toLowerCase() !== ch.toUpperCase()) {
    const cells = document.querySelectorAll('.crossword-grid-cell');
    const idx = row * crosswordSize + col;
    if (idx < cells.length && !cells[idx].classList.contains('blocked')) {
      cells[idx].textContent = ch;
      cells[idx].classList.add('filled');
      crosswordUserGrid[row][col] = ch;
      // auto-advance
      let nr = row, nc = col + 1;
      if (nc >= crosswordSize) { nr = row + 1; nc = 0; }
      if (nr < crosswordSize && nc < crosswordSize) selectCrosswordCell(nr, nc);
    }
  }
  if (e.key === 'Backspace') {
    const cells = document.querySelectorAll('.crossword-grid-cell');
    const idx = row * crosswordSize + col;
    if (idx < cells.length && !cells[idx].classList.contains('blocked')) {
      cells[idx].textContent = '';
      cells[idx].classList.remove('filled');
      crosswordUserGrid[row][col] = '';
    }
    // move back
    let nr = row, nc = col - 1;
    if (nc < 0) { nr = row - 1; nc = crosswordSize - 1; }
    if (nr >= 0) selectCrosswordCell(nr, nc);
  }
  if (e.key.startsWith('Arrow')) {
    e.preventDefault();
    let nr = row, nc = col;
    if (e.key === 'ArrowRight') nc = Math.min(col + 1, crosswordSize - 1);
    if (e.key === 'ArrowLeft') nc = Math.max(col - 1, 0);
    if (e.key === 'ArrowDown') nr = Math.min(row + 1, crosswordSize - 1);
    if (e.key === 'ArrowUp') nr = Math.max(row - 1, 0);
    selectCrosswordCell(nr, nc);
  }
});

async function checkCrossword() {
  try {
    const response = await fetch('/api/crossword/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ puzzle_id: crosswordPuzzle.puzzle_id, filled_grid: crosswordUserGrid })
    });
    const data = await response.json();
    if (data.success) {
      document.getElementById('crossword-score').textContent = data.score;
      document.getElementById('crossword-feedback').textContent = data.message;
      document.getElementById('crossword-feedback').className = `game-feedback ${data.percentage === 100 ? 'feedback-correct' : 'feedback-info'}`;
      if (data.percentage === 100) {
        showToast('Perfect! All letters correct!', 'success');
      } else {
        showToast(data.message, 'info');
      }
      // build solution map from words data
      const solMap = {};
      for (const w of crosswordPuzzle.words) {
        for (let j = 0; j < w.word.length; j++) {
          if (w.direction === 'across') {
            solMap[`${w.row},${w.col + j}`] = w.word[j];
          } else {
            solMap[`${w.row + j},${w.col}`] = w.word[j];
          }
        }
      }
      // highlight cells
      const cells = document.querySelectorAll('.crossword-grid-cell');
      for (let r = 0; r < crosswordSize; r++) {
        for (let c = 0; c < crosswordSize; c++) {
          const idx = r * crosswordSize + c;
          if (idx < cells.length && !cells[idx].classList.contains('blocked')) {
            const userCh = crosswordUserGrid[r][c];
            const solCh = solMap[`${r},${c}`];
            if (userCh && solCh && userCh.toUpperCase() !== solCh.toUpperCase()) {
              cells[idx].style.borderColor = '#e74c3c';
              cells[idx].style.background = 'rgba(231,76,60,0.2)';
            } else if (userCh && solCh && userCh.toUpperCase() === solCh.toUpperCase()) {
              cells[idx].style.borderColor = '#2ecc71';
              cells[idx].style.background = 'rgba(46,204,113,0.15)';
            }
          }
        }
      }
    } else {
      document.getElementById('crossword-feedback').textContent = 'Error checking puzzle.';
    }
  } catch (e) {
    document.getElementById('crossword-feedback').textContent = 'Error checking puzzle.';
  }
}

function resetCrossword() {
  crosswordUserGrid = crosswordPuzzle.grid.map(r => r.map(c => c === '#' ? '#' : ''));
  renderCrosswordGrid();
  document.getElementById('crossword-feedback').textContent = 'Puzzle reset!';
  document.getElementById('crossword-feedback').className = 'game-feedback feedback-info';
  const cells = document.querySelectorAll('.crossword-grid-cell');
  cells.forEach(c => { c.style.borderColor = ''; c.style.background = ''; });
  showToast('Puzzle has been reset', 'info');
}

// ============================================================
// DANGME CHARACTER PICKER (TTS & Translation)
// ============================================================

function initDangmeCharPicker(containerId) {
  const container = document.getElementById(containerId);
  if (!container || container.children.length > 0) return;
  for (const ch of DANGME_CHARS) {
    const btn = document.createElement('button');
    btn.className = 'crossword-char-btn';
    btn.textContent = ch;
    btn.title = ch;
    btn.onclick = () => insertDangmeChar(ch);
    container.appendChild(btn);
  }
}

function initBoggleCharPicker() {
  const container = document.getElementById('boggle-char-picker');
  if (!container || container.children.length > 0) return;
  for (const ch of DANGME_CHARS) {
    const btn = document.createElement('button');
    btn.className = 'crossword-char-btn';
    btn.textContent = ch;
    btn.title = ch;
    btn.onclick = () => {
      const input = document.getElementById('boggle-input');
      const start = input.selectionStart;
      const end = input.selectionEnd;
      input.value = input.value.substring(0, start) + ch + input.value.substring(end);
      input.selectionStart = input.selectionEnd = start + ch.length;
      input.focus();
    };
    container.appendChild(btn);
  }
}

function insertDangmeChar(ch) {
  const textInput = document.getElementById('text-input');
  const translationInput = document.getElementById('translationInput');
  const boggleInput = document.getElementById('boggle-input');
  const active = document.activeElement;
  let target = null;
  if (active === textInput) target = textInput;
  else if (active === translationInput) target = translationInput;
  else if (active === boggleInput) target = boggleInput;
  else target = textInput;

  const start = target.selectionStart;
  const end = target.selectionEnd;
  const before = target.value.substring(0, start);
  const after = target.value.substring(end);
  target.value = before + ch + after;
  const newPos = start + ch.length;
  target.selectionStart = target.selectionEnd = newPos;
  target.focus();
}

// ============================================================
// VOCABULARY GAME
// ============================================================
let vocabGameData = { score: 0, round: 0, currentQuestion: null, totalRounds: 10, answered: false, correctAnswers: 0 };

async function startVocabGame() {
  vocabGameData.score = 0; vocabGameData.round = 0; vocabGameData.correctAnswers = 0;
  document.getElementById('next-vocab-btn').style.display = 'none';
  updateVocabStats();
  showToast('Starting new vocabulary game!', 'success');
  await nextVocabQuestion();
}

async function nextVocabQuestion() {
  if (vocabGameData.round >= vocabGameData.totalRounds) {
    document.getElementById('vocab-feedback').textContent = ` Game Over! Score: ${vocabGameData.score}`;
    document.getElementById('vocab-feedback').className = 'game-feedback feedback-correct';
    document.getElementById('next-vocab-btn').style.display = 'none';
    showToast(`E nyã tá! O nã́ ${vocabGameData.score}`, 'success');
    recordGameSession('vocab', vocabGameData.score, vocabGameData.totalRounds, vocabGameData.correctAnswers || Math.round(vocabGameData.score / 10));
    return;
  }
  vocabGameData.round++;
  vocabGameData.answered = false;
  updateVocabStats();
  document.getElementById('next-vocab-btn').style.display = 'none';
  document.getElementById('vocab-options').innerHTML = '';
  document.getElementById('vocab-feedback').textContent = 'Loading...';
  document.getElementById('vocab-feedback').className = 'game-feedback feedback-info';
  try {
    const response = await fetch('/api/vocab-game/question?difficulty=medium&direction=dangme_to_english');
    const data = await response.json();
    if (data.success) {
      vocabGameData.currentQuestion = data;
      document.getElementById('vocab-word').textContent = data.dangme || data.question.split("'")[1] || data.question;
      data.options.forEach(opt => {
        const btn = document.createElement('button');
        btn.className = 'game-option';
        btn.textContent = opt;
        btn.onclick = () => checkVocabAnswer(btn, opt);
        document.getElementById('vocab-options').appendChild(btn);
      });
      document.getElementById('vocab-feedback').textContent = 'Select the correct translation';
      document.getElementById('vocab-feedback').className = 'game-feedback';
    }
  } catch (e) {
    document.getElementById('vocab-feedback').innerHTML = '<i class="fas fa-times-circle"></i> Error loading question.';
    document.getElementById('vocab-feedback').className = 'game-feedback feedback-incorrect';
    showToast('Error loading question', 'error');
  }
}

function checkVocabAnswer(btn, selected) {
  if (vocabGameData.answered) return;
  vocabGameData.answered = true;
  const correct = vocabGameData.currentQuestion.correct_answer;
  const btns = document.querySelectorAll('#vocab-options .game-option');
  btns.forEach(b => { b.classList.add('disabled'); b.style.pointerEvents = 'none'; });
  if (selected === correct) {
    btn.classList.add('correct');
    vocabGameData.score += 10;
    vocabGameData.correctAnswers++;
    document.getElementById('vocab-feedback').innerHTML = '<i class="fas fa-check-circle"></i> Correct!';
    document.getElementById('vocab-feedback').className = 'game-feedback feedback-correct';
  } else {
    btn.classList.add('incorrect');
    btns.forEach(b => { if (b.textContent === correct) b.classList.add('correct'); });
    document.getElementById('vocab-feedback').innerHTML = `<i class="fas fa-times-circle"></i> Incorrect. Answer: ${correct}`;
    document.getElementById('vocab-feedback').className = 'game-feedback feedback-incorrect';
  }
  updateVocabStats();
  document.getElementById('next-vocab-btn').style.display = 'inline-block';
  if (vocabGameData.round >= vocabGameData.totalRounds) document.getElementById('next-vocab-btn').textContent = 'See Results';
}

function updateVocabStats() {
  document.getElementById('vocab-score').textContent = vocabGameData.score;
  document.getElementById('vocab-round').textContent = `${vocabGameData.round}/${vocabGameData.totalRounds}`;
}

// ============================================================
// NUMBERING GAME
// ============================================================
let numberGameData = { score: 0, level: 1, currentQuestion: null, consecutiveCorrect: 0, targetStreak: 3, maxLevel: 8, mode: 'visual_english_to_dangme', answered: false };
let numberPromptAudioObj = null;

function onNumberModeChange() {
  numberGameData.mode = document.getElementById('number-mode-select').value;
  nextNumberQuestion();
}

async function startNumberGame() {
  numberGameData.score = 0; numberGameData.level = 1; numberGameData.consecutiveCorrect = 0;
  numberGameData.mode = document.getElementById('number-mode-select').value;
  document.getElementById('next-number-btn').style.display = 'none';
  updateNumberStats();
  showToast('Starting number game!', 'success');
  await nextNumberQuestion();
}

// Speak Dangme text through the existing backend /tts endpoint (phoneme audio engine)
async function speakDangme(text, onEnded) {
  try {
    const response = await fetch('/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, speed: 1.0, voiceType: 'adult-female' })
    });
    if (!response.ok) throw new Error('TTS request failed');
    const blob = await response.blob();
    const audio = new Audio(URL.createObjectURL(blob));
    if (onEnded) audio.onended = onEnded;
    numberPromptAudioObj = audio;
    await audio.play();
  } catch (e) {
    console.error('Dangme TTS error:', e);
    showToast('Could not play Dangme audio', 'error');
  }
}

// Speak English text through the browser's SpeechSynthesis API
let cachedEnglishVoice = null;
if ('speechSynthesis' in window && window.speechSynthesis.getVoices) {
  // voices load asynchronously; re-resolve the sweet voice when ready
  window.speechSynthesis.addEventListener('voiceschanged', function () {
    cachedEnglishVoice = pickEnglishVoice();
  });
}
function pickEnglishVoice() {
  if (!('speechSynthesis' in window) || !window.speechSynthesis.getVoices) return null;
  const voices = window.speechSynthesis.getVoices();
  const femaleVoicePatterns = ['zira', 'samantha', 'karen', 'hazel', 'google us english', 'female', 'woman', 'girl'];
  let selectedVoice = voices.find(v => {
    const nameLower = v.name.toLowerCase();
    return femaleVoicePatterns.some(pat => nameLower.includes(pat)) && v.lang.startsWith('en');
  });
  if (!selectedVoice) {
    selectedVoice = voices.find(v => v.lang.startsWith('en') && v.name.toLowerCase().includes('female'));
  }
  if (!selectedVoice) {
    selectedVoice = voices.find(v => v.lang.startsWith('en'));
  }
  return selectedVoice || null;
}
function speakEnglish(text, onEnded) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  
  // Replace minus signs with "minus" in math contexts and negative prefixes (prevents saying "twenty minus one" for "twenty-one")
  let cleanText = text;
  if (cleanText) {
    cleanText = cleanText.toString();
    // Replace minus sign/hyphen between digits (e.g., "5-4" or "5 - 4")
    cleanText = cleanText.replace(/(?<=\d)\s*[-−]\s*(?=\d)/g, ' minus ');
    // Replace standalone minus sign/hyphen (e.g., "5 - 4")
    cleanText = cleanText.replace(/\s+[-−]\s+/g, ' minus ');
    // Replace negative sign prefix (e.g., "-5" or "- 5")
    cleanText = cleanText.replace(/(?<=^|\s)[-−]\s*(?=\d)/g, 'minus ');
  }
  
  const utterance = new SpeechSynthesisUtterance(cleanText);
  utterance.lang = 'en-US';
  utterance.rate = 0.85;
  utterance.pitch = 1.15; // sweet slightly higher pitch
  
  // Try to find a sweet female English voice (cached after voiceschanged)
  const voice = cachedEnglishVoice || pickEnglishVoice();
  if (voice) {
    utterance.voice = voice;
  }
  
  if (onEnded) utterance.onend = onEnded;
  window.speechSynthesis.speak(utterance);
}

function playNumberPromptAudio() {
  const q = numberGameData.currentQuestion;
  if (!q || !q.prompt_audio_text) return;
  if (q.prompt_audio_lang === 'dangme') {
    speakDangme(q.prompt_audio_text);
  } else if (q.prompt_audio_lang === 'english') {
    speakEnglish(q.prompt_audio_text);
  }
}

function playOptionAudio(optionText, lang) {
  if (lang === 'dangme') {
    speakDangme(optionText);
  } else if (lang === 'english') {
    speakEnglish(optionText);
  }
}

async function nextNumberQuestion() {
  numberGameData.answered = false;
  document.getElementById('next-number-btn').style.display = 'none';
  document.getElementById('number-options').innerHTML = '';
  document.getElementById('number-feedback').textContent = 'Loading...';
  document.getElementById('number-feedback').className = 'game-feedback feedback-info';
  try {
    const mode = numberGameData.mode;
    const response = await fetch(`/api/number-game/question?level=${numberGameData.level}&mode=${mode}&format=words`);
    const data = await response.json();
    if (data.success) {
      numberGameData.currentQuestion = data;
      document.getElementById('number-instructions').textContent = data.instructions || 'Select the correct answer';

      const displayEl = document.getElementById('number-display');
      const audioPromptEl = document.getElementById('number-audio-prompt');

      if (data.is_audio_mode) {
        // Audio-only prompt: hide the visual number, show play/replay controls
        displayEl.style.display = 'none';
        audioPromptEl.style.display = 'block';
        playNumberPromptAudio();
      } else {
        displayEl.style.display = 'block';
        audioPromptEl.style.display = 'none';
        displayEl.textContent = data.prompt_display;
      }

      data.options.forEach(opt => {
        const btn = document.createElement('button');
        btn.className = data.option_audio_lang ? 'game-option has-audio' : 'game-option';
        const label = document.createElement('span');
        label.textContent = opt;
        btn.appendChild(label);
        if (data.option_audio_lang) {
          const speakerBtn = document.createElement('span');
          speakerBtn.className = 'option-speaker-btn';
          speakerBtn.innerHTML = '<i class="fas fa-volume-up"></i>';
          speakerBtn.onclick = (evt) => { evt.stopPropagation(); playOptionAudio(opt, data.option_audio_lang); };
          btn.appendChild(speakerBtn);
        }
        btn.onclick = () => checkNumberAnswer(btn, opt);
        document.getElementById('number-options').appendChild(btn);
      });
      document.getElementById('number-feedback').textContent = data.instructions || 'Select the correct answer';
      document.getElementById('number-feedback').className = 'game-feedback';
    }
  } catch (e) {
    document.getElementById('number-feedback').innerHTML = '<i class="fas fa-times-circle"></i> Error loading question.';
    document.getElementById('number-feedback').className = 'game-feedback feedback-incorrect';
    showToast('Error loading question', 'error');
  }
}

async function checkNumberAnswer(btn, selected) {
  if (numberGameData.answered) return;
  numberGameData.answered = true;
  const q = numberGameData.currentQuestion;
  const correct = q.correct_answer;
  const btns = document.querySelectorAll('#number-options .game-option');
  btns.forEach(b => { b.classList.add('disabled'); b.style.pointerEvents = 'none'; });

  const isCorrect = selected === correct;
  if (isCorrect) {
    btn.classList.add('correct');
    numberGameData.consecutiveCorrect++;
    if (numberGameData.consecutiveCorrect >= numberGameData.targetStreak) {
      numberGameData.level = Math.min(numberGameData.level + 1, numberGameData.maxLevel);
      numberGameData.consecutiveCorrect = 0;
      showToast(`Level Up! Now Level ${numberGameData.level}`, 'success');
    }
    document.getElementById('number-feedback').innerHTML = '<i class="fas fa-check-circle"></i> Correct!';
    document.getElementById('number-feedback').className = 'game-feedback feedback-correct';
  } else {
    btn.classList.add('incorrect');
    btns.forEach(b => { if (b.textContent === correct) b.classList.add('correct'); });
    document.getElementById('number-feedback').innerHTML = `<i class="fas fa-times-circle"></i> Incorrect. Answer: ${correct}`;
    document.getElementById('number-feedback').className = 'game-feedback feedback-incorrect';
    numberGameData.consecutiveCorrect = 0;
  }

  // Persist to backend for scoring + progress tracking
  try {
    const resp = await fetch('/api/number-game/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        answer: selected, correct_answer: correct, level: q.level,
        multiplier: q.multiplier, mode: q.mode
      })
    });
    const result = await resp.json();
    if (result.success) numberGameData.score = result.total_score;
  } catch (e) {
    console.error('Number game check error:', e);
    if (isCorrect) numberGameData.score += 10;
  }

  updateNumberStats();
  document.getElementById('next-number-btn').style.display = 'inline-block';
}

function updateNumberStats() {
  document.getElementById('number-score').textContent = numberGameData.score;
  document.getElementById('number-level').textContent = numberGameData.level;
}

// ============================================================
// MATCHING RACE
// ============================================================
let matchingRaceData = {
  level: 1, pairs: [], selectedDangme: null, selectedNumeral: null,
  matchedCount: 0, totalPairs: 0, startTime: null, timeLimit: 30,
  timerHandle: null, secondsLeft: 0
};

function initMatchingRace() {
  document.getElementById('race-feedback').textContent = 'Press "Start Race" to begin';
  document.getElementById('race-feedback').className = 'game-feedback';
  document.getElementById('race-column-dangme').innerHTML = '';
  document.getElementById('race-column-numeral').innerHTML = '';
  document.getElementById('race-matched').textContent = '0';
  document.getElementById('race-timer').textContent = '--';
  document.getElementById('race-level').textContent = matchingRaceData.level;
}

async function startMatchingRace() {
  if (matchingRaceData.timerHandle) clearInterval(matchingRaceData.timerHandle);
  document.getElementById('race-feedback').textContent = 'Loading board...';
  document.getElementById('race-feedback').className = 'game-feedback feedback-info';

  try {
    const response = await fetch(`/api/number-game/matching-race?level=${matchingRaceData.level}&pairs=6`);
    const data = await response.json();
    if (!data.success) throw new Error('Failed to load board');

    matchingRaceData.pairs = data.pairs;
    matchingRaceData.totalPairs = data.pairs.length;
    matchingRaceData.matchedCount = 0;
    matchingRaceData.selectedDangme = null;
    matchingRaceData.selectedNumeral = null;
    matchingRaceData.timeLimit = data.time_limit_seconds;
    matchingRaceData.secondsLeft = data.time_limit_seconds;
    matchingRaceData.startTime = Date.now();
    matchingRaceData.multiplier = data.multiplier;

    renderRaceColumn('race-column-dangme', data.dangme_column);
    renderRaceColumn('race-column-numeral', data.numeral_column);

    document.getElementById('race-matched').textContent = `0 / ${matchingRaceData.totalPairs}`;
    document.getElementById('race-level').textContent = matchingRaceData.level;
    document.getElementById('race-feedback').textContent = 'Match every pair before time runs out!';
    document.getElementById('race-feedback').className = 'game-feedback';

    matchingRaceData.timerHandle = setInterval(() => {
      matchingRaceData.secondsLeft--;
      document.getElementById('race-timer').textContent = `${matchingRaceData.secondsLeft}s`;
      if (matchingRaceData.secondsLeft <= 0) {
        clearInterval(matchingRaceData.timerHandle);
        matchingRaceData.timerHandle = null;
        finishMatchingRace(false);
      }
    }, 1000);
    document.getElementById('race-timer').textContent = `${matchingRaceData.secondsLeft}s`;
  } catch (e) {
    document.getElementById('race-feedback').innerHTML = '<i class="fas fa-times-circle"></i> Error loading matching race.';
    document.getElementById('race-feedback').className = 'game-feedback feedback-incorrect';
    showToast('Error loading matching race', 'error');
  }
}

function renderRaceColumn(elementId, items) {
  const container = document.getElementById(elementId);
  container.innerHTML = '';
  items.forEach(item => {
    const tile = document.createElement('div');
    tile.className = 'race-tile';
    tile.textContent = item.label;
    tile.dataset.pairId = item.pair_id;
    tile.onclick = () => onRaceTileClick(elementId, tile);
    container.appendChild(tile);
  });
}

function onRaceTileClick(columnId, tile) {
  if (tile.classList.contains('matched')) return;
  const isDangme = columnId === 'race-column-dangme';

  document.querySelectorAll(`#${columnId} .race-tile`).forEach(t => t.classList.remove('selected'));
  tile.classList.add('selected');

  if (isDangme) {
    matchingRaceData.selectedDangme = tile;
  } else {
    matchingRaceData.selectedNumeral = tile;
  }

  const dTile = matchingRaceData.selectedDangme;
  const nTile = matchingRaceData.selectedNumeral;
  if (dTile && nTile) {
    if (dTile.dataset.pairId === nTile.dataset.pairId) {
      dTile.classList.remove('selected'); nTile.classList.remove('selected');
      dTile.classList.add('matched'); nTile.classList.add('matched');
      matchingRaceData.matchedCount++;
      document.getElementById('race-matched').textContent = `${matchingRaceData.matchedCount} / ${matchingRaceData.totalPairs}`;
      matchingRaceData.selectedDangme = null;
      matchingRaceData.selectedNumeral = null;
      if (matchingRaceData.matchedCount >= matchingRaceData.totalPairs) {
        if (matchingRaceData.timerHandle) { clearInterval(matchingRaceData.timerHandle); matchingRaceData.timerHandle = null; }
        finishMatchingRace(true);
      }
    } else {
      dTile.classList.add('wrong-match'); nTile.classList.add('wrong-match');
      setTimeout(() => {
        dTile.classList.remove('selected', 'wrong-match');
        nTile.classList.remove('selected', 'wrong-match');
      }, 500);
      matchingRaceData.selectedDangme = null;
      matchingRaceData.selectedNumeral = null;
    }
  }
}

async function finishMatchingRace(completed) {
  const timeTaken = (Date.now() - matchingRaceData.startTime) / 1000;
  const message = completed
    ? `All pairs matched in ${timeTaken.toFixed(1)}s!`
    : `⏰ Time's up! Matched ${matchingRaceData.matchedCount} / ${matchingRaceData.totalPairs}`;
  document.getElementById('race-feedback').textContent = message;
  document.getElementById('race-feedback').className = completed ? 'game-feedback feedback-correct' : 'game-feedback feedback-info';

  try {
    const resp = await fetch('/api/number-game/matching-race/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        level: matchingRaceData.level,
        matched: matchingRaceData.matchedCount,
        total_pairs: matchingRaceData.totalPairs,
        time_taken_seconds: timeTaken,
        multiplier: matchingRaceData.multiplier || 1.0
      })
    });
    const result = await resp.json();
    if (result.success) {
      showToast(`+${result.points_earned} points!`, 'success');
      if (completed && matchingRaceData.level < 8) {
        matchingRaceData.level++;
      }
    }
  } catch (e) {
    console.error('Matching race complete error:', e);
  }
}

// ============================================================
// MATH GAME
// ============================================================
let mathGameData = { score: 0, level: 1, currentQuestion: null, consecutiveCorrect: 0, targetStreak: 3, maxLevel: 10, answered: false };

async function startMathGame() {
  mathGameData.score = 0; mathGameData.level = 1; mathGameData.consecutiveCorrect = 0;
  document.getElementById('next-math-btn').style.display = 'none';
  updateMathStats();
  showToast('Starting math game!', 'success');
  await nextMathQuestion();
}

async function nextMathQuestion() {
  mathGameData.answered = false;
  document.getElementById('next-math-btn').style.display = 'none';
  document.getElementById('math-options').innerHTML = '';
  document.getElementById('math-feedback').textContent = 'Loading...';
  document.getElementById('math-feedback').className = 'game-feedback feedback-info';
  try {
    const response = await fetch(`/api/math-game/question?level=${mathGameData.level}&display=english`);
    const data = await response.json();
    if (data.success) {
      mathGameData.currentQuestion = data;
      document.getElementById('math-question').textContent = data.question;

      // Speak the math problem aloud
      speakEnglish(data.question);

      data.options.forEach(opt => {
        const btn = document.createElement('button');
        btn.className = 'game-option';
        btn.textContent = opt;
        btn.onclick = () => checkMathAnswer(btn, opt);
        document.getElementById('math-options').appendChild(btn);
      });
      document.getElementById('math-feedback').textContent = 'Select the correct answer';
      document.getElementById('math-feedback').className = 'game-feedback';
    }
  } catch (e) {
    document.getElementById('math-feedback').innerHTML = '<i class="fas fa-times-circle"></i> Error loading question.';
    document.getElementById('math-feedback').className = 'game-feedback feedback-incorrect';
    showToast('Error loading question', 'error');
  }
}

function checkMathAnswer(btn, selected) {
  if (mathGameData.answered) return;
  mathGameData.answered = true;
  const correct = mathGameData.currentQuestion.correct_answer;
  const btns = document.querySelectorAll('#math-options .game-option');
  btns.forEach(b => { b.classList.add('disabled'); b.style.pointerEvents = 'none'; });
  if (selected === correct) {
    btn.classList.add('correct');
    mathGameData.score += 10;
    mathGameData.consecutiveCorrect++;

    if (mathGameData.consecutiveCorrect >= mathGameData.targetStreak) {
      mathGameData.level = Math.min(mathGameData.level + 1, mathGameData.maxLevel);
      mathGameData.consecutiveCorrect = 0;
      showToast(`Level Up! Now Level ${mathGameData.level}`, 'success');
    }

    document.getElementById('math-feedback').innerHTML = '<i class="fas fa-check-circle"></i> Correct!';
    document.getElementById('math-feedback').className = 'game-feedback feedback-correct';
  } else {
    btn.classList.add('incorrect');
    btns.forEach(b => { if (b.textContent === correct) b.classList.add('correct'); });
    document.getElementById('math-feedback').innerHTML = `<i class="fas fa-times-circle"></i> Incorrect. Answer: ${correct}`;
    document.getElementById('math-feedback').className = 'game-feedback feedback-incorrect';
    mathGameData.consecutiveCorrect = 0;
  }
  updateMathStats();
  document.getElementById('next-math-btn').style.display = 'inline-block';
}

function updateMathStats() {
  document.getElementById('math-score').textContent = mathGameData.score;
  document.getElementById('math-level').textContent = mathGameData.level;
}

// ============================================================
// BOGGLE GAME
// ============================================================
let boggleData = { score: 0, wordsFound: 0, foundWords: [], board: [] };

async function startBoggle() {
  boggleData = { score: 0, wordsFound: 0, foundWords: [], board: [] };
  updateBoggleStats();
  document.getElementById('boggle-input').value = '';
  document.getElementById('boggle-input').disabled = false;
  document.getElementById('boggle-feedback').textContent = 'Generating board...';
  document.getElementById('boggle-feedback').className = 'game-feedback feedback-info';
  document.getElementById('boggle-found-words').innerHTML = '';
  try {
    const response = await fetch('/api/boggle/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ size: 4 })
    });
    const data = await response.json();
    if (data.success) {
      boggleData.board = data.board;
      renderBoggleGrid(data.board);
      document.getElementById('boggle-feedback').textContent = `Find words! ${data.possible_count} possible words.`;
      document.getElementById('boggle-feedback').className = 'game-feedback';
      document.getElementById('boggle-input').focus();
    } else {
      throw new Error(data.message || 'Failed to generate');
    }
  } catch (e) {
    document.getElementById('boggle-feedback').textContent = 'Error generating board. Try again.';
    document.getElementById('boggle-feedback').className = 'game-feedback feedback-incorrect';
  }
}

function renderBoggleGrid(grid) {
  const container = document.getElementById('boggle-grid');
  const size = grid.length;
  container.style.gridTemplateColumns = `repeat(${size}, 60px)`;
  container.innerHTML = '';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const cell = document.createElement('div');
      cell.className = 'boggle-grid-cell';
      cell.textContent = grid[r][c].toUpperCase();
      container.appendChild(cell);
    }
  }
}

async function submitBoggleWord() {
  const input = document.getElementById('boggle-input');
  const word = input.value.trim().toLowerCase();
  if (!word || word.length < 3) {
    document.getElementById('boggle-feedback').textContent = 'Enter a word (3+ letters)';
    document.getElementById('boggle-feedback').className = 'game-feedback feedback-info';
    return;
  }
  input.value = '';
  try {
    const response = await fetch('/api/boggle/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ word: word })
    });
    const result = await response.json();
    if (result.success && result.is_valid) {
      boggleData.score += result.score;
      boggleData.wordsFound++;
      boggleData.foundWords.push(result.word);
      document.getElementById('boggle-feedback').textContent = result.message;
      document.getElementById('boggle-feedback').className = 'game-feedback feedback-correct';
      // add to found words list
      const list = document.getElementById('boggle-found-words');
      const item = document.createElement('span');
      item.className = 'boggle-found-word';
      item.textContent = result.word;
      list.appendChild(item);
      // highlight cells? not needed for this version
    } else {
      document.getElementById('boggle-feedback').textContent = result.message || 'Not a valid word';
      document.getElementById('boggle-feedback').className = 'game-feedback feedback-incorrect';
    }
    updateBoggleStats();
    document.getElementById('boggle-input').focus();
  } catch (e) {
    document.getElementById('boggle-feedback').textContent = 'Error checking word.';
    document.getElementById('boggle-feedback').className = 'game-feedback feedback-incorrect';
  }
}

function updateBoggleStats() {
  document.getElementById('boggle-score').textContent = boggleData.score;
  document.getElementById('boggle-words').textContent = boggleData.wordsFound;
}

document.getElementById('boggle-input').addEventListener('keydown', function(e) {
  if (e.key === 'Enter') { e.preventDefault(); submitBoggleWord(); }
});

// ============================================================
// CURRENCY CONVERTER
// ============================================================
(function() {
  const CAT_COLORS = {"C":"#6b7280","D":"#059669","B":"#2563eb","G":"#d97706"};
  const CAT_NAMES = {"C":"Cowry","D":"Dangme Traditional","B":"British Colonial","G":"Ghanaian (old)"};
  let units = [];

  function init() {
    fetch('/api/currency/units')
      .then(function(r) { return r.json(); })
      .then(function(data) {
        units = data.units;
        populateSelects();
        populateTable();
      });
    document.querySelectorAll('.currency-tab').forEach(function(tab) {
      tab.addEventListener('click', function() {
        document.querySelectorAll('.currency-tab').forEach(function(t) { t.classList.remove('active'); });
        document.querySelectorAll('.currency-tab-content').forEach(function(tc) { tc.classList.remove('active'); });
        this.classList.add('active');
        var target = document.getElementById('ctab-' + this.dataset.ctab);
        if (!target) target = document.getElementById('stab-' + this.dataset.ctab);
        if (target) target.classList.add('active');
        if (this.dataset.ctab === 'table') populateTable();
      });
    });
    document.getElementById('cc-convert-btn').addEventListener('click', doConvert);
    document.getElementById('cc-amount').addEventListener('keydown', function(e) { if (e.key === 'Enter') doConvert(); });
    document.getElementById('cs-show-btn').addEventListener('click', doShowAll);
    document.getElementById('cs-amount').addEventListener('keydown', function(e) { if (e.key === 'Enter') doShowAll(); });
    document.getElementById('sc-convert-btn').addEventListener('click', doStudyConvert);
    document.getElementById('sc-amount').addEventListener('keydown', function(e) { if (e.key === 'Enter') doStudyConvert(); });
    document.getElementById('ss-show-btn').addEventListener('click', doStudyShowAll);
    document.getElementById('ss-amount').addEventListener('keydown', function(e) { if (e.key === 'Enter') doStudyShowAll(); });
  }

  function populateSelects() {
    ['cc-from', 'cc-to', 'cs-unit', 'sc-from', 'sc-to', 'ss-unit'].forEach(function(id) {
      var sel = document.getElementById(id);
      sel.innerHTML = buildOptions(id.indexOf('-to') !== -1 ? 'B' : 'D');
    });
  }

  function buildOptions(defCat) {
    var groups = {};
    units.forEach(function(u) {
      var cat = CAT_NAMES[u.cat_key] || u.cat_key;
      if (!groups[cat]) groups[cat] = [];
      var dangme = u.dangme && u.dangme !== '-' ? ' (' + u.dangme + ')' : '';
      groups[cat].push('<option value="' + u.name + '">' + u.name + dangme + '</option>');
    });
    var html = '';
    var keys = Object.keys(groups);
    for (var i = 0; i < keys.length; i++) {
      html += '<optgroup label="' + keys[i] + '">' + groups[keys[i]].join('') + '</optgroup>';
    }
    return html;
  }

  function doConvert() {
    var amount = parseFloat(document.getElementById('cc-amount').value);
    var from = document.getElementById('cc-from').value;
    var to = document.getElementById('cc-to').value;
    if (!amount || amount <= 0) { showConvertResult('Enter a positive amount', true); return; }
    if (from === to) { showConvertResult('Source and target are the same unit', true); return; }
    fetch('/api/currency/convert', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({amount: amount, from: from, to: to})
    })
    .then(function(r) { return r.json(); })
    .then(function(data) {
      if (data.error) { showConvertResult(data.error, true); return; }
      var fromInfo = getUnitInfo(from);
      var toInfo = getUnitInfo(to);
      var fromD = fromInfo && fromInfo.dangme && fromInfo.dangme !== '-' ? ' (' + fromInfo.dangme + ')' : '';
      var toD = toInfo && toInfo.dangme && toInfo.dangme !== '-' ? ' (' + toInfo.dangme + ')' : '';
      showConvertResult(
        '<div class="currency-result-label">Result</div>' +
        '<div class="currency-result-big">' + fmt(data.amount) + ' ' + data.from + fromD + ' = ' + fmt(data.result) + ' ' + data.to + toD + '</div>',
        false
      );
    })
    .catch(function() { showConvertResult('Network error', true); });
  }

  function showConvertResult(msg, isError) {
    var el = document.getElementById('cc-result');
    el.classList.remove('hidden');
    if (isError) {
      el.style.background = '#fef2f2';
      el.style.borderColor = '#fecaca';
      el.style.color = '#991b1b';
      el.innerHTML = '<div class="currency-result-label">Error</div><div>' + msg + '</div>';
    } else {
      el.style.background = '#fdf8f4';
      el.style.borderColor = '#e8ddd0';
      el.style.color = 'inherit';
      el.innerHTML = msg;
    }
  }

  function doShowAll() {
    var amount = parseFloat(document.getElementById('cs-amount').value);
    var unit = document.getElementById('cs-unit').value;
    if (!amount || amount <= 0) { showAllError('Enter a positive amount'); return; }
    fetch('/api/currency/show', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({amount: amount, unit: unit})
    })
    .then(function(r) { return r.json(); })
    .then(function(data) {
      if (data.error) { showAllError(data.error); return; }
      renderShowAll(data);
    })
    .catch(function() { showAllError('Network error'); });
  }

  function showAllError(msg) {
    var el = document.getElementById('cs-result');
    el.classList.remove('hidden');
    el.innerHTML = '<div class="currency-result" style="background:#fef2f2;border-color:#fecaca;color:#991b1b;">' + msg + '</div>';
  }

  function doStudyConvert() {
    var amount = parseFloat(document.getElementById('sc-amount').value);
    var from = document.getElementById('sc-from').value;
    var to = document.getElementById('sc-to').value;
    if (!amount || amount <= 0) { showStudyConvertResult('Enter a positive amount', true); return; }
    if (from === to) { showStudyConvertResult('Source and target are the same unit', true); return; }
    fetch('/api/currency/convert', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({amount: amount, from: from, to: to})
    })
    .then(function(r) { return r.json(); })
    .then(function(data) {
      if (data.error) { showStudyConvertResult(data.error, true); return; }
      showStudyConvertResult(
        '',
        false,
        {
          amount: data.amount,
          from: data.from,
          to: data.to,
          result: data.result,
          total_cowries: data.total_cowries
        }
      );
    })
    .catch(function() { showStudyConvertResult('Network error', true); });
  }

  function showStudyConvertResult(msg, isError, extra) {
    var el = document.getElementById('sc-result');
    el.classList.remove('hidden');
    if (isError) {
      el.style.background = '#fef2f2';
      el.style.borderColor = '#fecaca';
      el.style.color = '#991b1b';
      el.innerHTML = '<div class="currency-result-label">Error</div><div>' + msg + '</div>';
      return;
    }
    el.style.background = '#fdf8f4';
    el.style.borderColor = '#e8ddd0';
    el.style.color = 'inherit';

    function trimNum(n) {
      var r = Math.round(n * 100) / 100;
      return r.toLocaleString(undefined, {maximumFractionDigits: 2});
    }

    var amount = extra ? Number(extra.amount) : 0;
    var fromU = extra ? String(extra.from) : '';
    var toU = extra ? String(extra.to) : '';
    var result = extra ? Number(extra.result) : 0;
    var cowries = extra && extra.total_cowries != null ? Number(extra.total_cowries) : 0;

    var html = '<div class="currency-result-label">Conversion</div>' +
      '<div class="currency-result-big">' + trimNum(amount) + ' ' + fromU + ' = ' + trimNum(result) + ' ' + toU + '</div>';

    if (cowries > 0) {
      html += '<div class="currency-explain">' +
        '<div class="currency-explain-title">How this was worked out</div>' +
        '<ol class="currency-steps">' +
        '<li><strong>' + trimNum(amount) + ' ' + fromU + '</strong> &rarr; cowries: every unit has a fixed value in cowries, so ' + trimNum(amount) + ' ' + fromU + ' equals <strong>' + trimNum(cowries) + ' cowries</strong>.</li>' +
        '<li><strong>Cowries &rarr; ' + toU + '</strong>: divide by the cowrie value of one ' + toU + '. That gives <strong>' + trimNum(result) + ' ' + toU + '</strong>.</li>' +
        '</ol>' +
        '<div class="currency-explain-title">The same value in all four systems</div>' +
        '<table class="currency-compare">' +
        '<tr><th>System</th><th>Equivalent</th></tr>' +
        '<tr><td><span class="cat-dot" style="background:#6b7280"></span>Cowry</td><td>' + trimNum(cowries) + ' cowries</td></tr>' +
        '<tr><td><span class="cat-dot" style="background:#059669"></span>Dangme Traditional</td><td>' +
          trimNum(cowries / 40) + ' strings (jets) &middot; ' +
          trimNum(cowries / 24) + ' taakpoo &middot; ' +
          trimNum(cowries / 20) + ' ta &middot; ' +
          trimNum(cowries / 12) + ' meu &middot; ' +
          trimNum(cowries / 2) + ' ages</td></tr>' +
        '<tr><td><span class="cat-dot" style="background:#2563eb"></span>British Colonial</td><td>' +
          trimNum(cowries / 38400) + ' pounds &middot; ' +
          trimNum(cowries / 1920) + ' shillings &middot; ' +
          trimNum(cowries / 160) + ' pence &middot; ' +
          trimNum(cowries / 40) + ' farthings</td></tr>' +
        '<tr><td><span class="cat-dot" style="background:#d97706"></span>Ghanaian (old)</td><td>' +
          trimNum(cowries / 19200) + ' cedis &middot; ' +
          trimNum(cowries / 192) + ' pesewas</td></tr>' +
        '</table>' +
        '<div class="currency-note">Cowries were the common ground between all these systems, so every conversion goes through them first.</div>' +
        '</div>';
    }

    el.innerHTML = html;
  }

  function doStudyShowAll() {
    var amount = parseFloat(document.getElementById('ss-amount').value);
    var unit = document.getElementById('ss-unit').value;
    if (!amount || amount <= 0) { showStudyAllError('Enter a positive amount'); return; }
    fetch('/api/currency/show', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({amount: amount, unit: unit})
    })
    .then(function(r) { return r.json(); })
    .then(function(data) {
      if (data.error) { showStudyAllError(data.error); return; }
      renderStudyShowAll(data);
    })
    .catch(function() { showStudyAllError('Network error'); });
  }

  function showStudyAllError(msg) {
    var el = document.getElementById('ss-result');
    el.classList.remove('hidden');
    el.innerHTML = '<div class="currency-result" style="background:#fef2f2;border-color:#fecaca;color:#991b1b;">' + msg + '</div>';
  }

  function renderStudyShowAll(data) {
    var el = document.getElementById('ss-result');
    el.classList.remove('hidden');
    var html = '<div class="currency-result" style="overflow-x:auto;">';
    html += '<div class="currency-result-label">' + fmt(data.amount) + ' ' + data.unit +
      (data.dangme_label ? ' (' + data.dangme_label + ')' : '') + '</div>';
    html += '<div class="currency-result-big">' + fmt(data.total_cowries) + ' cowries</div>';

    html += '<div class="currency-section-title">All Units</div>';
    html += '<table class="currency-table"><tr><th>Unit</th><th class="num">Value</th><th>Dangme</th><th>Category</th><th>Note</th></tr>';
    for (var i = 0; i < data.rows.length; i++) {
      var row = data.rows[i];
      if (row.value < 0.0001) continue;
      html += '<tr><td><strong>' + row.name + '</strong></td><td class="num">' + fmt(row.value) + '</td>' +
        '<td><span class="currency-dangme-tag">' + row.dangme + '</span></td>' +
        '<td><span class="currency-cat-badge" style="background:' + (CAT_COLORS[row.cat_key] || '#6b7280') + '">' + row.category + '</span></td>' +
        '<td style="color:var(--text-muted);font-size:0.78rem;">' + row.note + '</td></tr>';
    }
    html += '</table>';

    html += '<div class="currency-section-title">Dangme String Multiples</div>';
    html += '<table class="currency-table"><tr><th>Dangme</th><th class="num">Strings</th><th class="num">Cowries</th><th class="num">Value</th><th>Equivalent</th></tr>';
    for (var j = 0; j < data.string_rows.length; j++) {
      var sm = data.string_rows[j];
      html += '<tr><td><strong>' + sm.name + '</strong></td><td class="num">' + sm.strings + '</td><td class="num">' + sm.cowries + '</td>' +
        '<td class="num">' + fmt(sm.value) + '</td><td style="color:var(--text-muted);font-size:0.78rem;">' + sm.note + '</td></tr>';
    }
    html += '</table>';

    var s = data.summary;
    html += '<div class="currency-summary"><strong>' + fmt(s.cowries) + '</strong> cowries = ' +
      '<strong>' + fmt(s.age) + '</strong> age = <strong>' + fmt(s.meu) + '</strong> meu = ' +
      '<strong>' + fmt(s.strings) + '</strong> strings = <strong>' + fmt(s.pence) + '</strong> pence = ' +
      '<strong>' + fmt(s.shillings) + '</strong> shillings = <strong>' + fmt(s.pounds) + '</strong> pounds</div>';

    html += '</div>';
    el.innerHTML = html;
  }

  function renderShowAll(data) {
    var el = document.getElementById('cs-result');
    el.classList.remove('hidden');
    var html = '<div class="currency-result" style="overflow-x:auto;">';
    html += '<div class="currency-result-label">' + fmt(data.amount) + ' ' + data.unit +
      (data.dangme_label ? ' (' + data.dangme_label + ')' : '') + '</div>';
    html += '<div class="currency-result-big">' + fmt(data.total_cowries) + ' cowries</div>';

    html += '<div class="currency-section-title">All Units</div>';
    html += '<table class="currency-table"><tr><th>Unit</th><th class="num">Value</th><th>Dangme</th><th>Category</th><th>Note</th></tr>';
    for (var i = 0; i < data.rows.length; i++) {
      var row = data.rows[i];
      if (row.value < 0.0001) continue;
      html += '<tr><td><strong>' + row.name + '</strong></td><td class="num">' + fmt(row.value) + '</td>' +
        '<td><span class="currency-dangme-tag">' + row.dangme + '</span></td>' +
        '<td><span class="currency-cat-badge" style="background:' + (CAT_COLORS[row.cat_key] || '#6b7280') + '">' + row.category + '</span></td>' +
        '<td style="color:var(--text-muted);font-size:0.78rem;">' + row.note + '</td></tr>';
    }
    html += '</table>';

    html += '<div class="currency-section-title">Dangme String Multiples</div>';
    html += '<table class="currency-table"><tr><th>Dangme</th><th class="num">Strings</th><th class="num">Cowries</th><th class="num">Value</th><th>Equivalent</th></tr>';
    for (var j = 0; j < data.string_rows.length; j++) {
      var sm = data.string_rows[j];
      html += '<tr><td><strong>' + sm.name + '</strong></td><td class="num">' + sm.strings + '</td><td class="num">' + sm.cowries + '</td>' +
        '<td class="num">' + fmt(sm.value) + '</td><td style="color:var(--text-muted);font-size:0.78rem;">' + sm.note + '</td></tr>';
    }
    html += '</table>';

    var s = data.summary;
    html += '<div class="currency-summary"><strong>' + fmt(s.cowries) + '</strong> cowries = ' +
      '<strong>' + fmt(s.age) + '</strong> age = <strong>' + fmt(s.meu) + '</strong> meu = ' +
      '<strong>' + fmt(s.strings) + '</strong> strings = <strong>' + fmt(s.pence) + '</strong> pence = ' +
      '<strong>' + fmt(s.shillings) + '</strong> shillings = <strong>' + fmt(s.pounds) + '</strong> pounds</div>';

    html += '</div>';
    el.innerHTML = html;
  }

  function populateTable() {
    fetch('/api/currency/table')
      .then(function(r) { return r.json(); })
      .then(function(data) {
        renderTable(data, 'ct-table-container');
        renderTable(data, 'st-table-container');
      });
  }

  function renderTable(data, containerId) {
    containerId = containerId || 'ct-table-container';
    var el = document.getElementById(containerId);
    if (!el) return;
    var html = '';
    html += '<div class="currency-section-title">All Units (1 string = 40 cowries)</div>';
    html += '<table class="currency-table"><tr><th>Unit</th><th class="num">Cowries</th><th>Dangme</th><th>Category</th><th>Note</th></tr>';
    for (var i = 0; i < data.units.length; i++) {
      var u = data.units[i];
      html += '<tr><td><strong>' + u.name + '</strong></td><td class="num">' + u.cowries + '</td>' +
        '<td><span class="currency-dangme-tag">' + u.dangme + '</span></td>' +
        '<td><span class="currency-cat-badge" style="background:' + (CAT_COLORS[u.cat_key] || '#6b7280') + '">' + u.category + '</span></td>' +
        '<td style="color:var(--text-muted);font-size:0.78rem;">' + u.note + '</td></tr>';
    }
    html += '</table>';

    html += '<div class="currency-section-title">Dangme String Multiples</div>';
    html += '<table class="currency-table"><tr><th>Dangme</th><th class="num">Strings</th><th class="num">Cowries</th><th>British Equivalent</th></tr>';
    for (var j = 0; j < data.string_mults.length; j++) {
      var sm = data.string_mults[j];
      html += '<tr><td><strong>' + sm.name + '</strong></td><td class="num">' + sm.strings + '</td><td class="num">' + sm.cowries + '</td>' +
        '<td style="color:var(--text-muted);font-size:0.78rem;">' + sm.note + '</td></tr>';
    }
    html += '</table>';
    el.innerHTML = html;
  }

  function getUnitInfo(name) {
    for (var i = 0; i < units.length; i++) {
      if (units[i].name === name) return units[i];
    }
    return null;
  }

  function fmt(n) {
    if (typeof n !== 'number') return n;
    if (Number.isInteger(n)) return n.toString();
    if (Math.abs(n) >= 100) return n.toFixed(2);
    if (Math.abs(n) >= 1) return n.toFixed(4);
    return n.toFixed(6);
  }

  document.addEventListener('DOMContentLoaded', init);
})();

// ============================================================
// CURRENCY CONVERSION GAME
// ============================================================
let currencyGameData = { score: 0, round: 0, currentQuestion: null, totalRounds: 10, answered: false, correctAnswers: 0 };

async function startCurrencyGame() {
  currencyGameData.score = 0; currencyGameData.round = 0; currencyGameData.correctAnswers = 0;
  document.getElementById('next-cgame-btn').style.display = 'none';
  document.getElementById('cgame-streak').textContent = '0';
  updateCurrencyGameStats();
  showToast('Starting Currency Conversion game!', 'success');
  await nextCurrencyQuestion();
}

async function nextCurrencyQuestion() {
  currencyGameData.answered = false;
  if (currencyGameData.round >= currencyGameData.totalRounds) {
    document.getElementById('cgame-feedback').textContent = `E nyã tá! O nã́ ${currencyGameData.score}`;
    document.getElementById('cgame-feedback').className = 'game-feedback feedback-correct';
    document.getElementById('next-cgame-btn').style.display = 'none';
    showToast(`E nyã tá! O nã́ ${currencyGameData.score}`, 'success');
    recordGameSession('currency', currencyGameData.score, currencyGameData.totalRounds, currencyGameData.correctAnswers || Math.round(currencyGameData.score / 10));
    return;
  }
  currencyGameData.round++;
  updateCurrencyGameStats();
  try {
    var res = await fetch('/api/currency-game/question');
    var data = await res.json();
    if (data.error) { document.getElementById('cgame-question').textContent = 'Error loading question'; return; }
    currencyGameData.currentQuestion = data;
    document.getElementById('cgame-question').innerHTML = data.question;
    document.getElementById('cgame-hint').innerHTML = data.hint || '';
    var optionsHtml = '';
    for (var i = 0; i < data.options.length; i++) {
      optionsHtml += '<button class="game-option" onclick="answerCurrencyQuestion(this, \'' + data.options[i].replace(/'/g, "\\'") + '\')">' + data.options[i] + '</button>';
    }
    document.getElementById('cgame-options').innerHTML = optionsHtml;
    document.getElementById('cgame-feedback').textContent = 'Select the correct conversion';
    document.getElementById('cgame-feedback').className = 'game-feedback';
    document.getElementById('next-cgame-btn').style.display = 'none';
  } catch(e) {
    document.getElementById('cgame-question').textContent = 'Network error';
    document.getElementById('cgame-feedback').textContent = 'Could not load question. Try again.';
  }
}

function answerCurrencyQuestion(btn, selected) {
  if (currencyGameData.answered) return;
  currencyGameData.answered = true;
  var q = currencyGameData.currentQuestion;
  var correct = selected === q.answer;
  if (correct) {
    btn.classList.add('correct');
    currencyGameData.score += 10;
    currencyGameData.correctAnswers++;
    var streakEl = document.getElementById('cgame-streak');
    streakEl.textContent = parseInt(streakEl.textContent) + 1;
    document.getElementById('cgame-feedback').textContent = 'Yo! O nã́ 10.';
    document.getElementById('cgame-feedback').className = 'game-feedback feedback-correct';
    playCorrectSound();
  } else {
    btn.classList.add('wrong');
    showCorrectAnswer(q.answer);
    document.getElementById('cgame-streak').textContent = '0';
    document.getElementById('cgame-feedback').textContent = 'Ní tswɛ. ' + q.answer + ' ji he nɛ́.';
    document.getElementById('cgame-feedback').className = 'game-feedback feedback-wrong';
  }
  updateCurrencyGameStats();
  if (currencyGameData.round < currencyGameData.totalRounds) {
    document.getElementById('next-cgame-btn').style.display = 'inline-block';
  } else {
    setTimeout(() => { nextCurrencyQuestion(); }, 1500);
  }
}

function showCorrectAnswer(answer) {
  var btns = document.querySelectorAll('#cgame-options .game-option');
  for (var i = 0; i < btns.length; i++) {
    if (btns[i].textContent.trim() === answer) {
      btns[i].classList.add('correct');
      break;
    }
  }
}

function updateCurrencyGameStats() {
  document.getElementById('cgame-score').textContent = currencyGameData.score;
  document.getElementById('cgame-round').textContent = `${currencyGameData.round}/${currencyGameData.totalRounds}`;
}

// ============================================================
// TIME & SEASONS GAME
// ============================================================
let timeGameData = { score: 0, round: 0, currentQuestion: null, totalRounds: 10, answered: false, correctAnswers: 0 };

async function startTimeGame() {
  timeGameData.score = 0; timeGameData.round = 0; timeGameData.correctAnswers = 0;
  document.getElementById('next-time-btn').style.display = 'none';
  updateTimeStats();
  showToast('Starting Time & Seasons game!', 'success');
  await nextTimeQuestion();
}

async function nextTimeQuestion() {
  timeGameData.answered = false;
  if (timeGameData.round >= timeGameData.totalRounds) {
    document.getElementById('time-feedback').textContent = `E nyã tá! O nã́ ${timeGameData.score}`;
    document.getElementById('time-feedback').className = 'game-feedback feedback-correct';
    document.getElementById('next-time-btn').style.display = 'none';
    showToast(`E nyã tá! O nã́ ${timeGameData.score}`, 'success');
    recordGameSession('time-seasons', timeGameData.score, timeGameData.totalRounds, timeGameData.correctAnswers || Math.round(timeGameData.score / 10));
    return;
  }
  timeGameData.round++;
  updateTimeStats();
  document.getElementById('next-time-btn').style.display = 'none';
  document.getElementById('time-options').innerHTML = '';
  document.getElementById('time-feedback').textContent = 'Loading...';
  document.getElementById('time-feedback').className = 'game-feedback feedback-info';
  try {
    const response = await fetch('/api/time-game/question?category=mixed&difficulty=medium&direction=english_to_dangme');
    const data = await response.json();
    if (data.success) {
      timeGameData.currentQuestion = data;
      document.getElementById('time-question').textContent = data.question;

      const optionsToUse = data.options;

      optionsToUse.forEach(opt => {
        const btn = document.createElement('button');
        btn.className = 'game-option';
        btn.textContent = opt;
        btn.onclick = () => checkTimeAnswer(btn, opt);
        document.getElementById('time-options').appendChild(btn);
      });
      document.getElementById('time-feedback').textContent = 'Select the correct translation';
      document.getElementById('time-feedback').className = 'game-feedback';
    }
  } catch (e) {
    document.getElementById('time-feedback').innerHTML = '<i class="fas fa-times-circle"></i> Error loading question.';
    document.getElementById('time-feedback').className = 'game-feedback feedback-incorrect';
    showToast('Error loading question', 'error');
  }
}

function checkTimeAnswer(btn, selected) {
  if (timeGameData.answered) return;
  timeGameData.answered = true;
  const correct = timeGameData.currentQuestion.correct_answer;
  const btns = document.querySelectorAll('#time-options .game-option');
  btns.forEach(b => { b.classList.add('disabled'); b.style.pointerEvents = 'none'; });
  if (selected === correct) {
    btn.classList.add('correct');
    timeGameData.score += 10;
    timeGameData.correctAnswers++;
    document.getElementById('time-feedback').innerHTML = '<i class="fas fa-check-circle"></i> Correct!';
    document.getElementById('time-feedback').className = 'game-feedback feedback-correct';
  } else {
    btn.classList.add('incorrect');
    btns.forEach(b => { if (b.textContent === correct) b.classList.add('correct'); });
    document.getElementById('time-feedback').innerHTML = `<i class="fas fa-times-circle"></i> Incorrect. Answer: ${correct}`;
    document.getElementById('time-feedback').className = 'game-feedback feedback-incorrect';
  }
  updateTimeStats();
  document.getElementById('next-time-btn').style.display = 'inline-block';
  if (timeGameData.round >= timeGameData.totalRounds) document.getElementById('next-time-btn').textContent = 'See Results';
}

function updateTimeStats() {
  document.getElementById('time-score').textContent = timeGameData.score;
  document.getElementById('time-round').textContent = `${timeGameData.round}/${timeGameData.totalRounds}`;
}

// ============================================================
// MODE SELECTION
// ============================================================

// ------------------------------------------------------------
// FULLSCREEN ACTIVITY MODE
// Any item the user opens takes over the whole screen so the
// interface is big, clear and distraction-free. Exit via the
// floating pill button, any in-card Back button, or ESC.
// ------------------------------------------------------------
function enterActivityFullscreen(el) {
  exitActivityFullscreen();
  if (!el) return;
  const sbw = window.innerWidth - document.documentElement.clientWidth;
  document.body.style.paddingRight = sbw > 0 ? sbw + 'px' : '';
  el.classList.add('fs-active');
  document.body.classList.add('fs-open');
}

function exitActivityFullscreen() {
  document.querySelectorAll('.fs-active').forEach(el => el.classList.remove('fs-active'));
  document.body.classList.remove('fs-open');
  document.body.style.paddingRight = '';
  const btn = document.getElementById('fsExitBtn');
  if (btn) btn.remove();
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.body.classList.contains('fs-open')) {
    switchToModeSelection();
  }
});

function selectMode(mode) {
  console.log(`Mode selected: ${mode}`);
  
  const allInterfaces = [
    'mode-selection', 'tts-interface', 'chat-interface', 'game-interface', 'synonyms-interface',
    'picture-interface', 'mention-interface', 'crossword-interface', 'vocab-interface',
    'number-interface', 'math-interface', 'boggle-interface', 'currency-interface',
    'time-interface', 'matching-race-interface', 'scramble-interface', 'sentence-interface',
    'fillblank-interface', 'minimalpairs-interface', 'typing-interface', 'memory-interface',
    'hangman-interface', 'flashcard-interface', 'wordfamilies-interface', 'compound-interface',
    'antonym-interface', 'verb-interface', 'nounclass-interface', 'preposition-interface',
    'marketplace-interface', 'dailychallenge-interface', 'wordladder-interface', 'translation-interface'
  ];
  allInterfaces.forEach(id => { const el = document.getElementById(id); if (el) el.style.display = 'none'; });
  document.getElementById('mode-selection').style.display = 'none';

  const modeMap = {
    'tts': () => { document.getElementById('tts-interface').style.display = 'block'; },
    'chat': () => { document.getElementById('chat-interface').style.display = 'block'; document.getElementById('chatInput').focus(); },
    'game': () => { document.getElementById('game-interface').style.display = 'block'; if (!window.pronunciationGame) window.pronunciationGame = new DangmePronunciationGame(); window.pronunciationGame.startNewGame(); },
    'synonyms': () => { document.getElementById('synonyms-interface').style.display = 'block'; if (!window.synonymsGame) window.synonymsGame = new DangmeSynonymsGame(); window.synonymsGame.startNewGame(); },
    'picture': () => { document.getElementById('picture-interface').style.display = 'block'; if (!window.pictureGame) window.pictureGame = new DangmePictureGame(); window.pictureGame.startNewGame(); },
    'mention': () => { document.getElementById('mention-interface').style.display = 'block'; if (!window.mentionGame) window.mentionGame = new DangmeMentionGame(); window.mentionGame.startNewGame(); },
    'crossword': () => { document.getElementById('crossword-interface').style.display = 'block'; loadCrossword(); },
    'time-seasons': () => { document.getElementById('time-interface').style.display = 'block'; startTimeGame(); },
    'vocab': () => { document.getElementById('vocab-interface').style.display = 'block'; startVocabGame(); },
    'number': () => { document.getElementById('number-interface').style.display = 'block'; startNumberGame(); },
    'math': () => { document.getElementById('math-interface').style.display = 'block'; startMathGame(); },
    'boggle': () => { document.getElementById('boggle-interface').style.display = 'block'; startBoggle(); },
    'currency': () => { document.getElementById('currency-interface').style.display = 'block'; startCurrencyGame(); },
    'matching-race': () => { document.getElementById('matching-race-interface').style.display = 'block'; initMatchingRace(); },
    'word-scramble': () => { document.getElementById('scramble-interface').style.display = 'block'; if (!window.scrambleGame) window.scrambleGame = new WordScrambleGame(); window.scrambleGame.startNewGame(); },
    'sentence-builder': () => { document.getElementById('sentence-interface').style.display = 'block'; if (!window.sentenceGame) window.sentenceGame = new SentenceBuilderGame(); window.sentenceGame.startNewGame(); },
    'fill-blank': () => { document.getElementById('fillblank-interface').style.display = 'block'; if (!window.fillblankGame) window.fillblankGame = new FillBlankGame(); window.fillblankGame.startNewGame(); },
    'minimal-pairs': () => { document.getElementById('minimalpairs-interface').style.display = 'block'; if (!window.mpGame) window.mpGame = new MinimalPairsGame(); window.mpGame.startNewGame(); },
    'typing': () => { document.getElementById('typing-interface').style.display = 'block'; if (!window.typingGame) window.typingGame = new TypingGame(); window.typingGame.startNewGame(); },
    'memory-match': () => { document.getElementById('memory-interface').style.display = 'block'; if (!window.memoryGame) window.memoryGame = new MemoryMatchGame(); window.memoryGame.startNewGame(); },
    'hangman': () => { document.getElementById('hangman-interface').style.display = 'block'; if (!window.hangmanGame) window.hangmanGame = new HangmanGame(); window.hangmanGame.startNewGame(); },
    'flashcard': () => { document.getElementById('flashcard-interface').style.display = 'block'; if (!window.flashcardGame) window.flashcardGame = new FlashcardGame(); window.flashcardGame.startNewGame(); },
    'word-families': () => { document.getElementById('wordfamilies-interface').style.display = 'block'; if (!window.wfGame) window.wfGame = new WordFamiliesGame(); window.wfGame.startNewGame(); },
    'compound-word': () => { document.getElementById('compound-interface').style.display = 'block'; if (!window.compoundGame) window.compoundGame = new CompoundGame(); window.compoundGame.startNewGame(); },
    'antonym': () => { document.getElementById('antonym-interface').style.display = 'block'; if (!window.antonymGame) window.antonymGame = new AntonymGame(); window.antonymGame.startNewGame(); },
    'verb-conjugation': () => { document.getElementById('verb-interface').style.display = 'block'; if (!window.verbGame) window.verbGame = new VerbGame(); window.verbGame.startNewGame(); },
    'noun-class': () => { document.getElementById('nounclass-interface').style.display = 'block'; if (!window.nounclassGame) window.nounclassGame = new NounClassGame(); window.nounclassGame.startNewGame(); },
    'preposition': () => { document.getElementById('preposition-interface').style.display = 'block'; if (!window.prepGame) window.prepGame = new PrepositionGame(); window.prepGame.startNewGame(); },
    'marketplace': () => { document.getElementById('marketplace-interface').style.display = 'block'; if (!window.marketplaceGame) window.marketplaceGame = new MarketplaceGame(); window.marketplaceGame.startNewGame(); },
    'daily-challenge': () => { document.getElementById('dailychallenge-interface').style.display = 'block'; if (!window.dcGame) window.dcGame = new DailyChallengeGame(); window.dcGame.loadChallenge(); },
    'word-ladder': () => { document.getElementById('wordladder-interface').style.display = 'block'; if (!window.wlGame) window.wlGame = new WordLadderGame(); window.wlGame.startNewGame(); },
    'translation': () => { document.getElementById('translation-interface').style.display = 'block'; document.getElementById('translationInput').focus(); },
  };

  if (modeMap[mode]) {
    modeMap[mode]();
    // Whichever interface the branch revealed goes full screen.
    const activeEl = allInterfaces
      .map(id => document.getElementById(id))
      .find(el => el && el.style.display !== 'none');
    enterActivityFullscreen(activeEl);
  } else {
    document.getElementById('mode-selection').style.display = 'block';
  }
}

function switchToModeSelection() {
  exitActivityFullscreen();
  const allInterfaces = [
    'tts-interface', 'chat-interface', 'game-interface', 'synonyms-interface',
    'picture-interface', 'mention-interface', 'crossword-interface', 'vocab-interface',
    'number-interface', 'math-interface', 'boggle-interface', 'currency-interface',
    'time-interface', 'matching-race-interface', 'scramble-interface', 'sentence-interface',
    'fillblank-interface', 'minimalpairs-interface', 'typing-interface', 'memory-interface',
    'hangman-interface', 'flashcard-interface', 'wordfamilies-interface', 'compound-interface',
    'antonym-interface', 'verb-interface', 'nounclass-interface', 'preposition-interface',
    'marketplace-interface', 'dailychallenge-interface', 'wordladder-interface', 'translation-interface'
  ];
  allInterfaces.forEach(id => { const el = document.getElementById(id); if (el) el.style.display = 'none'; });
  document.getElementById('mode-selection').style.display = 'block';
  if (window.pronunciationGame && window.pronunciationGame.currentAudio) {
    window.pronunciationGame.currentAudio.pause();
    window.pronunciationGame.currentAudio = null;
  }
  if (window.mentionGame) { window.mentionGame.stopRecording(); }
  showToast('Returned to mode selection', 'info');
}

// ============================================================
// AI CHATBOT FUNCTIONS — Powered by AIService (Puter.js)
// Falls back to backend /api/chat if Puter is unavailable
// ============================================================
let chatHistory = [];
let _puterReady = false;

function updateChatPlaceholder() {
    const inputLang = document.getElementById('chatInputLanguage').value;
    const input = document.getElementById('chatInput');
    input.placeholder = inputLang === 'dangme' ? 'Type your message in Dangme...' : 'Type your message in English...';
}

// Initialize AIService on load
(async function() {
    if (typeof AIService !== 'undefined') {
        try {
            const state = await AIService.initAI();
            _puterReady = true;
            console.log('[AIService] Ready. Signed in:', state.signedIn);
            _updatePuterUI(state.signedIn);
        } catch (e) {
            console.warn('[AIService] Init failed:', e.message);
            // Keep sign-in button visible so user can try
            _updatePuterUI(false);
        }
    } else {
        console.warn('[AIService] AIService not loaded');
        // Still show the button — user can click to try Puter login
        _updatePuterUI(false);
    }
})();

function _updatePuterUI(signedIn) {
    const loginBtn = document.getElementById('puterLoginBtn');
    const providerLabel = document.getElementById('chatAiProvider');
    if (signedIn) {
        if (loginBtn) loginBtn.style.display = 'none';
        if (providerLabel) providerLabel.innerHTML = '<i class="fas fa-bolt"></i> Puter.js AI <span style="color:var(--success,#2ecc71);font-size:0.7rem;">&#9679; Active</span>';
    } else {
        if (loginBtn) loginBtn.style.display = '';
        if (providerLabel) providerLabel.innerHTML = '<i class="fas fa-bolt"></i> Puter.js AI <span style="color:#888;font-size:0.7rem;">(sign in for free AI)</span>';
    }
}

// Global login function (called from button)
async function puterLogin() {
    if (typeof AIService === 'undefined') {
        showToast('AI service is loading, please wait...', 'warning');
        try {
            await waitForPuterSDK();
            await AIService.initAI();
            _puterReady = true;
        } catch (e) {
            showToast('Could not load Puter.js. Check your internet connection and reload the page.', 'error');
            return;
        }
    }
    try {
        if (!_puterReady) {
            await AIService.initAI();
            _puterReady = true;
        }
        const result = await AIService.login();
        _puterReady = true;
        _updatePuterUI(true);
        showToast('Signed in! You can now use AI chat.', 'success');
    } catch (err) {
        const code = err.code || '';
        if (code === 'AUTH_CANCELLED') {
            showToast('Sign-in cancelled — you closed the popup. Click "Sign In" to try again.', 'info');
        } else if (code === 'AUTH_BLOCKED') {
            showToast('Your browser blocked the sign-in popup. Please allow popups for this site and try again.', 'error');
        } else {
            showToast('Sign-in failed: ' + (err.message || 'Unknown error') + '. Please try again.', 'error');
        }
    }
}

function waitForPuterSDK(timeout) {
    timeout = timeout || 10000;
    return new Promise(function(resolve, reject) {
        if (typeof puter !== 'undefined') return resolve(puter);
        var start = Date.now();
        var check = setInterval(function() {
            if (typeof puter !== 'undefined') {
                clearInterval(check);
                resolve(puter);
            } else if (Date.now() - start > timeout) {
                clearInterval(check);
                reject(new Error('Puter.js SDK did not load within ' + timeout + 'ms'));
            }
        }, 200);
    });
}

// Global logout function
async function puterLogout() {
    if (typeof AIService === 'undefined') return;
    try {
        await AIService.logout();
        _puterReady = false;
        _updatePuterUI(false);
        showToast('Signed out.', 'info');
    } catch (_) {}
}

function _showBotMessage(messages, answer, provider, respLangTag, englishNote) {
    const botRow = document.createElement('div');
    botRow.className = 'msg-row bot';
    botRow.innerHTML = `
        <div class="msg-avatar" style="background:linear-gradient(135deg,var(--gradient-start),var(--gradient-end));">
            <img src="/static/game-icons/bot-avatar.svg" alt="Bot">
        </div>
        <div>
            <div class="msg-bubble">${escapeHTML(answer)}${englishNote}</div>
            <div class="msg-meta">${respLangTag} &middot; ${escapeHTML(provider)}</div>
        </div>
    `;
    messages.appendChild(botRow);
    messages.scrollTop = messages.scrollHeight;
}

function _showErrorMessage(messages, errMsg) {
    const errRow = document.createElement('div');
    errRow.className = 'msg-row bot';
    const isPuterAuth = errMsg.includes('signed in') || errMsg.includes('NOT_SIGNED_IN');
    const isRateLimit = errMsg.includes('rate') || errMsg.includes('RATE_LIMITED');
    let extra = '';
    if (isPuterAuth) extra = '<div style="font-size:0.75rem;color:#888;margin-top:4px;font-style:italic;">Sign in with your free Puter account to unlock AI chat.</div>';
    else if (isRateLimit) extra = '<div style="font-size:0.75rem;color:#888;margin-top:4px;font-style:italic;">You\'ve reached your daily limit. Try again tomorrow or sign in with a different Puter account.</div>';
    else if (errMsg.includes('not configured')) extra = '<div style="font-size:0.75rem;color:#888;margin-top:4px;font-style:italic;">Add your API keys to the .env file to enable AI chat.</div>';
    errRow.innerHTML = `
        <div class="msg-avatar" style="background:var(--error);"><i class="fas fa-exclamation"></i></div>
        <div><div class="msg-bubble" style="background:#fff0f0;color:var(--error);">${escapeHTML(errMsg)}</div>${extra}</div>
    `;
    messages.appendChild(errRow);
    messages.scrollTop = messages.scrollHeight;
    showToast(errMsg, 'error');
}

// ── Build Dangme system prompt for Puter AI ──────────────
// ── Client-side translation via backend /api/translate ───
async function _translateViaBackend(text, fromLang, toLang) {
    if (!text || fromLang === toLang) return text;
    const response = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, from_language: fromLang, to_language: toLang })
    });
    if (!response.ok) throw new Error('Translation request failed');
    const data = await response.json();
    if (!data.success) throw new Error(data.error || 'Translation failed');
    // If translation returned the same text, it didn't actually translate
    if (data.translated_text === text) throw new Error('Translation returned unchanged text');
    return data.translated_text;
}

function _buildDangmeSystemPrompt(inputLanguage, responseLanguage) {
    return 'You are a friendly, helpful chatbot. Answer questions naturally and concisely. ' +
        'Be conversational — like texting a knowledgeable friend. ' +
        'Keep responses short unless the user asks for detail. ' +
        'Do not act as a teacher or give unsolicited language lessons.';
}

// ── Try AI via Puter.js (AIService) ─────────────────────
async function _tryPuterChat(message, inputLanguage, responseLanguage) {
    if (!_puterReady || typeof AIService === 'undefined') return null;

    try {
        const signedIn = await AIService.isAuthenticated();
        if (!signedIn) {
            // Not signed in — return null so caller falls back to backend
            return null;
        }
    } catch (_) { return null; }

    // Step 1: Translate user input to English if needed (AI always processes in English)
    let aiInput = message;
    if (inputLanguage === 'dangme') {
        try {
            const translated = await _translateViaBackend(message, 'dangme', 'english');
            if (translated) aiInput = translated;
        } catch (e) {
            console.warn('[Chat] Input translation failed, sending original Dangme:', e.message);
        }
    }

    const systemPrompt = _buildDangmeSystemPrompt(inputLanguage, responseLanguage);
    const messages = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: aiInput }
    ];

    // Add recent chat history for context (last 6 messages)
    const recentHistory = chatHistory.slice(-6);
    if (recentHistory.length > 0) {
        const historyMessages = recentHistory.map(h => [
            { role: 'user', content: h.user },
            { role: 'assistant', content: h.bot }
        ]).flat();
        messages.splice(1, 0, ...historyMessages);
    }

    const result = await AIService.askAI(messages, {
        model: 'gpt-5-nano',
        temperature: 0.7,
        normalize: true,
    });

    let answer = result.content;
    const englishResponse = result.content;

    // Some Puter providers occasionally return an empty body. Treat that as
    // "no reply" so the caller falls back to the backend AI instead of
    // showing a blank/“(no response)” bubble.
    if (!englishResponse || !String(englishResponse).trim()) {
        console.warn('[Chat] Puter returned an empty response — falling back to backend AI.');
        return null;
    }

    // Step 2: Translate AI response to Dangme if needed
    if (responseLanguage === 'dangme') {
        try {
            const translated = await _translateViaBackend(result.content, 'english', 'dangme');
            if (translated) answer = translated;
        } catch (e) {
            console.warn('[Chat] Response translation failed, showing English:', e.message);
        }
    }

    return {
        answer: answer,
        english_response: englishResponse,
        provider: 'Puter.js (' + result.provider + ')',
        response_language: responseLanguage,
        source: 'puter',
    };
}

// ── Fallback: Backend /api/chat ─────────────────────────
async function _tryBackendChat(message, inputLanguage, responseLanguage) {
    const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            message: message,
            input_language: inputLanguage,
            response_language: responseLanguage
        })
    });
    let data;
    try {
        data = await response.json();
    } catch (e) {
        const text = await response.text().catch(() => '');
        throw new Error(text || `Server responded with status ${response.status}`);
    }
    if (!response.ok || !data.success) {
        throw new Error((data && data.error) ? data.error : 'Request failed. Please try again.');
    }
    return data;
}

// ── Suggestion chip click handler ──────────────────────
function sendSuggestion(text) {
    const input = document.getElementById('chatInput');
    input.value = text;
    // Hide suggestions after first click
    const suggestions = document.getElementById('chatSuggestions');
    if (suggestions) suggestions.style.display = 'none';
    sendChatMessage();
}

// ── Main chat send function ─────────────────────────────
async function sendChatMessage() {
    const input = document.getElementById('chatInput');
    const messages = document.getElementById('chatMessages');
    const inputLanguage = document.getElementById('chatInputLanguage').value;
    const responseLanguage = document.getElementById('chatResponseLanguage').value;
    const message = input.value.trim();
    if (!message) { showToast('Please type a message', 'warning'); return; }

    input.value = '';
    input.style.height = 'auto';
    const sendBtn = document.getElementById('chatSendBtn');
    sendBtn.disabled = true;
    sendBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';

    // Show user message
    const userRow = document.createElement('div');
    userRow.className = 'msg-row user';
    const inputLangTag = inputLanguage === 'dangme' ? 'Dangme' : 'English';
    userRow.innerHTML = `
        <div class="msg-avatar" style="background:var(--primary);">
            <i class="fas fa-user"></i>
        </div>
        <div>
            <div class="msg-bubble">${escapeHTML(message)}</div>
            <div class="msg-meta">${inputLangTag}</div>
        </div>
    `;
    messages.appendChild(userRow);
    messages.scrollTop = messages.scrollHeight;

    // Show typing indicator
    const typingRow = document.createElement('div');
    typingRow.className = 'msg-row bot';
    typingRow.innerHTML = `
        <div class="msg-avatar" style="background:linear-gradient(135deg,var(--gradient-start),var(--gradient-end));">
            <img src="/static/game-icons/bot-avatar.svg" alt="Bot">
        </div>
        <div>
            <div class="msg-bubble" style="background:white;">
                <div class="typing-indicator"><span></span><span></span><span></span></div>
            </div>
        </div>
    `;
    messages.appendChild(typingRow);
    messages.scrollTop = messages.scrollHeight;

    let data = null;
    let usedPuter = false;

    // PRIMARY: Try Puter.js AI (User-Pays model)
    try {
        data = await _tryPuterChat(message, inputLanguage, responseLanguage);
        if (data) usedPuter = true;
    } catch (puterErr) {
        console.warn('[Chat] Puter.js error:', puterErr.message);
        // Auth errors → user needs to sign in
        if (puterErr.code === 'NOT_SIGNED_IN' || puterErr.code === 'NOT_INITIALIZED') {
            typingRow.remove();
            _showErrorMessage(messages, '<i class="fas fa-sign-in-alt"></i> <strong>Sign in with Puter</strong> to use AI chat. Click the "Sign In" button in the header above.');
            sendBtn.disabled = false;
            sendBtn.innerHTML = '<i class="fas fa-paper-plane"></i>';
            return;
        }
        // Other Puter errors (rate limit, network) → try backend
    }

    // SECONDARY: Backend API fallback (only if Puter failed, not if user isn't signed in)
    if (!data && usedPuter === false) {
        try {
            data = await _tryBackendChat(message, inputLanguage, responseLanguage);
        } catch (backendErr) {
            typingRow.remove();
            _showErrorMessage(messages, 'AI is unavailable. <strong>Sign in with Puter</strong> (click "Sign In" above) to enable AI chat.');
            sendBtn.disabled = false;
            sendBtn.innerHTML = '<i class="fas fa-paper-plane"></i>';
            return;
        }
    }

    // Display the response
    typingRow.remove();
    if (data) {
        const answer = data.answer || data.content || '';
        const respLangTag = (data.response_language || responseLanguage) === 'dangme' ? 'Dangme' : 'English';
        const provider = usedPuter ? (data.provider || 'Puter.js') : (data.provider || 'Backend AI');
        let englishNote = '';
        if (data.english_response && data.english_response !== answer) {
            englishNote = `<div style="font-size:0.7rem;color:#999;font-style:italic;margin-top:3px;">EN: ${escapeHTML(data.english_response)}</div>`;
        }
        _showBotMessage(messages, answer, provider, respLangTag, englishNote);

        // Save to chat history
        chatHistory.push({ user: message, bot: answer });
        if (chatHistory.length > 20) chatHistory.shift();
    }

    sendBtn.disabled = false;
    sendBtn.innerHTML = '<i class="fas fa-paper-plane"></i>';
}

async function sendChatMessageRetry(message, inputLanguage, responseLanguage, messages) {
    const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            message: message,
            input_language: inputLanguage,
            response_language: responseLanguage
        })
    });
    const data = await response.json();
    if (!response.ok || !data.success) {
        const err = new Error((data && data.error) ? data.error : 'Request failed.');
        err.handled = true;
        throw err;
    }
    const respLangTag = data.response_language === 'dangme' ? 'Dangme' : 'English';
    const provider = data.provider ? data.provider : '';
    let englishNote = '';
    if (data.english_response && data.english_response !== data.answer) {
        englishNote = `<div style="font-size:0.7rem;color:#999;font-style:italic;margin-top:3px;">EN: ${data.english_response}</div>`;
    }
    _showBotMessage(messages, data.answer, provider, respLangTag, englishNote);
}

document.getElementById('chatInput').addEventListener('keydown', function(e) {
    if (e.key === 'Enter') sendChatMessage();
});

updateChatPlaceholder();

// ============================================================
// TRANSLATION FUNCTIONS
// ============================================================
let currentOriginalText = '', currentTranslatedText = '', currentFromLanguage = '', currentToLanguage = '';

function updateLanguageLabels() {
  const fromLang = document.getElementById('fromLanguage').value;
  const toLang = document.getElementById('toLanguage').value;
  document.getElementById('originalLanguageLabel').textContent = fromLang === 'dangme' ? 'Dã́ngme:' : 'English:';
  document.getElementById('translatedLanguageLabel').textContent = toLang === 'dangme' ? 'Dã́ngme:' : 'English:';
}

function switchLanguages() {
  const fromLang = document.getElementById('fromLanguage');
  const toLang = document.getElementById('toLanguage');
  const temp = fromLang.value;
  fromLang.value = toLang.value;
  toLang.value = temp;
  updateLanguageLabels();
  if (currentOriginalText && currentTranslatedText) {
    const tempText = currentOriginalText;
    currentOriginalText = currentTranslatedText;
    currentTranslatedText = tempText;
    document.getElementById('originalText').textContent = currentOriginalText;
    document.getElementById('translatedText').textContent = currentTranslatedText;
    updatePronunciationButtons();
  }
  showToast('Languages switched!', 'info');
}

function useExample(text, language) {
  document.getElementById('translationInput').value = text;
  document.getElementById('fromLanguage').value = language === 'dangme' ? 'dangme' : 'english';
  document.getElementById('toLanguage').value = language === 'dangme' ? 'english' : 'dangme';
  updateLanguageLabels();
  translateText();
}

function updatePronunciationButtons() {
  const playOriginalBtn = document.getElementById('playOriginalBtn');
  const playTranslatedBtn = document.getElementById('playTranslatedBtn');
  if (currentOriginalText && currentOriginalText.trim()) playOriginalBtn.style.display = 'inline-flex';
  else playOriginalBtn.style.display = 'none';
  if (currentTranslatedText && currentTranslatedText.trim()) playTranslatedBtn.style.display = 'inline-flex';
  else playTranslatedBtn.style.display = 'none';
}

async function playOriginalText() { if (!currentOriginalText || !currentOriginalText.trim()) return; await playTextWithTTS(currentOriginalText, currentFromLanguage, 'playOriginalBtn'); }
async function playTranslatedText() { if (!currentTranslatedText || !currentTranslatedText.trim()) return; await playTextWithTTS(currentTranslatedText, currentToLanguage, 'playTranslatedBtn'); }

async function playTextWithTTS(text, language, buttonId) {
  const button = document.getElementById(buttonId);
  const reset = () => { button.classList.remove('pronouncing'); button.innerHTML = '<i class="fas fa-volume-up"></i>'; };
  try {
    button.classList.add('pronouncing');
    button.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
    if (language === 'dangme') {
      await speakDangme(text, reset);
    } else {
      speakEnglish(text, reset);
    }
  } catch (error) {
    reset();
    showToast('Could not play pronunciation', 'error');
  }
}

async function translateText() {
  const text = document.getElementById('translationInput').value.trim();
  const fromLang = document.getElementById('fromLanguage').value;
  const toLang = document.getElementById('toLanguage').value;
  if (!text) { showToast('Please enter some text to translate', 'warning'); return; }
  try {
    document.getElementById('translationResult').style.display = 'block';
    document.getElementById('translatedText').innerHTML = '<em>Translating...</em>';
    document.getElementById('originalText').textContent = text;
    document.getElementById('playOriginalBtn').style.display = 'none';
    document.getElementById('playTranslatedBtn').style.display = 'none';
    currentFromLanguage = fromLang;
    currentToLanguage = toLang;
    const response = await fetch('/api/translate', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({ text: text, from_language: fromLang, to_language: toLang })
    });
    const data = await response.json();
    if (data.success) {
      currentOriginalText = text;
      currentTranslatedText = data.translated_text;
      document.getElementById('originalText').textContent = currentOriginalText;
      document.getElementById('translatedText').textContent = currentTranslatedText;
      updatePronunciationButtons();
      showToast('Translation complete!', 'success');
    } else { 
      document.getElementById('translatedText').innerHTML = '<span style="color: #e74c3c;"><i class="fas fa-times-circle"></i> Error: Translation failed</span>';
      showToast('Translation failed', 'error');
    }
  } catch (error) { 
      document.getElementById('translatedText').innerHTML = '<span style="color: #e74c3c;"><i class="fas fa-times-circle"></i> Error: Network error</span>';
    showToast('Network error during translation', 'error');
  }
}

async function translateWithTTS() {
  const text = document.getElementById('translationInput').value.trim();
  const fromLang = document.getElementById('fromLanguage').value;
  const toLang = document.getElementById('toLanguage').value;
  if (!text) { showToast('Please enter some text to translate', 'warning'); return; }
  try {
    document.getElementById('translationResult').style.display = 'block';
    document.getElementById('translatedText').innerHTML = '<em>Translating and generating audio...</em>';
    document.getElementById('audioPlayer').style.display = 'none';
    document.getElementById('originalText').textContent = text;
    document.getElementById('playOriginalBtn').style.display = 'none';
    document.getElementById('playTranslatedBtn').style.display = 'none';
    currentFromLanguage = fromLang;
    currentToLanguage = toLang;
    const transResponse = await fetch('/api/translate', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({ text: text, from_language: fromLang, to_language: toLang })
    });
    const transData = await transResponse.json();
    if (!transData.success) { 
      document.getElementById('translatedText').innerHTML = `<span style="color: #e74c3c;"><i class="fas fa-times-circle"></i> Translation error: ${transData.error}</span>`;
      showToast('Translation failed', 'error');
      return; 
    }
    currentOriginalText = text;
    currentTranslatedText = transData.translated_text;
    document.getElementById('originalText').textContent = currentOriginalText;
    document.getElementById('translatedText').textContent = transData.translated_text;
    updatePronunciationButtons();
    if (toLang === 'dangme') {
      await speakDangme(transData.translated_text);
      showToast('Translation ready! Dangme audio played.', 'success');
    } else {
      speakEnglish(transData.translated_text);
      showToast('Translation ready! English audio played.', 'success');
    }
  } catch (error) { 
    document.getElementById('translatedText').innerHTML = `<span style="color: #e74c3c;"><i class="fas fa-times-circle"></i> Error: ${escapeHTML(error.message)}</span>`;
    showToast('Error during translation', 'error');
  }
}

// ============================================================
// OTHER FUNCTIONS
// ============================================================
function showSuccessMessage(message) {
  const successMsg = document.getElementById('success-message');
  successMsg.textContent = message;
  successMsg.classList.add('show');
  setTimeout(() => successMsg.classList.remove('show'), 3000);
}

async function copyToClipboard(text) {
  try {
    if (navigator.clipboard) { 
      await navigator.clipboard.writeText(text); 
      showToast(`Copied: ${text}`, 'success');
    } else { 
      const textarea = document.createElement('textarea'); 
      textarea.value = text; 
      document.body.appendChild(textarea); 
      textarea.select(); 
      document.execCommand('copy'); 
      document.body.removeChild(textarea); 
      showToast(`Copied: ${text}`, 'success');
    }
  } catch (err) { 
    showToast('Failed to copy. Please try again.', 'error');
  }
}

document.getElementById('tts-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = document.getElementById('text-input').value;
  const speed = document.getElementById('speed-input').value;
  const voiceType = document.getElementById('voice-type').value;
  if (!text.trim()) { showToast('Please enter some Dãngme text', 'warning'); return; }
  
  const btn = document.getElementById('generateSpeechBtn');
  btn.classList.add('btn-loading');
  btn.disabled = true;
  
  try {
    const response = await fetch('/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, speed, voiceType })
    });
    if (response.ok) {
      const blob = await response.blob();
      const audioUrl = URL.createObjectURL(blob);
      const audioPlayer = document.getElementById('audio-player');
      audioPlayer.pause();
      audioPlayer.currentTime = 0;
      audioPlayer.src = audioUrl;
      audioPlayer.load();
      audioPlayer.play().catch(err => console.error('Playback error:', err));
      showToast('Speech generated successfully!', 'success');
    } else { 
      const errorData = await response.json(); 
      showToast(errorData.message || 'Error generating speech', 'error');
    }
  } catch (error) { 
    showToast('Network error. Please check your connection.', 'error');
  } finally {
    btn.classList.remove('btn-loading');
    btn.disabled = false;
  }
});

document.addEventListener('DOMContentLoaded', function() {
  console.log('DOM fully loaded');
  
  // Display welcome message with user name (from server or localStorage)
  displayWelcomeMessage();
  
  initThemeSystem();
  
  const sidebarToggle = document.getElementById('sidebarToggle');
  const sidebar = document.getElementById('sidebar');
  const sidebarClose = document.getElementById('sidebarClose');
  const sidebarOverlay = document.getElementById('sidebarOverlay');
  function openSidebar() { sidebar.classList.add('open'); sidebarOverlay.classList.add('open'); if (window.sidebarLB) window.sidebarLB.load(); }
  function closeSidebar() { sidebar.classList.remove('open'); sidebarOverlay.classList.remove('open'); }
  sidebarToggle.addEventListener('click', openSidebar);
  sidebarClose.addEventListener('click', closeSidebar);
  sidebarOverlay.addEventListener('click', closeSidebar);

  // Sidebar navigation
  document.querySelectorAll('.sidebar-nav-item').forEach(item => {
    item.addEventListener('click', () => {
      const pageId = item.dataset.page;
      if (!pageId) return;
      document.querySelectorAll('.sidebar-nav-item').forEach(n => n.classList.remove('active'));
      item.classList.add('active');
      document.querySelectorAll('.sidebar-page').forEach(p => p.classList.remove('active'));
      const page = document.getElementById(pageId);
      if (page) page.classList.add('active');
    });
  });

  // Sidebar nav: load profile when clicked
  document.querySelector('.sidebar-nav-item[data-page="profile-page"]')?.addEventListener('click', loadProfile);

  // Preload leaderboard data in background
  setTimeout(() => { if (window.sidebarLB) window.sidebarLB.load(); }, 500);
  updateLanguageLabels();
  const translationInput = document.getElementById('translationInput');
  if (translationInput) { translationInput.addEventListener('keydown', function(e) { if (e.ctrlKey && e.key === 'Enter') translateWithTTS(); else if (e.shiftKey && e.key === 'Enter') translateText(); }); }
  
  // Update time greeting every minute
  setInterval(displayWelcomeMessage, 60000);
  
  // Auto-open game from URL parameter (e.g., /app?play=hangman)
  const urlParams = new URLSearchParams(window.location.search);
  const playGame = urlParams.get('play');
  if (playGame) {
    setTimeout(() => {
      selectMode(playGame);
      closeSidebar();
    }, 300);
  }

  console.log('All systems initialized');
});

// ============================================================
// PRONUNCIATION GAME
// ============================================================
class DangmePronunciationGame {
  constructor() {
    this.words = []; this.currentWord = null; this.options = []; this.score = 0; this.correctAnswers = 0; this.streak = 0;
    this.currentRound = 0; this.totalRounds = 10; this.gameActive = false; this.answered = false; this.currentAudio = null;
    this.mode = 'listen-spell'; this.selectedOption = null;
    this.playWordBtn = document.getElementById('play-word-btn');
    this.repeatWordBtn = document.getElementById('repeat-word-btn');
    this.gameOptions = document.getElementById('game-options');
    this.gameFeedback = document.getElementById('game-feedback');
    this.gameScore = document.getElementById('game-score');
    this.gameStreak = document.getElementById('game-streak');
    this.gameRound = document.getElementById('game-round');
    this.nextWordBtn = document.getElementById('next-word-btn');
    this.newGameBtn = document.getElementById('new-game-btn');
    this.currentWordDisplay = document.getElementById('current-word-display');
    this.instructionsEl = document.getElementById('pron-game-instructions');
    this.submitBtn = document.getElementById('submit-pron-answer-btn');
    this.modeSelect = document.getElementById('pron-game-mode-select');
    this.bindEvents();
    this.loadGameWords();
  }
  async loadGameWords() {
    try { const response = await fetch('/api/game/available-words'); if (response.ok) { const data = await response.json(); if (data.success) { this.words = data.words; } } } 
    catch (error) { this.words = ['ba', 'be', 'bi', 'bo', 'bu', 'da', 'de', 'di', 'do', 'du']; }
  }
  bindEvents() {
    if (this.playWordBtn) this.playWordBtn.addEventListener('click', () => this.playCurrentWord());
    if (this.repeatWordBtn) this.repeatWordBtn.addEventListener('click', () => this.playCurrentWord());
    if (this.newGameBtn) this.newGameBtn.addEventListener('click', () => this.startNewGame());
    if (this.nextWordBtn) this.nextWordBtn.addEventListener('click', () => this.nextWord());
    if (this.submitBtn) this.submitBtn.addEventListener('click', () => this.submitSeePickAnswer());
  }
  startNewGame() {
    if (this.words.length === 0) { setTimeout(() => this.startNewGame(), 500); return; }
    this.score = 0; this.streak = 0; this.currentRound = 0; this.gameActive = true;
    this.updateStats(); this.nextWord();
    showToast(`Pronunciation game started (${this.mode === 'listen-spell' ? 'Listen & Spell' : 'See & Pick'})!`, 'success');
  }
  nextWord() {
    if (this.currentRound >= this.totalRounds) { this.endGame(); return; }
    this.currentRound++;
    this.answered = false;
    this.selectedOption = null;
    if (this.currentAudio) { this.currentAudio.pause(); this.currentAudio = null; }
    this.currentWord = this.words[Math.floor(Math.random() * this.words.length)];
    this.generateOptions(); this.displayOptions(); this.clearFeedback(); this.updateStats();
    if (this.mode === 'listen-spell') {
      this.playWordBtn.style.display = 'inline-block'; this.repeatWordBtn.style.display = 'none';
      this.nextWordBtn.style.display = 'none';
      this.currentWordDisplay.textContent = 'Click "Play Word" to hear the word';
    } else {
      this.playWordBtn.style.display = 'none'; this.repeatWordBtn.style.display = 'none';
      this.nextWordBtn.style.display = 'none';
      this.currentWordDisplay.textContent = this.currentWord;
    }
    if (this.submitBtn) this.submitBtn.style.display = 'none';
  }
  generateOptions() {
    this.options = [this.currentWord];
    while (this.options.length < 4) { let w = this.words[Math.floor(Math.random() * this.words.length)]; if (!this.options.includes(w)) this.options.push(w); }
    this.options.sort(() => Math.random() - 0.5);
  }
  displayOptions() {
    this.gameOptions.innerHTML = '';
    if (this.mode === 'listen-spell') {
      this.options.forEach(option => {
        const div = document.createElement('div'); div.className = 'game-option';
        div.textContent = option; div.onclick = () => this.checkAnswer(option);
        this.gameOptions.appendChild(div);
      });
    } else {
      this.options.forEach((option, i) => {
        const div = document.createElement('div');
        div.className = 'game-option see-pick-option';
        div.dataset.word = option;
        const playBtn = document.createElement('button');
        playBtn.className = 'option-play-btn'; playBtn.innerHTML = '<i class="fas fa-play"></i>';
        playBtn.onclick = (e) => { e.stopPropagation(); this.playOptionAudio(option, playBtn); };
        div.onclick = () => { this.selectSeePickOption(option, div); };
        div.appendChild(playBtn);
        div.appendChild(playBtn);
        this.gameOptions.appendChild(div);
      });
    }
  }
  async playCurrentWord() {
    if (!this.currentWord) return;
    try { const response = await fetch('/api/game/pronounce', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ word: this.currentWord }) });
      if (response.ok) { const blob = await response.blob(); this.currentAudio = new Audio(URL.createObjectURL(blob));
        this.currentAudio.onended = () => { this.playWordBtn.style.display = 'none'; this.repeatWordBtn.style.display = 'inline-block'; };
        this.currentAudio.play(); } }
    catch (e) { console.error(e); }
  }
  async playOptionAudio(word, btnEl) {
    try {
      if (btnEl) btnEl.classList.add('playing');
      const response = await fetch('/api/game/pronounce', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ word }) });
      if (response.ok) {
        const blob = await response.blob();
        if (this.currentAudio) this.currentAudio.pause();
        this.currentAudio = new Audio(URL.createObjectURL(blob));
        this.currentAudio.onended = () => { if (btnEl) btnEl.classList.remove('playing'); };
        this.currentAudio.play();
      }
    } catch (e) { console.error(e); if (btnEl) btnEl.classList.remove('playing'); }
  }
  selectSeePickOption(word, element) {
    if (!this.gameActive || this.answered) return;
    if (this.selectedOption === word) return;
    this.selectedOption = word;
    this.gameOptions.querySelectorAll('.game-option').forEach(opt => opt.classList.remove('selected'));
    element.classList.add('selected');
    if (this.submitBtn) this.submitBtn.style.display = 'inline-block';
  }
  submitSeePickAnswer() {
    if (!this.gameActive || this.answered || !this.selectedOption) return;
    this.checkAnswer(this.selectedOption);
  }
  checkAnswer(selected) {
    if (!this.gameActive || this.answered) return;
    this.answered = true;
    const isCorrect = selected === this.currentWord;
    if (isCorrect) { this.score += 10; this.correctAnswers++; this.streak++; this.showFeedback('<i class="fas fa-check"></i> Correct! Well done!', 'correct'); }
    else { this.streak = 0; this.showFeedback(`<i class="fas fa-times"></i> Incorrect. The correct pronunciation was option "${this.currentWord}"`, 'incorrect'); }
    this.updateStats();
    if (this.mode === 'listen-spell') {
      this.nextWordBtn.style.display = 'inline-block';
      this.gameOptions.querySelectorAll('.game-option').forEach(opt => {
        opt.onclick = null; opt.classList.add('disabled');
        if (opt.textContent === this.currentWord) opt.classList.add('correct');
        else if (opt.textContent === selected) opt.classList.add('incorrect');
      });
    } else {
      this.nextWordBtn.style.display = 'inline-block';
      if (this.submitBtn) this.submitBtn.style.display = 'none';
      this.gameOptions.querySelectorAll('.game-option').forEach(opt => {
        opt.onclick = null; opt.classList.add('disabled');
        const btn = opt.querySelector('.option-play-btn');
        if (btn) btn.onclick = null;
        if (opt.dataset.word === this.currentWord) opt.classList.add('correct');
        else if (opt.dataset.word === selected) opt.classList.add('incorrect');
      });
    }
  }
  endGame() {
    this.gameActive = false; this.showFeedback(`E nyã tá! O nã́: ${this.score}/100`, 'info');
    this.nextWordBtn.style.display = 'none';
    if (this.submitBtn) this.submitBtn.style.display = 'none';
    showToast(`E nyã tá! O nã́ ${this.score}/100`, 'success');
    recordGameSession('pronunciation', this.score, this.totalRounds, this.correctAnswers || 0);
  }
  updateStats() {
    if (this.gameScore) this.gameScore.textContent = this.score;
    if (this.gameStreak) this.gameStreak.textContent = this.streak;
    if (this.gameRound) this.gameRound.textContent = `${this.currentRound}/${this.totalRounds}`;
  }
  showFeedback(msg, type) { if (this.gameFeedback) { this.gameFeedback.innerHTML = msg; this.gameFeedback.className = `game-feedback feedback-${type}`; } }
  clearFeedback() {
    if (this.gameFeedback) {
      if (this.mode === 'listen-spell') {
        this.gameFeedback.textContent = 'Listen to the word and select the correct spelling';
      } else {
        this.gameFeedback.textContent = 'Click an option to hear its pronunciation, then click Submit Answer';
      }
      this.gameFeedback.className = 'game-feedback';
    }
  }
}

function onPronGameModeChange() {
  const mode = document.getElementById('pron-game-mode-select').value;
  if (window.pronunciationGame) {
    window.pronunciationGame.mode = mode;
    window.pronunciationGame.startNewGame();
  }
}

// ============================================================
// SYNONYMS GAME
// ============================================================
class DangmeSynonymsGame {
  constructor() {
    this.targetWord = null; this.correctAnswer = null; this.options = []; this.score = 0; this.correctAnswers = 0; this.streak = 0;
    this.currentRound = 0; this.totalRounds = 10; this.gameActive = false; this.answered = false;
    this.wordDisplay = document.getElementById('synonym-target-word');
    this.optionsContainer = document.getElementById('synonyms-options');
    this.feedbackElement = document.getElementById('synonyms-feedback');
    this.scoreElement = document.getElementById('synonyms-score');
    this.streakElement = document.getElementById('synonyms-streak');
    this.roundElement = document.getElementById('synonyms-round');
    this.nextBtn = document.getElementById('next-synonym-btn');
    this.newGameBtn = document.getElementById('new-synonyms-game-btn');
    if (this.nextBtn) this.nextBtn.addEventListener('click', () => this.nextQuestion());
    if (this.newGameBtn) this.newGameBtn.addEventListener('click', () => this.startNewGame());
  }
  startNewGame() { this.score = 0; this.streak = 0; this.currentRound = 0; this.gameActive = true; this.updateStats(); this.nextQuestion(); this.newGameBtn.style.display = 'none'; showToast('New synonyms game started!', 'success'); }
  async nextQuestion() {
    if (this.currentRound >= this.totalRounds) { this.endGame(); return; }
    this.currentRound++; this.updateStats(); this.clearFeedback(); this.nextBtn.style.display = 'none';
    try { const response = await fetch('/api/game/synonyms/question'); const data = await response.json(); if (data.success) { this.targetWord = data.word; this.correctAnswer = data.correct_answer; this.options = data.options; this.displayQuestion(); } this.answered = false; } 
    catch (e) { console.error(e); }
  }
  displayQuestion() {
    this.wordDisplay.textContent = this.targetWord; this.optionsContainer.innerHTML = '';
    this.options.forEach(opt => { const btn = document.createElement('button'); btn.className = 'game-option'; btn.textContent = opt; btn.onclick = () => this.checkAnswer(opt); this.optionsContainer.appendChild(btn); });
  }
  checkAnswer(selected) {
    if (!this.gameActive || this.answered) return;
    this.answered = true;
    const isCorrect = selected === this.correctAnswer;
    if (isCorrect) { this.score += 10; this.correctAnswers++; this.streak++; this.showFeedback('<i class="fas fa-check"></i> Correct!', 'correct'); }
    else { this.streak = 0; this.showFeedback(`<i class="fas fa-times"></i> Incorrect. It was: ${this.correctAnswer}`, 'incorrect'); }
    this.updateStats(); this.nextBtn.style.display = 'inline-block';
    this.optionsContainer.querySelectorAll('.game-option').forEach(btn => { btn.onclick = null; btn.classList.add('disabled'); if (btn.textContent === this.correctAnswer) btn.classList.add('correct'); else if (btn.textContent === selected) btn.classList.add('incorrect'); });
  }
  endGame() { this.gameActive = false; this.showFeedback(`Game Over! Score: ${this.score}`, 'info'); this.newGameBtn.style.display = 'inline-block'; this.nextBtn.style.display = 'none'; showToast(`Game Over! You scored ${this.score}`, 'success'); recordGameSession('synonyms', this.score, this.totalRounds, this.correctAnswers || 0); }
  updateStats() { if (this.scoreElement) this.scoreElement.textContent = this.score; if (this.streakElement) this.streakElement.textContent = this.streak; if (this.roundElement) this.roundElement.textContent = `${this.currentRound}/${this.totalRounds}`; }
  showFeedback(msg, type) { this.feedbackElement.innerHTML = msg; this.feedbackElement.className = `game-feedback feedback-${type}`; }
  clearFeedback() { this.feedbackElement.textContent = 'Select the correct synonym'; this.feedbackElement.className = 'game-feedback'; }
}

// ============================================================
// MENTION GAME
// ============================================================
class DangmeMentionGame {
  constructor() {
    this.currentWord = null; this.score = 0; this.currentRound = 0; this.totalRounds = 10;
    this.isRecording = false; this.mediaRecorder = null; this.audioChunks = [];
    this.audioContext = null; this.analyser = null; this.animationId = null;
    this.wordDisplay = document.getElementById('mention-target-word');
    this.scoreElement = document.getElementById('mention-score');
    this.roundElement = document.getElementById('mention-round');
    this.feedbackElement = document.getElementById('mention-feedback');
    this.recordBtn = document.getElementById('record-btn');
    this.statusText = document.getElementById('recording-status');
    this.pulse = document.getElementById('recording-pulse');
    this.visualizerContainer = document.getElementById('visualizer-container');
    this.canvas = document.getElementById('mention-visualizer');
    this.nextBtn = document.getElementById('next-mention-btn');
    this.newGameBtn = document.getElementById('new-mention-game-btn');
    if (this.recordBtn) this.recordBtn.addEventListener('click', () => this.toggleRecording());
    if (this.nextBtn) this.nextBtn.addEventListener('click', () => this.nextQuestion());
    if (this.newGameBtn) this.newGameBtn.addEventListener('click', () => this.startNewGame());
  }
  startNewGame() { this.score = 0; this.currentRound = 0; this.updateStats(); this.nextQuestion(); this.newGameBtn.style.display = 'none'; showToast('New mention game started!', 'success'); }
  async nextQuestion() {
    if (this.currentRound >= this.totalRounds) { this.endGame(); return; }
    this.currentRound++; this.updateStats(); this.clearFeedback(); this.nextBtn.style.display = 'none';
    try { const response = await fetch('/api/game/mention/question'); const data = await response.json(); if (data.success) { this.currentWord = data.word; this.wordDisplay.textContent = this.currentWord; } } 
    catch (e) { console.error(e); }
  }
  async playTargetAudio() { if (!this.currentWord) return; const audio = new Audio(`/static/audio_files/${this.currentWord}.wav`); audio.play().catch(e => console.error(e)); }
  async toggleRecording() { if (this.isRecording) this.stopRecording(); else await this.startRecording(); }
  async startRecording() {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { this.showFeedback('Microphone access not available.', 'incorrect'); return; }
      if (!window.isSecureContext) { this.showFeedback('Secure connection required for microphone.', 'incorrect'); return; }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (typeof MediaRecorder === 'undefined') { throw new Error('MediaRecorderNotSupported'); }
      let mimeType = ''; const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4']; for (const type of types) { if (MediaRecorder.isTypeSupported(type)) { mimeType = type; break; } }
      this.mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : {});
      this.audioChunks = [];
      this.mediaRecorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) this.audioChunks.push(e.data); };
      this.mediaRecorder.onstop = () => { const audioBlob = new Blob(this.audioChunks, { type: mimeType || 'audio/wav' }); this.sendAudioForComparison(audioBlob); stream.getTracks().forEach(track => track.stop()); };
      this.mediaRecorder.start(); this.isRecording = true; this.updateUI(true); this.startVisualizer(stream);
    } catch (err) { console.error(err); this.showFeedback('Microphone error. Please try again.', 'incorrect'); this.isRecording = false; this.updateUI(false); }
  }
  stopRecording() { if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') this.mediaRecorder.stop(); this.isRecording = false; this.updateUI(false); this.stopVisualizer(); }
  updateUI(isRecording) { if (this.pulse) this.pulse.style.display = isRecording ? 'block' : 'none'; if (this.statusText) this.statusText.textContent = isRecording ? 'Recording...' : 'Click to start recording'; if (this.visualizerContainer) this.visualizerContainer.style.display = isRecording ? 'block' : 'none'; if (this.recordBtn) { this.recordBtn.classList.toggle('btn-danger', !isRecording); this.recordBtn.classList.toggle('btn-secondary', isRecording); } }
  startVisualizer(stream) {
    try { this.audioContext = new (window.AudioContext || window.webkitAudioContext)(); if (this.audioContext.state === 'suspended') this.audioContext.resume(); const src = this.audioContext.createMediaStreamSource(stream); this.analyser = this.audioContext.createAnalyser(); src.connect(this.analyser); this.analyser.fftSize = 256; const bufferLength = this.analyser.frequencyBinCount; const dataArray = new Uint8Array(bufferLength); const ctx = this.canvas.getContext('2d'); const draw = () => { if (!this.isRecording) return; this.animationId = requestAnimationFrame(draw); this.analyser.getByteFrequencyData(dataArray); ctx.fillStyle = '#f8f9fa'; ctx.fillRect(0, 0, this.canvas.width, this.canvas.height); const barWidth = (this.canvas.width / bufferLength) * 2.5; let barHeight; let x = 0; for (let i = 0; i < bufferLength; i++) { barHeight = dataArray[i] / 2; ctx.fillStyle = '#3498db'; ctx.fillRect(x, this.canvas.height - barHeight, barWidth, barHeight); x += barWidth + 1; } }; draw(); } 
    catch (err) { console.error('Visualizer failed:', err); }
  }
  stopVisualizer() { if (this.animationId) cancelAnimationFrame(this.animationId); if (this.audioContext) this.audioContext.close(); }
  async sendAudioForComparison(blob) { const reader = new FileReader(); reader.readAsDataURL(blob); reader.onloadend = async () => { const base64Audio = reader.result; this.statusText.textContent = 'Analyzing...'; try { const response = await fetch('/api/game/mention/compare', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ word: this.currentWord, audio: base64Audio }) }); const result = await response.json(); this.displayResult(result); } catch (e) { console.error(e); } }; }
  displayResult(res) { this.statusText.textContent = 'Click to start recording'; if (res.is_correct) { this.score += Math.round(res.accuracy_score); this.showFeedback(`<i class="fas fa-check-circle"></i> Correct! Accuracy: ${res.accuracy_score}%`, 'correct'); showToast(`<i class="fas fa-check-circle"></i> Correct! Accuracy: ${res.accuracy_score}%`, 'success'); } else { this.showFeedback(`<i class="fas fa-times-circle"></i> Incorrect. ${res.pitch_feedback}`, 'incorrect'); showToast(`<i class="fas fa-times-circle"></i> ${res.pitch_feedback}`, 'error'); } this.updateStats(); this.nextBtn.style.display = 'inline-block'; }
  endGame() { this.wordDisplay.textContent = 'Game Over!'; this.showFeedback(`Final Score: ${this.score}`, 'correct'); this.newGameBtn.style.display = 'inline-block'; this.nextBtn.style.display = 'none'; showToast(`Game Over! You scored ${this.score}`, 'success'); recordGameSession('mention', this.score, this.totalRounds, 0); }
  updateStats() { this.scoreElement.textContent = this.score; this.roundElement.textContent = `${this.currentRound}/${this.totalRounds}`; }
  showFeedback(msg, type) { this.feedbackElement.innerHTML = msg; this.feedbackElement.style.color = type === 'correct' ? '#27ae60' : '#e74c3c'; }
  clearFeedback() { this.feedbackElement.textContent = 'Listen and repeat the word above...'; this.feedbackElement.style.color = '#666'; }
}

// ============================================================
// PICTURE GAME
// ============================================================
class DangmePictureGame {
  constructor() {
    this.currentQuestion = null; this.mode = 'p2w'; this.score = 0; this.correctAnswers = 0; this.streak = 0; this.currentRound = 0; this.totalRounds = 10; this.gameActive = false; this.answered = false;
    this.selectedCategories = [];
    this.seenKeys = [];
    this.categoryCache = null;
    this.roundElement = document.getElementById('picture-round');
    this.scoreElement = document.getElementById('picture-score');
    this.streakElement = document.getElementById('picture-streak');
    this.loadingIndicator = document.getElementById('picture-loading');
    this.gameImage = document.getElementById('picture-game-image');
    this.placeholder = document.getElementById('picture-placeholder');
    this.placeholderEnglish = document.getElementById('picture-placeholder-english');
    this.placeholderDangme = document.getElementById('picture-placeholder-dangme');
    this.wordPrompt = document.getElementById('picture-word-prompt');
    this.wordPromptText = document.getElementById('picture-word-prompt-text');
    this.wordPromptSpeak = document.getElementById('picture-word-prompt-speak');
    this.modeLabel = document.getElementById('picture-mode-label');
    this.categoryTag = document.getElementById('picture-category-tag');
    this.optionsContainer = document.getElementById('picture-options');
    this.feedbackElement = document.getElementById('picture-feedback');
    this.nextBtn = document.getElementById('next-picture-btn');
    this.newGameBtn = document.getElementById('new-picture-game-btn');
    this.catToggle = document.getElementById('picture-cat-toggle');
    this.catModal = document.getElementById('picture-cat-modal');
    this.catList = document.getElementById('picture-cat-list');
    this.catRandom = document.getElementById('picture-cat-random');
    this.catClose = document.getElementById('picture-cat-close');
    this.catDone = document.getElementById('picture-cat-done');
    this.hintBtn = document.getElementById('picture-hint-btn');
    this.hintBanner = document.getElementById('picture-hint-banner');
    if (this.nextBtn) this.nextBtn.addEventListener('click', () => this.nextQuestion());
    if (this.newGameBtn) this.newGameBtn.addEventListener('click', () => this.startNewGame());
    if (this.wordPromptSpeak) this.wordPromptSpeak.addEventListener('click', () => this.playWordAudio());
    if (this.hintBtn) this.hintBtn.addEventListener('click', () => this.requestHint());
    if (this.catToggle) this.catToggle.addEventListener('click', () => this.openCatModal());
    if (this.catClose) this.catClose.addEventListener('click', () => this.closeCatModal());
    if (this.catDone) this.catDone.addEventListener('click', () => this.closeCatModal());
    if (this.catRandom) this.catRandom.addEventListener('change', () => {
      if (this.catRandom.checked) { this.selectedCategories = []; this.syncCatModal(); }
    });
    if (this.catModal) this.catModal.addEventListener('click', (e) => { if (e.target === this.catModal) this.closeCatModal(); });
  }
  startNewGame() { this.score = 0; this.streak = 0; this.currentRound = 0; this.gameActive = true; this.seenKeys = []; this.updateStats(); this.loadCategories(); this.nextQuestion(); this.newGameBtn.style.display = 'none'; showToast('New picture game started!', 'success'); }
  async loadCategories() {
    if (!this.catList) return;
    if (!this.categoryCache) {
      try {
        const response = await fetch('/api/picture-game/categories');
        const data = await response.json();
        this.categoryCache = (data.success && data.categories) ? data.categories : [];
      } catch (e) { console.error(e); this.categoryCache = []; }
    }
    this.catList.innerHTML = '';
    this.categoryCache.forEach(cat => {
      const row = document.createElement('label');
      row.className = 'picture-cat-row';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = this.selectedCategories.includes(cat.key);
      cb.addEventListener('change', () => {
        const idx = this.selectedCategories.indexOf(cat.key);
        if (cb.checked) { if (idx < 0) this.selectedCategories.push(cat.key); this.catRandom.checked = false; }
        else if (idx >= 0) this.selectedCategories.splice(idx, 1);
        this.updateCatToggle();
      });
      const name = document.createElement('span');
      name.className = 'picture-cat-row-name';
      name.textContent = cat.label;
      row.appendChild(cb); row.appendChild(name);
      this.catList.appendChild(row);
    });
    this.syncCatModal();
    this.updateCatToggle();
  }
  openCatModal() { if (this.catModal) { this.syncCatModal(); this.catModal.style.display = 'flex'; } }
  closeCatModal() { if (this.catModal) this.catModal.style.display = 'none'; }
  syncCatModal() {
    if (!this.catRandom) return;
    this.catRandom.checked = this.selectedCategories.length === 0;
    if (this.catList) {
      this.catList.querySelectorAll('input[type=checkbox]').forEach((cb, i) => {
        const cat = this.categoryCache && this.categoryCache[i];
        if (cat) cb.checked = this.selectedCategories.includes(cat.key);
      });
    }
  }
  updateCatToggle() {
    if (!this.catToggle) return;
    if (this.selectedCategories.length === 0) {
      this.catToggle.textContent = 'Random categories';
      this.catToggle.title = 'Choose categories';
      this.catToggle.classList.remove('has-picks');
    } else {
      const cats = this.categoryCache.filter(c => this.selectedCategories.includes(c.key));
      const shown = cats.slice(0, 2).map(c => c.label).join(' · ');
      const more = cats.length > 2 ? ` +${cats.length - 2} more` : '';
      this.catToggle.textContent = `${shown}${more}`;
      this.catToggle.title = cats.map(c => c.label).join(', ');
      this.catToggle.classList.add('has-picks');
    }
  }
  async nextQuestion() {
    if (this.currentRound >= this.totalRounds) { this.endGame(); return; }
    this.currentRound++; this.updateStats(); this.clearFeedback(); this.nextBtn.style.display = 'none';
    this.answered = false;
    this.loadingIndicator.style.display = 'block'; this.gameImage.style.display = 'none'; this.placeholder.style.display = 'none'; this.optionsContainer.innerHTML = '';
    if (this.wordPrompt) this.wordPrompt.style.display = 'none';
    if (this.hintBtn) { this.hintBtn.disabled = false; this.hintBtn.classList.remove('used'); this.hintBtn.innerHTML = '<i class="fas fa-lightbulb"></i> Hint'; }
    if (this.hintBanner) { this.hintBanner.className = 'hint-banner'; this.hintBanner.innerHTML = ''; }
    try {
      const response = await fetch('/api/picture-game/question', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'p2w', categories: this.selectedCategories.length ? this.selectedCategories : 'all', exclude: this.seenKeys.slice(-200) })
      });
      const data = await response.json();
      if (data.success && data.question && data.question.success) { this.currentQuestion = data.question; this.mode = data.question.mode || 'p2w'; if (data.question.exclude_key) this.seenKeys.push(data.question.exclude_key); if (data.question.distractor_keys) this.seenKeys.push(...data.question.distractor_keys); this.displayQuestion(); } else { throw new Error('Bad question payload'); }
    }
    catch (e) { console.error(e); this.showFeedback('Could not load question. Please try again.', 'incorrect'); this.newGameBtn.style.display = 'inline-block'; }
  }
  displayQuestion() {
    const q = this.currentQuestion;
    if (this.modeLabel) this.modeLabel.textContent = q.mode === 'w2p' ? 'Which picture shows this word?' : 'What is this called in Dangme?';
    this.categoryTag.textContent = (q.category || 'dangme').toUpperCase();
    this.optionsContainer.innerHTML = '';
    if (q.mode === 'w2p') {
      this.loadingIndicator.style.display = 'none';
      if (this.wordPrompt) this.wordPrompt.style.display = 'block';
      if (this.wordPromptText) this.wordPromptText.textContent = q.dangme;
      q.options.forEach(opt => {
        const btn = document.createElement('button'); btn.className = 'picture-img-option'; btn.dataset.dangme = opt.dangme;
        const img = document.createElement('img'); img.src = opt.image_url; img.alt = opt.english;
        const label = document.createElement('span'); label.textContent = opt.dangme;
        btn.appendChild(img); btn.appendChild(label);
        btn.onclick = () => this.checkAnswer(opt);
        this.optionsContainer.appendChild(btn);
      });
    } else {
      this.gameImage.src = q.image_url;
      this.gameImage.onload = () => { this.loadingIndicator.style.display = 'none'; this.gameImage.style.display = 'block'; };
      this.gameImage.onerror = () => { this.loadingIndicator.style.display = 'none'; this.placeholder.style.display = 'block'; this.placeholderEnglish.textContent = q.english; this.placeholderDangme.textContent = q.dangme; };
      q.options.forEach(opt => { const btn = document.createElement('button'); btn.className = 'game-option'; btn.textContent = opt; btn.onclick = () => this.checkAnswer(opt); this.optionsContainer.appendChild(btn); });
    }
  }
  async playWordAudio() {
    if (!this.currentQuestion) return;
    try { const response = await fetch('/api/game/pronounce', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ word: this.currentQuestion.dangme }) });
      if (response.ok) { const blob = await response.blob(); const audio = new Audio(URL.createObjectURL(blob)); audio.play(); } }
    catch (e) { console.error(e); }
  }
  async requestHint() {
    const q = this.currentQuestion;
    const btn = this.hintBtn, banner = this.hintBanner;
    if (!q || !btn || !banner || this.answered) return;
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Loading...';
    const resetStyle = () => { banner.style.background = ''; banner.style.borderColor = ''; banner.style.color = ''; };
    try {
      const response = await fetch('/api/picture-game/hint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dangme: q.dangme, english: q.english })
      });
      const d = await response.json();
      resetStyle();
      if (d.success) {
        banner.className = 'hint-banner show';
        const text = q.mode === 'w2p'
          ? `This word means <strong>"${d.english}"</strong> in English.`
          : `This is called <strong>"${d.english}"</strong> in English.`;
        banner.innerHTML = `<span class="hint-label"><i class="fas fa-lightbulb"></i> Hint:</span> ${text}`;
      } else {
        banner.className = 'hint-banner show';
        banner.style.background = '#fdecea';
        banner.style.borderColor = '#e74c3c';
        banner.style.color = '#922b21';
        banner.innerHTML = `<span class="hint-label">Oops:</span> ${d.error || 'Could not get hint'}`;
      }
    } catch (e) {
      console.error(e);
      resetStyle();
      banner.className = 'hint-banner show';
      banner.style.background = '#fdecea';
      banner.style.borderColor = '#e74c3c';
      banner.style.color = '#922b21';
      banner.innerHTML = `<span class="hint-label">Error:</span> Failed to load hint`;
    }
    btn.disabled = false;
    btn.innerHTML = '<i class="fas fa-lightbulb"></i> Hint';
  }
  checkAnswer(selected) {
    if (!this.gameActive || this.answered) return;
    this.answered = true;
    const answerWord = typeof selected === 'string' ? selected : (selected && selected.dangme);
    const isCorrect = answerWord === this.currentQuestion.dangme;
    if (isCorrect) { this.score += 10; this.correctAnswers++; this.streak++; this.showFeedback('<i class="fas fa-check"></i> Correct!', 'correct'); }
    else { this.streak = 0; this.showFeedback(`<i class="fas fa-times"></i> Incorrect. It was: ${this.currentQuestion.dangme}`, 'incorrect'); }
    this.updateStats(); this.nextBtn.style.display = 'inline-block';
    const isImg = typeof selected !== 'string';
    this.optionsContainer.querySelectorAll(isImg ? '.picture-img-option' : '.game-option').forEach(btn => {
      btn.onclick = null; btn.classList.add('disabled');
      const btnWord = isImg ? btn.dataset.dangme : btn.textContent;
      if (btnWord === this.currentQuestion.dangme) btn.classList.add('correct');
      else if (btnWord === answerWord) btn.classList.add('incorrect');
    });
  }
  endGame() { this.gameActive = false; this.showFeedback(`Game Over! Score: ${this.score}`, 'info'); this.newGameBtn.style.display = 'inline-block'; this.nextBtn.style.display = 'none'; showToast(`Game Over! You scored ${this.score}`, 'success'); recordGameSession('picture', this.score, this.totalRounds, this.correctAnswers || 0); }
  updateStats() { this.scoreElement.textContent = this.score; this.streakElement.textContent = this.streak; this.roundElement.textContent = `${this.currentRound}/${this.totalRounds}`; }
  showFeedback(msg, type) { this.feedbackElement.innerHTML = msg; this.feedbackElement.className = `game-feedback feedback-${type}`; }
  clearFeedback() { this.feedbackElement.textContent = 'Select the correct answer'; this.feedbackElement.className = 'game-feedback'; }
}

// ============================================================
// WORD SCRAMBLE GAME
// ============================================================
class WordScrambleGame {
  constructor() {
    this.score = 0; this.correctAnswers = 0; this.streak = 0; this.currentRound = 0; this.totalRounds = 10; this.gameActive = false; this.answered = false;
    this.currentQuestion = null;
    this.roundEl = document.getElementById('scramble-round');
    this.scoreEl = document.getElementById('scramble-score');
    this.streakEl = document.getElementById('scramble-streak');
    this.wordEl = document.getElementById('scramble-word');
    this.hintEl = document.getElementById('scramble-hint');
    this.optionsEl = document.getElementById('scramble-options');
    this.feedbackEl = document.getElementById('scramble-feedback');
    this.nextBtn = document.getElementById('next-scramble-btn');
    if (this.nextBtn) this.nextBtn.addEventListener('click', () => this.nextQuestion());
  }
  startNewGame() { this.score = 0; this.streak = 0; this.currentRound = 0; this.gameActive = true; this.updateStats(); this.nextQuestion(); }
  async nextQuestion() {
    if (this.currentRound >= this.totalRounds) { this.endGame(); return; }
    this.currentRound++; this.updateStats(); this.clearFeedback(); this.nextBtn.style.display = 'none'; this.answered = false;
    try { const r = await fetch('/api/scramble/question'); const d = await r.json(); if (d.success) { this.currentQuestion = d; this.displayQuestion(); } } catch(e) { console.error(e); }
  }
  displayQuestion() {
    const q = this.currentQuestion;
    this.wordEl.textContent = q.scrambled;
    this.hintEl.innerHTML = q.english ? `<em>Hint: ${q.english}</em>` : '';
    this.optionsEl.innerHTML = '';
    q.options.forEach(opt => {
      const btn = document.createElement('button'); btn.className = 'game-option'; btn.textContent = opt;
      btn.onclick = () => this.checkAnswer(opt); this.optionsEl.appendChild(btn);
    });
  }
  async checkAnswer(selected) {
    if (!this.gameActive || this.answered) return; this.answered = true;
    const r = await fetch('/api/scramble/check', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({answer:selected, correct_answer:this.currentQuestion.correct_answer}) });
    const d = await r.json();
    if (d.is_correct) { this.score += 10; this.correctAnswers++; this.streak++; this.showFeedback('<i class="fas fa-check"></i> Correct!', 'correct'); }
    else { this.streak = 0; this.showFeedback(`<i class="fas fa-times"></i> Incorrect. The word is: ${this.currentQuestion.correct_answer}`, 'incorrect'); }
    this.updateStats(); this.nextBtn.style.display = 'inline-block';
    this.optionsEl.querySelectorAll('.game-option').forEach(btn => { btn.onclick = null; btn.classList.add('disabled'); if (btn.textContent === this.currentQuestion.correct_answer) btn.classList.add('correct'); else if (btn.textContent === selected) btn.classList.add('incorrect'); });
  }
  endGame() { this.gameActive = false; this.showFeedback(`Game Over! Score: ${this.score}`, 'info'); this.nextBtn.style.display = 'none'; showToast(`Scramble: ${this.score} points!`, 'success'); recordGameSession('word-scramble', this.score, this.totalRounds, this.correctAnswers || 0); }
  updateStats() { if(this.scoreEl) this.scoreEl.textContent = this.score; if(this.streakEl) this.streakEl.textContent = this.streak; if(this.roundEl) this.roundEl.textContent = `${this.currentRound}/${this.totalRounds}`; }
  showFeedback(msg, t) { this.feedbackEl.innerHTML = msg; this.feedbackEl.className = `game-feedback feedback-${t}`; }
  clearFeedback() { this.feedbackEl.textContent = 'Unscramble the word above'; this.feedbackEl.className = 'game-feedback'; }
}

// ============================================================
// SENTENCE BUILDER GAME
// ============================================================
class SentenceBuilderGame {
  constructor() {
    this.score = 0; this.correctAnswers = 0; this.currentRound = 0; this.totalRounds = 10; this.gameActive = false; this.answered = false;
    this.currentQuestion = null; this.selectedWords = [];
    this.roundEl = document.getElementById('sentence-round');
    this.scoreEl = document.getElementById('sentence-score');
    this.hintEl = document.getElementById('sentence-english-hint');
    this.wordsEl = document.getElementById('sentence-words');
    this.answerEl = document.getElementById('sentence-answer-area');
    this.feedbackEl = document.getElementById('sentence-feedback');
    this.nextBtn = document.getElementById('next-sentence-btn');
    if (this.nextBtn) this.nextBtn.addEventListener('click', () => this.nextQuestion());
  }
  startNewGame() { this.score = 0; this.currentRound = 0; this.gameActive = true; this.updateStats(); this.nextQuestion(); }
  async nextQuestion() {
    if (this.currentRound >= this.totalRounds) { this.endGame(); return; }
    this.currentRound++; this.updateStats(); this.clearFeedback(); this.nextBtn.style.display = 'none'; this.answered = false; this.selectedWords = [];
    try { const r = await fetch('/api/sentence/question'); const d = await r.json(); if (d.success) { this.currentQuestion = d; this.displayQuestion(); } } catch(e) { console.error(e); }
  }
  displayQuestion() {
    const q = this.currentQuestion;
    this.hintEl.innerHTML = q.english ? `<strong>Meaning:</strong> ${q.english}` : '';
    this.wordsEl.innerHTML = '';
    this.answerEl.innerHTML = '<div style="color:#999;font-style:italic;">Click words to build the sentence...</div>';
    q.scrambled_words.forEach((w, i) => {
      const btn = document.createElement('button'); btn.className = 'btn btn-outline-primary'; btn.textContent = w;
      btn.style.margin = '4px'; btn.dataset.word = w; btn.dataset.idx = i;
      btn.onclick = () => this.selectWord(btn);
      this.wordsEl.appendChild(btn);
    });
  }
  selectWord(btn) {
    if (this.answered) return;
    this.selectedWords.push(btn.dataset.word);
    btn.style.display = 'none';
    this.renderAnswerArea();
  }
  renderAnswerArea() {
    this.answerEl.innerHTML = '';
    this.selectedWords.forEach((w, i) => {
      const span = document.createElement('span'); span.className = 'badge bg-primary'; span.style.fontSize = '1rem'; span.style.padding = '6px 10px'; span.style.margin = '3px';
      span.textContent = w;
      span.onclick = () => { this.selectedWords.splice(i, 1); this.renderAnswerArea(); this.showWordButtons(); };
      this.answerEl.appendChild(span);
    });
  }
  showWordButtons() {
    this.wordsEl.querySelectorAll('.btn-outline-primary').forEach(btn => {
      if (!this.selectedWords.includes(btn.dataset.word)) btn.style.display = 'inline-block';
    });
  }
  clearAnswer() {
    if (this.answered) return;
    this.selectedWords = []; this.renderAnswerArea();
    this.wordsEl.querySelectorAll('.btn-outline-primary').forEach(btn => btn.style.display = 'inline-block');
  }
  async submitAnswer() {
    if (this.answered) return; const answer = this.selectedWords.join(' '); this.answered = true;
    const r = await fetch('/api/sentence/check', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({answer, correct_answer:this.currentQuestion.correct_answer}) });
    const d = await r.json();
    if (d.is_correct) { this.score += 15; this.correctAnswers++; this.showFeedback('<i class="fas fa-check"></i> Correct! Well constructed!', 'correct'); }
    else { this.showFeedback(`<i class="fas fa-times"></i> Incorrect. The sentence is: ${this.currentQuestion.correct_answer}`, 'incorrect'); }
    this.updateStats(); this.nextBtn.style.display = 'inline-block';
  }
  endGame() { this.gameActive = false; this.showFeedback(`Game Over! Score: ${this.score}`, 'info'); this.nextBtn.style.display = 'none'; showToast(`Sentence Builder: ${this.score} points!`, 'success'); recordGameSession('sentence-builder', this.score, this.totalRounds, this.correctAnswers || 0); }
  updateStats() { if(this.scoreEl) this.scoreEl.textContent = this.score; if(this.roundEl) this.roundEl.textContent = `${this.currentRound}/${this.totalRounds}`; }
  showFeedback(msg, t) { this.feedbackEl.innerHTML = msg; this.feedbackEl.className = `game-feedback feedback-${t}`; }
  clearFeedback() { this.feedbackEl.textContent = 'Select words in the correct order'; this.feedbackEl.className = 'game-feedback'; }
}

// ============================================================
// FILL IN THE BLANK GAME
// ============================================================
class FillBlankGame {
  constructor() {
    this.score = 0; this.correctAnswers = 0; this.currentRound = 0; this.totalRounds = 10; this.gameActive = false; this.answered = false;
    this.currentQuestion = null;
    this.roundEl = document.getElementById('fillblank-round');
    this.scoreEl = document.getElementById('fillblank-score');
    this.sentenceEl = document.getElementById('fillblank-sentence');
    this.englishEl = document.getElementById('fillblank-english');
    this.optionsEl = document.getElementById('fillblank-options');
    this.feedbackEl = document.getElementById('fillblank-feedback');
    this.nextBtn = document.getElementById('next-fillblank-btn');
    if (this.nextBtn) this.nextBtn.addEventListener('click', () => this.nextQuestion());
  }
  startNewGame() { this.score = 0; this.currentRound = 0; this.gameActive = true; this.updateStats(); this.nextQuestion(); }
  async nextQuestion() {
    if (this.currentRound >= this.totalRounds) { this.endGame(); return; }
    this.currentRound++; this.updateStats(); this.clearFeedback(); this.nextBtn.style.display = 'none'; this.answered = false;
    try { const r = await fetch('/api/fillblank/question'); const d = await r.json(); if (d.success) { this.currentQuestion = d; this.displayQuestion(); } } catch(e) { console.error(e); }
  }
  displayQuestion() {
    const q = this.currentQuestion;
    this.sentenceEl.textContent = q.sentence;
    this.englishEl.innerHTML = q.english ? `<em>Meaning: ${q.english}</em>` : '';
    this.optionsEl.innerHTML = '';
    q.options.forEach(opt => {
      const btn = document.createElement('button'); btn.className = 'game-option'; btn.textContent = opt;
      btn.onclick = () => this.checkAnswer(opt); this.optionsEl.appendChild(btn);
    });
  }
  async checkAnswer(selected) {
    if (!this.gameActive || this.answered) return; this.answered = true;
    const r = await fetch('/api/fillblank/check', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({answer:selected, correct_answer:this.currentQuestion.correct_answer}) });
    const d = await r.json();
    if (d.is_correct) { this.score += 10; this.correctAnswers++; this.showFeedback('<i class="fas fa-check"></i> Correct!', 'correct'); }
    else { this.streak = 0; this.showFeedback(`<i class="fas fa-times"></i> The missing word is: ${this.currentQuestion.correct_answer}`, 'incorrect'); }
    this.updateStats(); this.nextBtn.style.display = 'inline-block';
    this.optionsEl.querySelectorAll('.game-option').forEach(btn => { btn.onclick = null; btn.classList.add('disabled'); if (btn.textContent === this.currentQuestion.correct_answer) btn.classList.add('correct'); else if (btn.textContent === selected) btn.classList.add('incorrect'); });
  }
  endGame() { this.gameActive = false; this.showFeedback(`Game Over! Score: ${this.score}`, 'info'); this.nextBtn.style.display = 'none'; showToast(`Fill Blank: ${this.score} points!`, 'success'); recordGameSession('fill-blank', this.score, this.totalRounds, this.correctAnswers || 0); }
  updateStats() { if(this.scoreEl) this.scoreEl.textContent = this.score; if(this.roundEl) this.roundEl.textContent = `${this.currentRound}/${this.totalRounds}`; }
  showFeedback(msg, t) { this.feedbackEl.innerHTML = msg; this.feedbackEl.className = `game-feedback feedback-${t}`; }
  clearFeedback() { this.feedbackEl.textContent = 'Select the missing word'; this.feedbackEl.className = 'game-feedback'; }
}

// ============================================================
// MINIMAL PAIRS GAME
// ============================================================
class MinimalPairsGame {
  constructor() {
    this.score = 0; this.correctAnswers = 0; this.currentRound = 0; this.totalRounds = 10; this.gameActive = false; this.answered = false;
    this.currentQuestion = null; this.currentAudio = null;
    this.roundEl = document.getElementById('mp-round');
    this.scoreEl = document.getElementById('mp-score');
    this.promptEl = document.getElementById('mp-prompt');
    this.optionsEl = document.getElementById('mp-options');
    this.feedbackEl = document.getElementById('mp-feedback');
    this.nextBtn = document.getElementById('next-mp-btn');
    if (this.nextBtn) this.nextBtn.addEventListener('click', () => this.nextQuestion());
  }
  startNewGame() { this.score = 0; this.currentRound = 0; this.gameActive = true; this.updateStats(); this.nextQuestion(); }
  async nextQuestion() {
    if (this.currentRound >= this.totalRounds) { this.endGame(); return; }
    this.currentRound++; this.updateStats(); this.clearFeedback(); this.nextBtn.style.display = 'none'; this.answered = false;
    try { const r = await fetch('/api/minimalpairs/question'); const d = await r.json(); if (d.success) { this.currentQuestion = d; this.displayQuestion(); } } catch(e) { console.error(e); }
  }
    displayQuestion() {
    const q = this.currentQuestion;
    this.promptEl.innerHTML = `<small>${q.description || 'Listen carefully and choose the correct word.'}</small>`;
    this.optionsEl.innerHTML = '';
    q.options.forEach(opt => {
      const btn = document.createElement('button'); btn.className = 'game-option'; btn.textContent = opt;
      btn.onclick = () => this.checkAnswer(opt); this.optionsEl.appendChild(btn);
    });
  }
  async playPromptAudio() {
    if (!this.currentQuestion) return;
    try { const r = await fetch('/api/game/pronounce', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({word:this.currentQuestion.prompt_word}) });
      if (r.ok) { const blob = await r.blob(); if (this.currentAudio) this.currentAudio.pause(); this.currentAudio = new Audio(URL.createObjectURL(blob)); this.currentAudio.play(); } }
    catch(e) { console.error(e); }
  }
  async checkAnswer(selected) {
    if (!this.gameActive || this.answered) return; this.answered = true;
    const r = await fetch('/api/minimalpairs/check', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({answer:selected, correct_answer:this.currentQuestion.correct_answer}) });
    const d = await r.json();
    if (d.is_correct) { this.score += 10; this.correctAnswers++; this.showFeedback('<i class="fas fa-check"></i> Correct!', 'correct'); }
    else { this.showFeedback(`<i class="fas fa-times"></i> The correct answer is: ${this.currentQuestion.correct_answer}`, 'incorrect'); }
    this.updateStats(); this.nextBtn.style.display = 'inline-block';
    this.optionsEl.querySelectorAll('.game-option').forEach(btn => { btn.onclick = null; btn.classList.add('disabled'); if (btn.textContent === this.currentQuestion.correct_answer) btn.classList.add('correct'); else if (btn.textContent === selected) btn.classList.add('incorrect'); });
  }
  endGame() { this.gameActive = false; this.showFeedback(`Game Over! Score: ${this.score}`, 'info'); this.nextBtn.style.display = 'none'; showToast(`Minimal Pairs: ${this.score} points!`, 'success'); recordGameSession('minimal-pairs', this.score, this.totalRounds, this.correctAnswers || 0); }
  updateStats() { if(this.scoreEl) this.scoreEl.textContent = this.score; if(this.roundEl) this.roundEl.textContent = `${this.currentRound}/${this.totalRounds}`; }
  showFeedback(msg, t) { this.feedbackEl.innerHTML = msg; this.feedbackEl.className = `game-feedback feedback-${t}`; }
  clearFeedback() { this.feedbackEl.textContent = 'Listen and choose the correct option'; this.feedbackEl.className = 'game-feedback'; }
}

// ============================================================
// TYPING GAME
// ============================================================
class TypingGame {
  constructor() {
    this.words = []; this.currentIndex = 0; this.score = 0; this.correctAnswers = 0; this.gameActive = false; this.timer = null; this.timeLeft = 30; this.totalWords = 0;
    this.wordEl = document.getElementById('typing-current-word');
    this.inputEl = document.getElementById('typing-input');
    this.timerEl = document.getElementById('typing-timer');
    this.scoreEl = document.getElementById('typing-score');
    this.wordsEl = document.getElementById('typing-words');
    this.feedbackEl = document.getElementById('typing-feedback');
    this.charPicker = document.getElementById('typing-char-picker');
    this.initCharPicker();
    if (this.inputEl) this.inputEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') this.checkWord(); });
  }
  initCharPicker() {
    if (!this.charPicker) return;
    DANGME_CHARS.forEach(ch => {
      const btn = document.createElement('button'); btn.className = 'crossword-char-btn'; btn.textContent = ch;
      btn.onclick = () => { if (this.inputEl) { this.inputEl.value += ch; this.inputEl.focus(); } };
      this.charPicker.appendChild(btn);
    });
  }
  startNewGame() {
    this.score = 0; this.currentIndex = 0; this.timeLeft = 30; this.gameActive = true;
    if (this.inputEl) { this.inputEl.value = ''; this.inputEl.disabled = false; this.inputEl.focus(); }
    this.loadWords();
  }
  async loadWords() {
    try { const r = await fetch('/api/typing/question?difficulty=medium'); const d = await r.json(); if (d.success) { this.words = d.words; this.totalWords = d.total_words; this.nextWord(); this.startTimer(); } } catch(e) { console.error(e); }
  }
  nextWord() {
    if (this.currentIndex >= this.words.length) { this.loadWords(); return; }
    this.wordEl.textContent = this.words[this.currentIndex];
    if (this.inputEl) this.inputEl.value = '';
    this.updateStats();
    this.clearFeedback();
  }
  startTimer() {
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => {
      this.timeLeft--;
      if (this.timerEl) this.timerEl.textContent = `${this.timeLeft}s`;
      if (this.timeLeft <= 0) { clearInterval(this.timer); this.timer = null; this.endGame(); }
    }, 1000);
  }
  async checkWord() {
    if (!this.gameActive || !this.inputEl) return;
    const typed = this.inputEl.value.trim();
    if (!typed) return;
    const current = this.words[this.currentIndex];
    if (typed.toLowerCase() === current.toLowerCase()) { this.score++; this.correctAnswers++; this.showFeedback('<i class="fas fa-check"></i> Correct!', 'correct'); this.currentIndex++; this.nextWord(); }
    else { this.showFeedback(`<i class="fas fa-times"></i> Expected "${current}", got "${typed}"`, 'incorrect'); }
    this.updateStats();
  }
  endGame() {
    this.gameActive = false; if (this.inputEl) this.inputEl.disabled = true;
    this.showFeedback(`Time's up! You typed ${this.score}/${this.totalWords} words correctly.`, 'info');
    showToast(`Typing: ${this.score}/${this.totalWords} words!`, 'success');
    recordGameSession('typing', this.score, this.totalWords, this.correctAnswers || 0);
  }
  updateStats() { if(this.scoreEl) this.scoreEl.textContent = this.score; if(this.wordsEl) this.wordsEl.textContent = `${this.currentIndex}/${this.totalWords}`; }
  showFeedback(msg, t) { this.feedbackEl.innerHTML = msg; this.feedbackEl.className = `game-feedback feedback-${t}`; }
  clearFeedback() { this.feedbackEl.textContent = 'Type the word and press Submit'; this.feedbackEl.className = 'game-feedback'; }
}

// ============================================================
// MEMORY MATCH GAME
// ============================================================
class MemoryMatchGame {
  constructor() {
    this.cards = []; this.flippedCards = []; this.matchedPairs = 0; this.totalPairs = 0; this.moves = 0; this.locked = false;
    this.correctAnswers = 0; this.gameActive = false;
    this.boardEl = document.getElementById('memory-board');
    this.matchedEl = document.getElementById('memory-matched');
    this.movesEl = document.getElementById('memory-moves');
    this.feedbackEl = document.getElementById('memory-feedback');
  }
  async startNewGame() {
    this.matchedPairs = 0; this.moves = 0; this.flippedCards = []; this.locked = false; this.gameActive = true;
    try {
      const r = await fetch('/api/memory/board?pairs=8'); const d = await r.json();
      if (d.success) { this.cards = d.cards; this.totalPairs = d.total_pairs; this.renderBoard(); }
    } catch(e) { console.error(e); }
    this.updateStats();
    this.clearFeedback();
  }
  renderBoard() {
    this.boardEl.innerHTML = '';
    this.boardEl.style.gridTemplateColumns = `repeat(4, 1fr)`;
    this.cards.forEach((card, idx) => {
      const div = document.createElement('div');
      div.className = 'game-option memory-card';
      div.dataset.idx = idx;
      div.style.minHeight = '80px'; div.style.display = 'flex'; div.style.alignItems = 'center'; div.style.justifyContent = 'center';
      div.style.fontSize = '0.9rem'; div.style.cursor = 'pointer';
      div.textContent = '?';
      div.onclick = () => this.flipCard(idx);
      this.boardEl.appendChild(div);
    });
  }
  flipCard(idx) {
    if (this.locked || this.flippedCards.length >= 2) return;
    if (this.flippedCards.includes(idx)) return;
    const cardEls = this.boardEl.querySelectorAll('.memory-card');
    const el = cardEls[idx];
    const card = this.cards[idx];
    el.textContent = card.content;
    el.style.background = '#fff';
    el.style.color = '#333';
    this.flippedCards.push(idx);
    if (this.flippedCards.length === 2) {
      this.moves++; this.updateStats();
      this.checkMatch();
    }
  }
  checkMatch() {
    this.locked = true;
    const idx1 = this.flippedCards[0], idx2 = this.flippedCards[1];
    const card1 = this.cards[idx1], card2 = this.cards[idx2];
    const cardEls = this.boardEl.querySelectorAll('.memory-card');
    if (card1.pair_id === card2.pair_id && idx1 !== idx2) {
      this.matchedPairs++;
      this.correctAnswers++;
      this.matchedEl.textContent = `${this.matchedPairs}/${this.totalPairs}`;
      cardEls[idx1].classList.add('correct'); cardEls[idx2].classList.add('correct');
      this.flippedCards = [];
      this.locked = false;
      this.showFeedback('<i class="fas fa-check"></i> Match found!', 'correct');
      if (this.matchedPairs >= this.totalPairs) {
        this.showFeedback(` You matched all ${this.totalPairs} pairs in ${this.moves} moves!`, 'info');
        showToast(`Memory Match complete! ${this.moves} moves`, 'success');
        recordGameSession('memory-match', this.matchedPairs, this.totalPairs, this.correctAnswers || 0);
      }
    } else {
      this.showFeedback('<i class="fas fa-times"></i> Not a match', 'incorrect');
      setTimeout(() => {
        cardEls[idx1].textContent = '?'; cardEls[idx1].style.background = ''; cardEls[idx1].style.color = '';
        cardEls[idx2].textContent = '?'; cardEls[idx2].style.background = ''; cardEls[idx2].style.color = '';
        this.flippedCards = []; this.locked = false;
        this.clearFeedback();
      }, 1000);
    }
  }
  updateStats() { if(this.matchedEl) this.matchedEl.textContent = `${this.matchedPairs}/${this.totalPairs}`; if(this.movesEl) this.movesEl.textContent = this.moves; }
  showFeedback(msg, t) { this.feedbackEl.innerHTML = msg; this.feedbackEl.className = `game-feedback feedback-${t}`; }
  clearFeedback() { this.feedbackEl.textContent = 'Flip two cards to find a match'; this.feedbackEl.className = 'game-feedback'; }
}

// ============================================================
// HANGMAN GAME
// ============================================================
class HangmanGame {
  constructor() {
    this.word = ''; this.display = ''; this.guessedLetters = []; this.wrongCount = 0; this.maxWrong = 6;
    this.score = 0; this.correctAnswers = 0; this.currentRound = 0; this.totalRounds = 5; this.gameActive = false;
    this.stages = ['','','','','','',''];
    this.roundEl = document.getElementById('hangman-round');
    this.scoreEl = document.getElementById('hangman-score');
    this.displayEl = document.getElementById('hangman-display');
    this.hintEl = document.getElementById('hangman-hint');
    this.guessedEl = document.getElementById('hangman-guessed');
    this.keyboardEl = document.getElementById('hangman-keyboard');
    this.drawingEl = document.getElementById('hangman-drawing');
    this.feedbackEl = document.getElementById('hangman-feedback');
    this.buildKeyboard();
    this.setStages();
  }
  setStages() {
    this.stages = [
      '', '\n  --------\n  |      |\n  |\n  |\n  |\n  |', '\n  --------\n  |      |\n  |      O\n  |\n  |\n  |',
      '\n  --------\n  |      |\n  |      O\n  |      |\n  |\n  |', '\n  --------\n  |      |\n  |      O\n  |     /|\n  |\n  |',
      '\n  --------\n  |      |\n  |      O\n  |     /|\\\n  |\n  |', '\n  --------\n  |      |\n  |      O\n  |     /|\\\n  |     /\n  |',
    ];
  }
  buildKeyboard() {
    if (!this.keyboardEl) return;
    this.keyboardEl.innerHTML = '';
    const letters = 'abcdefghijklmnopqrstuvwxyz' + DANGME_CHARS.map(c => c.toLowerCase()).join('');
    const seen = new Set();
    for (const ch of letters) {
      if (seen.has(ch)) continue; seen.add(ch);
      const btn = document.createElement('button'); btn.className = 'btn btn-sm btn-outline-secondary';
      btn.textContent = ch; btn.style.margin = '2px'; btn.style.minWidth = '32px';
      btn.onclick = () => this.guess(ch);
      btn.id = `hangman-key-${ch}`;
      this.keyboardEl.appendChild(btn);
    }
  }
  startNewGame() { this.score = 0; this.currentRound = 0; this.gameActive = true; this.nextRound(); }
  async nextRound() {
    if (this.currentRound >= this.totalRounds) { this.endGame(); return; }
    this.currentRound++; this.wrongCount = 0; this.guessedLetters = []; this.guessedEl.textContent = '';
    this.clearFeedback(); this.enableKeyboard(true);
    try { const r = await fetch('/api/hangman/question'); const d = await r.json(); if (d.success) { this.word = d.word; this.display = d.display; this.displayEl.textContent = this.display; this.hintEl.innerHTML = d.hint ? `<em>Hint: ${d.hint}</em>` : ''; } } catch(e) { console.error(e); }
    this.updateStats(); this.drawingEl.textContent = this.stages[0];
  }
  async guess(letter) {
    if (!this.gameActive || this.wrongCount >= this.maxWrong || this.guessedLetters.includes(letter)) return;
    this.guessedLetters.push(letter);
    const r = await fetch('/api/hangman/guess', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({word:this.word, guess:letter, current_display:this.display}) });
    const d = await r.json();
    if (d.is_correct_guess) { this.display = d.display; this.displayEl.textContent = d.display; }
    else { this.wrongCount++; this.drawingEl.textContent = this.stages[Math.min(this.wrongCount, this.stages.length-1)]; }
    const key = document.getElementById(`hangman-key-${letter}`);
    if (key) { key.disabled = true; key.classList.add(d.is_correct_guess ? 'btn-success' : 'btn-danger'); }
    this.guessedEl.textContent = `Guessed: ${this.guessedLetters.join(', ')}`;
    if (!d.display.includes('_')) { this.score += 15; this.correctAnswers++; this.showFeedback('<i class="fas fa-check"></i> You got it!', 'correct'); this.updateStats(); this.disableKeyboard(); this.nextRoundDelayed(); }
    else if (this.wrongCount >= this.maxWrong) { this.showFeedback(`Game over! The word was: ${this.word}`, 'incorrect'); this.disableKeyboard(); this.nextRoundDelayed(); }
  }
  nextRoundDelayed() { setTimeout(() => this.nextRound(), 2000); }
  disableKeyboard() { this.keyboardEl.querySelectorAll('button').forEach(b => b.disabled = true); }
  enableKeyboard(v) { this.keyboardEl.querySelectorAll('button').forEach(b => { b.disabled = !v; b.className = 'btn btn-sm btn-outline-secondary'; }); }
  endGame() { this.gameActive = false; this.showFeedback(`Game Over! Score: ${this.score}`, 'info'); showToast(`Hangman: ${this.score} points!`, 'success'); recordGameSession('hangman', this.score, this.totalRounds, this.correctAnswers || 0); }
  updateStats() { if(this.scoreEl) this.scoreEl.textContent = this.score; if(this.roundEl) this.roundEl.textContent = `${this.currentRound}/${this.totalRounds}`; }
  showFeedback(msg, t) { this.feedbackEl.innerHTML = msg; this.feedbackEl.className = `game-feedback feedback-${t}`; }
  clearFeedback() { this.feedbackEl.textContent = 'Guess a letter to start'; this.feedbackEl.className = 'game-feedback'; }
}

// ============================================================
// FLASHCARD GAME (SRS)
// ============================================================
class FlashcardGame {
  constructor() {
    this.score = 0; this.count = 0; this.currentQuestion = null; this.gameActive = false; this.answered = false;
    this.scoreEl = document.getElementById('flashcard-score');
    this.countEl = document.getElementById('flashcard-count');
    this.promptEl = document.getElementById('flashcard-prompt');
    this.dirEl = document.getElementById('flashcard-direction');
    this.optionsEl = document.getElementById('flashcard-options');
    this.rateEl = document.getElementById('flashcard-self-rate');
    this.feedbackEl = document.getElementById('flashcard-feedback');
  }
  startNewGame() { this.score = 0; this.count = 0; this.gameActive = true; this.nextCard(); }
  async nextCard() {
    this.answered = false; this.clearFeedback();
    if (this.rateEl) this.rateEl.style.display = 'none';
    try { const r = await fetch('/api/flashcard/question'); const d = await r.json(); if (d.success) { this.currentQuestion = d; this.displayCard(); } } catch(e) { console.error(e); }
  }
  displayCard() {
    const q = this.currentQuestion;
    this.promptEl.textContent = q.prompt;
    this.dirEl.textContent = q.direction === 'dangme_to_english' ? 'Dangme → English' : 'English → Dangme';
    this.optionsEl.innerHTML = '';
    q.options.forEach(opt => {
      const btn = document.createElement('button'); btn.className = 'game-option'; btn.textContent = opt;
      btn.onclick = () => this.checkAnswer(opt); this.optionsEl.appendChild(btn);
    });
  }
  async checkAnswer(selected) {
    if (this.answered) return; this.answered = true;
    const isCorrect = selected === this.currentQuestion.correct_answer;
    if (isCorrect) { this.score++; this.showFeedback('<i class="fas fa-check"></i> Correct!', 'correct'); }
    else { this.showFeedback(`<i class="fas fa-times"></i> The answer is: ${this.currentQuestion.correct_answer}`, 'incorrect'); }
    this.updateStats();
    this.optionsEl.querySelectorAll('.game-option').forEach(btn => { btn.onclick = null; btn.classList.add('disabled'); if (btn.textContent === this.currentQuestion.correct_answer) btn.classList.add('correct'); else if (btn.textContent === selected) btn.classList.add('incorrect'); });
    if (this.rateEl) {
      this.rateEl.style.display = 'flex';
      this.currentQuestion.word && await fetch('/api/flashcard/review', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({word:this.currentQuestion.word, quality: isCorrect ? 4 : 1}) });
    }
  }
  async rate(quality) {
    if (this.currentQuestion && this.currentQuestion.word) {
      await fetch('/api/flashcard/review', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({word:this.currentQuestion.word, quality}) });
    }
    this.nextCard();
  }
  updateStats() { if(this.scoreEl) this.scoreEl.textContent = this.score; if(this.countEl) this.countEl.textContent = this.count; }
  showFeedback(msg, t) { this.feedbackEl.innerHTML = msg; this.feedbackEl.className = `game-feedback feedback-${t}`; }
  clearFeedback() { this.feedbackEl.textContent = 'Select the correct translation'; this.feedbackEl.className = 'game-feedback'; }
}

// ============================================================
// WORD FAMILIES GAME
// ============================================================
class WordFamiliesGame {
  constructor() {
    this.score = 0; this.correctAnswers = 0; this.currentRound = 0; this.totalRounds = 10; this.gameActive = false; this.answered = false;
    this.currentQuestion = null;
    this.roundEl = document.getElementById('wf-round');
    this.scoreEl = document.getElementById('wf-score');
    this.englishEl = document.getElementById('wf-english');
    this.optionsEl = document.getElementById('wf-options');
    this.feedbackEl = document.getElementById('wf-feedback');
    this.themeSelect = document.getElementById('wf-theme-select');
    this.nextBtn = document.getElementById('next-wf-btn');
    if (this.nextBtn) this.nextBtn.addEventListener('click', () => this.nextQuestion());
  }
  changeTheme() { if (this.gameActive) this.nextQuestion(); }
  startNewGame() { this.score = 0; this.currentRound = 0; this.gameActive = true; this.updateStats(); this.nextQuestion(); }
  async nextQuestion() {
    if (this.currentRound >= this.totalRounds) { this.endGame(); return; }
    this.currentRound++; this.updateStats(); this.clearFeedback(); this.nextBtn.style.display = 'none'; this.answered = false;
    const theme = this.themeSelect ? this.themeSelect.value : 'food';
    try { const r = await fetch(`/api/wordfamilies/question?theme=${theme}`); const d = await r.json(); if (d.success) { this.currentQuestion = d; this.displayQuestion(); } } catch(e) { console.error(e); }
  }
  displayQuestion() {
    const q = this.currentQuestion;
    this.englishEl.innerHTML = `<strong>Find the Dãngme word for:</strong> "${q.english}"`;
    this.optionsEl.innerHTML = '';
    q.options.forEach(opt => {
      const btn = document.createElement('button'); btn.className = 'game-option'; btn.textContent = opt;
      btn.onclick = () => this.checkAnswer(opt); this.optionsEl.appendChild(btn);
    });
  }
  async checkAnswer(selected) {
    if (!this.gameActive || this.answered) return; this.answered = true;
    const isCorrect = selected === this.currentQuestion.correct_answer;
    if (isCorrect) { this.score += 10; this.correctAnswers++; this.showFeedback('<i class="fas fa-check"></i> Correct!', 'correct'); }
    else { this.showFeedback(`<i class="fas fa-times"></i> The word is: ${this.currentQuestion.correct_answer}`, 'incorrect'); }
    this.updateStats(); this.nextBtn.style.display = 'inline-block';
    this.optionsEl.querySelectorAll('.game-option').forEach(btn => { btn.onclick = null; btn.classList.add('disabled'); if (btn.textContent === this.currentQuestion.correct_answer) btn.classList.add('correct'); else if (btn.textContent === selected) btn.classList.add('incorrect'); });
  }
  endGame() { this.gameActive = false; this.showFeedback(`Game Over! Score: ${this.score}`, 'info'); this.nextBtn.style.display = 'none'; showToast(`Word Families: ${this.score} points!`, 'success'); recordGameSession('word-families', this.score, this.totalRounds, this.correctAnswers || 0); }
  updateStats() { if(this.scoreEl) this.scoreEl.textContent = this.score; if(this.roundEl) this.roundEl.textContent = `${this.currentRound}/${this.totalRounds}`; }
  showFeedback(msg, t) { this.feedbackEl.innerHTML = msg; this.feedbackEl.className = `game-feedback feedback-${t}`; }
  clearFeedback() { this.feedbackEl.textContent = 'Select the correct Dãngme word'; this.feedbackEl.className = 'game-feedback'; }
}

// ============================================================
// COMPOUND WORD BUILDER GAME
// ============================================================
class CompoundGame {
  constructor() {
    this.score = 0; this.correctAnswers = 0; this.currentRound = 0; this.totalRounds = 10; this.gameActive = false; this.answered = false;
    this.currentQuestion = null;
    this.roundEl = document.getElementById('compound-round');
    this.scoreEl = document.getElementById('compound-score');
    this.questionEl = document.getElementById('compound-question');
    this.optionsEl = document.getElementById('compound-options');
    this.feedbackEl = document.getElementById('compound-feedback');
    this.nextBtn = document.getElementById('next-compound-btn');
    if (this.nextBtn) this.nextBtn.addEventListener('click', () => this.nextQuestion());
  }
  startNewGame() { this.score = 0; this.currentRound = 0; this.gameActive = true; this.updateStats(); this.nextQuestion(); }
  async nextQuestion() {
    if (this.currentRound >= this.totalRounds) { this.endGame(); return; }
    this.currentRound++; this.updateStats(); this.clearFeedback(); this.nextBtn.style.display = 'none'; this.answered = false;
    try { const r = await fetch('/api/compound/question'); const d = await r.json(); if (d.success) { this.currentQuestion = d; this.displayQuestion(); } } catch(e) { console.error(e); }
  }
  displayQuestion() {
    const q = this.currentQuestion;
    this.questionEl.innerHTML = q.question || `Which word contains the root "${q.root}"?`;
    this.optionsEl.innerHTML = '';
    q.options.forEach(opt => {
      const btn = document.createElement('button'); btn.className = 'game-option'; btn.textContent = opt;
      btn.onclick = () => this.checkAnswer(opt); this.optionsEl.appendChild(btn);
    });
  }
  async checkAnswer(selected) {
    if (!this.gameActive || this.answered) return; this.answered = true;
    const isCorrect = selected === this.currentQuestion.correct_answer;
    if (isCorrect) { this.score += 10; this.correctAnswers++; this.showFeedback('<i class="fas fa-check"></i> Correct!', 'correct'); }
    else { this.showFeedback(`<i class="fas fa-times"></i> The answer is: ${this.currentQuestion.correct_answer}`, 'incorrect'); }
    this.updateStats(); this.nextBtn.style.display = 'inline-block';
    this.optionsEl.querySelectorAll('.game-option').forEach(btn => { btn.onclick = null; btn.classList.add('disabled'); if (btn.textContent === this.currentQuestion.correct_answer) btn.classList.add('correct'); else if (btn.textContent === selected) btn.classList.add('incorrect'); });
  }
  endGame() { this.gameActive = false; this.showFeedback(`Game Over! Score: ${this.score}`, 'info'); this.nextBtn.style.display = 'none'; showToast(`Compound Builder: ${this.score} points!`, 'success'); recordGameSession('compound-word', this.score, this.totalRounds, this.correctAnswers || 0); }
  updateStats() { if(this.scoreEl) this.scoreEl.textContent = this.score; if(this.roundEl) this.roundEl.textContent = `${this.currentRound}/${this.totalRounds}`; }
  showFeedback(msg, t) { this.feedbackEl.innerHTML = msg; this.feedbackEl.className = `game-feedback feedback-${t}`; }
  clearFeedback() { this.feedbackEl.textContent = 'Select the correct word'; this.feedbackEl.className = 'game-feedback'; }
}

// ============================================================
// ANTONYM GAME
// ============================================================
class AntonymGame {
  constructor() {
    this.score = 0; this.correctAnswers = 0; this.currentRound = 0; this.totalRounds = 10; this.gameActive = false; this.answered = false;
    this.currentQuestion = null;
    this.roundEl = document.getElementById('antonym-round');
    this.scoreEl = document.getElementById('antonym-score');
    this.promptEl = document.getElementById('antonym-prompt');
    this.englishEl = document.getElementById('antonym-english');
    this.optionsEl = document.getElementById('antonym-options');
    this.feedbackEl = document.getElementById('antonym-feedback');
    this.nextBtn = document.getElementById('next-antonym-btn');
    if (this.nextBtn) this.nextBtn.addEventListener('click', () => this.nextQuestion());
  }
  startNewGame() { this.score = 0; this.currentRound = 0; this.gameActive = true; this.updateStats(); this.nextQuestion(); }
  async nextQuestion() {
    if (this.currentRound >= this.totalRounds) { this.endGame(); return; }
    this.currentRound++; this.updateStats(); this.clearFeedback(); this.nextBtn.style.display = 'none'; this.answered = false;
    try { const r = await fetch('/api/antonym/question'); const d = await r.json(); if (d.success) { this.currentQuestion = d; this.displayQuestion(); } } catch(e) { console.error(e); }
  }
  displayQuestion() {
    const q = this.currentQuestion;
    this.promptEl.textContent = q.prompt;
    this.englishEl.innerHTML = q.prompt_english ? `<em>Meaning: ${q.prompt_english}</em>` : '';
    this.optionsEl.innerHTML = '';
    q.options.forEach(opt => {
      const btn = document.createElement('button'); btn.className = 'game-option'; btn.textContent = opt;
      btn.onclick = () => this.checkAnswer(opt); this.optionsEl.appendChild(btn);
    });
  }
  async checkAnswer(selected) {
    if (!this.gameActive || this.answered) return; this.answered = true;
    const isCorrect = selected === this.currentQuestion.correct_answer;
    if (isCorrect) { this.score += 10; this.correctAnswers++; this.showFeedback('<i class="fas fa-check"></i> Correct!', 'correct'); }
    else { this.showFeedback(`<i class="fas fa-times"></i> The antonym is: ${this.currentQuestion.correct_answer}`, 'incorrect'); }
    this.updateStats(); this.nextBtn.style.display = 'inline-block';
    this.optionsEl.querySelectorAll('.game-option').forEach(btn => { btn.onclick = null; btn.classList.add('disabled'); if (btn.textContent === this.currentQuestion.correct_answer) btn.classList.add('correct'); else if (btn.textContent === selected) btn.classList.add('incorrect'); });
  }
  endGame() { this.gameActive = false; this.showFeedback(`Game Over! Score: ${this.score}`, 'info'); this.nextBtn.style.display = 'none'; showToast(`Antonym Match: ${this.score} points!`, 'success'); recordGameSession('antonym', this.score, this.totalRounds, this.correctAnswers || 0); }
  updateStats() { if(this.scoreEl) this.scoreEl.textContent = this.score; if(this.roundEl) this.roundEl.textContent = `${this.currentRound}/${this.totalRounds}`; }
  showFeedback(msg, t) { this.feedbackEl.innerHTML = msg; this.feedbackEl.className = `game-feedback feedback-${t}`; }
  clearFeedback() { this.feedbackEl.textContent = 'Select the antonym'; this.feedbackEl.className = 'game-feedback'; }
}

// ============================================================
// VERB CONJUGATION GAME
// ============================================================
class VerbGame {
  constructor() {
    this.score = 0; this.correctAnswers = 0; this.currentRound = 0; this.totalRounds = 10; this.gameActive = false; this.answered = false;
    this.currentQuestion = null;
    this.roundEl = document.getElementById('verb-round');
    this.scoreEl = document.getElementById('verb-score');
    this.verbEl = document.getElementById('verb-verb');
    this.tenseEl = document.getElementById('verb-tense-label');
    this.optionsEl = document.getElementById('verb-options');
    this.feedbackEl = document.getElementById('verb-feedback');
    this.nextBtn = document.getElementById('next-verb-btn');
    if (this.nextBtn) this.nextBtn.addEventListener('click', () => this.nextQuestion());
  }
  startNewGame() { this.score = 0; this.currentRound = 0; this.gameActive = true; this.updateStats(); this.nextQuestion(); }
  async nextQuestion() {
    if (this.currentRound >= this.totalRounds) { this.endGame(); return; }
    this.currentRound++; this.updateStats(); this.clearFeedback(); this.nextBtn.style.display = 'none'; this.answered = false;
    try { const r = await fetch('/api/verb/question'); const d = await r.json(); if (d.success) { this.currentQuestion = d; this.displayQuestion(); } } catch(e) { console.error(e); }
  }
  displayQuestion() {
    const q = this.currentQuestion;
    this.verbEl.textContent = q.verb;
    this.tenseEl.textContent = `Tense: ${q.tense_label}`;
    this.optionsEl.innerHTML = '';
    q.options.forEach(opt => {
      const btn = document.createElement('button'); btn.className = 'game-option'; btn.textContent = opt;
      btn.onclick = () => this.checkAnswer(opt); this.optionsEl.appendChild(btn);
    });
  }
  async checkAnswer(selected) {
    if (!this.gameActive || this.answered) return; this.answered = true;
    const r = await fetch('/api/verb/check', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({answer:selected, correct_answer:this.currentQuestion.correct_answer}) });
    const d = await r.json();
    if (d.is_correct) { this.score += 10; this.correctAnswers++; this.showFeedback('<i class="fas fa-check"></i> Correct!', 'correct'); }
    else { this.showFeedback(`<i class="fas fa-times"></i> The correct form is: ${this.currentQuestion.correct_answer}`, 'incorrect'); }
    this.updateStats(); this.nextBtn.style.display = 'inline-block';
    this.optionsEl.querySelectorAll('.game-option').forEach(btn => { btn.onclick = null; btn.classList.add('disabled'); if (btn.textContent === this.currentQuestion.correct_answer) btn.classList.add('correct'); else if (btn.textContent === selected) btn.classList.add('incorrect'); });
  }
  endGame() { this.gameActive = false; this.showFeedback(`Game Over! Score: ${this.score}`, 'info'); this.nextBtn.style.display = 'none'; showToast(`Verb Conjugation: ${this.score} points!`, 'success'); recordGameSession('verb-conjugation', this.score, this.totalRounds, this.correctAnswers || 0); }
  updateStats() { if(this.scoreEl) this.scoreEl.textContent = this.score; if(this.roundEl) this.roundEl.textContent = `${this.currentRound}/${this.totalRounds}`; }
  showFeedback(msg, t) { this.feedbackEl.innerHTML = msg; this.feedbackEl.className = `game-feedback feedback-${t}`; }
  clearFeedback() { this.feedbackEl.textContent = 'Select the correct conjugated form'; this.feedbackEl.className = 'game-feedback'; }
}

// ============================================================
// NOUN CLASS GAME
// ============================================================
class NounClassGame {
  constructor() {
    this.score = 0; this.correctAnswers = 0; this.currentRound = 0; this.totalRounds = 10; this.gameActive = false; this.answered = false;
    this.currentQuestion = null;
    this.roundEl = document.getElementById('nounclass-round');
    this.scoreEl = document.getElementById('nounclass-score');
    this.wordEl = document.getElementById('nounclass-word');
    this.meaningEl = document.getElementById('nounclass-meaning');
    this.optionsEl = document.getElementById('nounclass-options');
    this.feedbackEl = document.getElementById('nounclass-feedback');
    this.nextBtn = document.getElementById('next-nounclass-btn');
    if (this.nextBtn) this.nextBtn.addEventListener('click', () => this.nextQuestion());
  }
  startNewGame() { this.score = 0; this.currentRound = 0; this.gameActive = true; this.updateStats(); this.nextQuestion(); }
  async nextQuestion() {
    if (this.currentRound >= this.totalRounds) { this.endGame(); return; }
    this.currentRound++; this.updateStats(); this.clearFeedback(); this.nextBtn.style.display = 'none'; this.answered = false;
    try { const r = await fetch('/api/nounclass/question'); const d = await r.json(); if (d.success) { this.currentQuestion = d; this.displayQuestion(); } } catch(e) { console.error(e); }
  }
  displayQuestion() {
    const q = this.currentQuestion;
    this.wordEl.textContent = q.word;
    this.meaningEl.innerHTML = q.english ? `<em>Meaning: ${q.english}</em>` : '';
    this.optionsEl.innerHTML = '';
    q.options.forEach(opt => {
      const btn = document.createElement('button'); btn.className = 'game-option'; btn.textContent = opt;
      btn.onclick = () => this.checkAnswer(opt); this.optionsEl.appendChild(btn);
    });
  }
  async checkAnswer(selected) {
    if (!this.gameActive || this.answered) return; this.answered = true;
    const isCorrect = selected === this.currentQuestion.correct_answer;
    if (isCorrect) { this.score += 10; this.correctAnswers++; this.showFeedback('<i class="fas fa-check"></i> Correct!', 'correct'); }
    else { this.showFeedback(`<i class="fas fa-times"></i> The noun class is: ${this.currentQuestion.correct_answer}`, 'incorrect'); }
    this.updateStats(); this.nextBtn.style.display = 'inline-block';
    this.optionsEl.querySelectorAll('.game-option').forEach(btn => { btn.onclick = null; btn.classList.add('disabled'); if (btn.textContent === this.currentQuestion.correct_answer) btn.classList.add('correct'); else if (btn.textContent === selected) btn.classList.add('incorrect'); });
  }
  endGame() { this.gameActive = false; this.showFeedback(`Game Over! Score: ${this.score}`, 'info'); this.nextBtn.style.display = 'none'; showToast(`Noun Classes: ${this.score} points!`, 'success'); recordGameSession('noun-class', this.score, this.totalRounds, this.correctAnswers || 0); }
  updateStats() { if(this.scoreEl) this.scoreEl.textContent = this.score; if(this.roundEl) this.roundEl.textContent = `${this.currentRound}/${this.totalRounds}`; }
  showFeedback(msg, t) { this.feedbackEl.innerHTML = msg; this.feedbackEl.className = `game-feedback feedback-${t}`; }
  clearFeedback() { this.feedbackEl.textContent = 'Select the noun class'; this.feedbackEl.className = 'game-feedback'; }
}

// ============================================================
// PREPOSITION GAME
// ============================================================
class PrepositionGame {
  constructor() {
    this.score = 0; this.correctAnswers = 0; this.currentRound = 0; this.totalRounds = 10; this.gameActive = false; this.answered = false;
    this.currentQuestion = null;
    this.roundEl = document.getElementById('prep-round');
    this.scoreEl = document.getElementById('prep-score');
    this.sentenceEl = document.getElementById('prep-sentence');
    this.translationEl = document.getElementById('prep-translation');
    this.optionsEl = document.getElementById('prep-options');
    this.feedbackEl = document.getElementById('prep-feedback');
    this.nextBtn = document.getElementById('next-prep-btn');
    if (this.nextBtn) this.nextBtn.addEventListener('click', () => this.nextQuestion());
  }
  startNewGame() { this.score = 0; this.currentRound = 0; this.gameActive = true; this.updateStats(); this.nextQuestion(); }
  async nextQuestion() {
    if (this.currentRound >= this.totalRounds) { this.endGame(); return; }
    this.currentRound++; this.updateStats(); this.clearFeedback(); this.nextBtn.style.display = 'none'; this.answered = false;
    try { const r = await fetch('/api/preposition/question'); const d = await r.json(); if (d.success) { this.currentQuestion = d; this.displayQuestion(); } } catch(e) { console.error(e); }
  }
  displayQuestion() {
    const q = this.currentQuestion;
    this.sentenceEl.textContent = `"${q.sentence}"`;
    this.translationEl.innerHTML = q.translation ? `<em>Translation: ${q.translation}</em>` : '';
    this.optionsEl.innerHTML = '';
    q.options.forEach(opt => {
      const btn = document.createElement('button'); btn.className = 'game-option'; btn.textContent = opt;
      btn.onclick = () => this.checkAnswer(opt); this.optionsEl.appendChild(btn);
    });
  }
  async checkAnswer(selected) {
    if (!this.gameActive || this.answered) return; this.answered = true;
    const r = await fetch('/api/preposition/check', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({answer:selected, correct_answer:this.currentQuestion.correct_answer}) });
    const d = await r.json();
    if (d.is_correct) { this.score += 10; this.correctAnswers++; this.showFeedback('<i class="fas fa-check"></i> Correct!', 'correct'); }
    else { this.showFeedback(`<i class="fas fa-times"></i> The correct preposition is: "${this.currentQuestion.correct_answer}"`, 'incorrect'); }
    this.updateStats(); this.nextBtn.style.display = 'inline-block';
    this.optionsEl.querySelectorAll('.game-option').forEach(btn => { btn.onclick = null; btn.classList.add('disabled'); if (btn.textContent === this.currentQuestion.correct_answer) btn.classList.add('correct'); else if (btn.textContent === selected) btn.classList.add('incorrect'); });
  }
  endGame() { this.gameActive = false; this.showFeedback(`Game Over! Score: ${this.score}`, 'info'); this.nextBtn.style.display = 'none'; showToast(`Prepositions: ${this.score} points!`, 'success'); recordGameSession('preposition', this.score, this.totalRounds, this.correctAnswers || 0); }
  updateStats() { if(this.scoreEl) this.scoreEl.textContent = this.score; if(this.roundEl) this.roundEl.textContent = `${this.currentRound}/${this.totalRounds}`; }
  showFeedback(msg, t) { this.feedbackEl.innerHTML = msg; this.feedbackEl.className = `game-feedback feedback-${t}`; }
  clearFeedback() { this.feedbackEl.textContent = 'Select the correct preposition'; this.feedbackEl.className = 'game-feedback'; }
}

// ============================================================
// MARKETPLACE DIALOGUES GAME
// ============================================================
class MarketplaceGame {
  constructor() {
    this.score = 0; this.correctAnswers = 0; this.currentRound = 0; this.totalRounds = 10; this.gameActive = false; this.answered = false;
    this.currentQuestion = null;
    this.roundEl = document.getElementById('marketplace-round');
    this.scoreEl = document.getElementById('marketplace-score');
    this.titleEl = document.getElementById('marketplace-title');
    this.contextEl = document.getElementById('marketplace-context');
    this.optionsEl = document.getElementById('marketplace-options');
    this.feedbackEl = document.getElementById('marketplace-feedback');
    this.nextBtn = document.getElementById('next-marketplace-btn');
    if (this.nextBtn) this.nextBtn.addEventListener('click', () => this.nextQuestion());
  }
  startNewGame() { this.score = 0; this.currentRound = 0; this.gameActive = true; this.updateStats(); this.nextQuestion(); }
  async nextQuestion() {
    if (this.currentRound >= this.totalRounds) { this.endGame(); return; }
    this.currentRound++; this.updateStats(); this.clearFeedback(); this.nextBtn.style.display = 'none'; this.answered = false;
    try { const r = await fetch('/api/marketplace/question'); const d = await r.json(); if (d.success) { this.currentQuestion = d; this.displayQuestion(); } } catch(e) { console.error(e); }
  }
  displayQuestion() {
    const q = this.currentQuestion;
    this.titleEl.textContent = q.title;
    this.contextEl.textContent = q.context;
    this.optionsEl.innerHTML = '';
    q.options.forEach(opt => {
      const btn = document.createElement('button'); btn.className = 'game-option'; btn.textContent = opt.text;
      btn.onclick = () => this.checkAnswer(opt.text); this.optionsEl.appendChild(btn);
    });
  }
  async checkAnswer(selected) {
    if (!this.gameActive || this.answered) return; this.answered = true;
    const r = await fetch('/api/marketplace/check', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({answer:selected}) });
    const d = await r.json();
    if (d.is_correct) { this.score += 15; this.correctAnswers++; this.showFeedback(`<i class="fas fa-check"></i> ${d.feedback}`, 'correct'); }
    else { this.showFeedback(`<i class="fas fa-times"></i> ${d.feedback}`, 'incorrect'); }
    this.updateStats(); this.nextBtn.style.display = 'inline-block';
    this.optionsEl.querySelectorAll('.game-option').forEach(btn => { btn.onclick = null; btn.classList.add('disabled'); if (btn.textContent === selected) btn.classList.add(d.is_correct ? 'correct' : 'incorrect'); });
  }
  endGame() { this.gameActive = false; this.showFeedback(`Game Over! Score: ${this.score}`, 'info'); this.nextBtn.style.display = 'none'; showToast(`Marketplace: ${this.score} points!`, 'success'); recordGameSession('marketplace', this.score, this.totalRounds, this.correctAnswers || 0); }
  updateStats() { if(this.scoreEl) this.scoreEl.textContent = this.score; if(this.roundEl) this.roundEl.textContent = `${this.currentRound}/${this.totalRounds}`; }
  showFeedback(msg, t) { this.feedbackEl.innerHTML = msg; this.feedbackEl.className = `game-feedback feedback-${t}`; }
  clearFeedback() { this.feedbackEl.textContent = 'Select the best response'; this.feedbackEl.className = 'game-feedback'; }
}

// ============================================================
// DAILY CHALLENGE GAME
// ============================================================
class DailyChallengeGame {
  constructor() {
    this.score = 0; this.correctAnswers = 0; this.streak = 0; this.currentQuestion = null; this.answered = false; this.modes = ['fillblank','translation','antonym','preposition','wordscramble','vocab_choice'];
    this.modeIndex = 0;
    this.streakEl = document.getElementById('dc-streak');
    this.scoreEl = document.getElementById('dc-score');
    this.badgeEl = document.getElementById('dc-mode-badge');
    this.questionEl = document.getElementById('dc-question');
    this.hintEl = document.getElementById('dc-hint');
    this.optionsEl = document.getElementById('dc-options');
    this.feedbackEl = document.getElementById('dc-feedback');
    this.inputEl = document.getElementById('dc-input');
    if (this.inputEl) this.inputEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') this.handleSubmit(); });
  }
  async loadChallenge() {
    this.answered = false; this.clearFeedback();
    this.modeIndex = new Date().toDateString().split(' ').reduce((a,b) => a + b.charCodeAt(0), 0) % this.modes.length;
    const mode = this.modes[this.modeIndex];
    try {
      const r = await fetch(`/api/dailychallenge?mode=${mode}`); const d = await r.json();
      if (d.success) { this.currentQuestion = d; this.displayChallenge(); }
    } catch(e) { console.error(e); }
  }
  displayChallenge() {
    const q = this.currentQuestion;
    const modeLabels = {
      fillblank: 'Daily Fill-in-the-Blank', translation: 'Daily Translation',
      antonym: 'Daily Antonym', preposition: 'Daily Preposition',
      wordscramble: 'Daily Word Scramble', vocab_choice: 'Daily Vocabulary Quiz'
    };
    this.badgeEl.textContent = modeLabels[q.mode] || 'Daily Challenge';
    if (q.question) {
      this.questionEl.textContent = q.question;
    } else {
      this.questionEl.textContent = q.sentence || q.word || '---';
    }
    this.hintEl.innerHTML = q.hint ? `<em>${q.hint}</em>` : (q.english ? `<em>Hint: ${q.english}</em>` : '');
    if (q.options && q.options.length > 0) {
      this.inputEl.style.display = 'none';
      this.optionsEl.innerHTML = '';
      q.options.forEach(opt => {
        const btn = document.createElement('button'); btn.className = 'game-option'; btn.textContent = opt;
        btn.onclick = () => this.handleChoice(opt); this.optionsEl.appendChild(btn);
      });
    } else {
      this.inputEl.style.display = 'inline-block';
      this.inputEl.disabled = false; this.inputEl.value = '';
      this.optionsEl.innerHTML = '<p style="color:#666;font-style:italic;">Type your answer in the input box above.</p>';
    }
  }
  handleChoice(selected) {
    if (this.answered) return;
    this.answered = true;
    const q = this.currentQuestion;
    const correct = q.correct_answer || '';
    const isCorrect = selected === correct;
    if (isCorrect) { this.score += 15; this.correctAnswers++; this.streak++; this.showFeedback('<i class="fas fa-check"></i> Correct! Well done!', 'correct'); showToast('Daily Challenge completed!', 'success'); recordGameSession('daily-challenge', this.score, 1, this.correctAnswers || 0); }
    else { this.streak = 0; this.showFeedback(`<i class="fas fa-times"></i> Incorrect. The answer was: "${correct}"`, 'incorrect'); }
    this.updateStats();
    this.optionsEl.querySelectorAll('.game-option').forEach(btn => { btn.onclick = null; btn.classList.add('disabled'); if (btn.textContent === correct) btn.classList.add('correct'); else if (btn.textContent === selected) btn.classList.add('incorrect'); });
  }
  handleSubmit() {
    if (this.answered || !this.inputEl || !this.currentQuestion) return;
    const answer = this.inputEl.value.trim();
    if (!answer) { this.showFeedback('Please type an answer first.', 'incorrect'); return; }
    this.answered = true;
    const q = this.currentQuestion;
    const correct = q.correct_answer || '';
    if (answer.toLowerCase().normalize('NFC') === correct.toLowerCase().normalize('NFC')) {
      this.score += 15; this.correctAnswers++; this.streak++;
      this.showFeedback('<i class="fas fa-check"></i> Correct! Well done!', 'correct');
      showToast('Daily Challenge completed!', 'success');
      recordGameSession('daily-challenge', this.score, 1, this.correctAnswers || 0);
    } else {
      this.streak = 0;
      this.showFeedback(`<i class="fas fa-times"></i> Incorrect. The answer was: "${correct}"`, 'incorrect');
    }
    this.updateStats();
    if (this.inputEl) this.inputEl.disabled = true;
  }
  submitAnswer() { this.handleSubmit(); }
  updateStats() { if(this.scoreEl) this.scoreEl.textContent = this.score; if(this.streakEl) this.streakEl.textContent = this.streak; }
  showFeedback(msg, t) { this.feedbackEl.innerHTML = msg; this.feedbackEl.className = `game-feedback feedback-${t}`; }
  clearFeedback() { this.feedbackEl.textContent = 'Complete today\'s challenge!'; this.feedbackEl.className = 'game-feedback'; }
}

// ============================================================
// WORD LADDER GAME
// ============================================================
class WordLadderGame {
  constructor() {
    this.score = 0; this.correctAnswers = 0; this.steps = 0; this.gameActive = false; this.startWord = ''; this.targetWord = '';
    this.currentWord = '';
    this.scoreEl = document.getElementById('wl-score');
    this.stepsEl = document.getElementById('wl-steps');
    this.startEl = document.getElementById('wl-start');
    this.targetEl = document.getElementById('wl-target');
    this.ladderEl = document.getElementById('wl-ladder');
    this.inputEl = document.getElementById('wl-input');
    this.feedbackEl = document.getElementById('wl-feedback');
    if (this.inputEl) this.inputEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') this.submitStep(); });
  }
  async startNewGame() {
    this.score = 0; this.steps = 0; this.gameActive = true; this.currentWord = '';
    this.clearFeedback();
    try {
      const r = await fetch('/api/wordladder/question'); const d = await r.json();
      if (d.success) { this.startWord = d.start_word.toLowerCase(); this.targetWord = d.target_word.toLowerCase();
        this.startEl.textContent = this.startWord; this.targetEl.textContent = this.targetWord;
        this.currentWord = this.startWord; this.ladderEl.innerHTML = `<span class="badge bg-primary" style="font-size:1rem;margin:2px;">${this.currentWord}</span>`;
        if (this.inputEl) { this.inputEl.value = ''; this.inputEl.disabled = false; this.inputEl.focus(); }
        this.updateStats(); }
    } catch(e) { console.error(e); }
  }
  async submitStep() {
    if (!this.gameActive || !this.inputEl) return;
    const nextWord = this.inputEl.value.trim().toLowerCase();
    if (!nextWord) return;
    if (nextWord === this.currentWord) { this.showFeedback('Enter a different word', 'incorrect'); return; }
    const r = await fetch('/api/wordladder/check', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({current:this.currentWord, next_word:nextWord}) });
    const d = await r.json();
    if (d.valid_step) {
      this.currentWord = nextWord; this.steps++;
      this.ladderEl.innerHTML += `<span class="badge bg-success" style="font-size:1rem;margin:2px;">→ ${nextWord}</span>`;
      this.inputEl.value = ''; this.inputEl.focus();
      this.updateStats();
      if (nextWord === this.targetWord) {
        this.score += 25; this.correctAnswers++; this.updateStats();
        this.showFeedback(` You reached the target in ${this.steps} steps!`, 'correct');
        this.gameActive = false; if (this.inputEl) this.inputEl.disabled = true;
        showToast(`Word Ladder complete! ${this.steps} steps`, 'success');
        recordGameSession('word-ladder', this.score, 1, this.correctAnswers || 0);
      } else {
        this.clearFeedback();
      }
    } else {
      this.showFeedback(`<i class="fas fa-times"></i> "${nextWord}" is not a valid step (must change exactly 1 letter)`, 'incorrect');
    }
  }
  updateStats() { if(this.scoreEl) this.scoreEl.textContent = this.score; if(this.stepsEl) this.stepsEl.textContent = this.steps; }
  showFeedback(msg, t) { this.feedbackEl.innerHTML = msg; this.feedbackEl.className = `game-feedback feedback-${t}`; }
  clearFeedback() { this.feedbackEl.textContent = 'Transform the word one letter at a time'; this.feedbackEl.className = 'game-feedback'; }
}

// ============================================================
// SIDEBAR LEADERBOARD
// ============================================================
const GAME_TYPES = [
  'marketplace','minimal-pairs','antonym','daily-challenge','preposition','boggle',
  'word-scramble','typing','flashcard','vocab','number','math','currency','time-seasons',
  'sentence-builder','fill-blank','memory-match','hangman','word-families',
  'compound-word','verb-conjugation','noun-class','word-ladder','crossword','picture','mention'
];

const GAME_LABELS = {
  'overall': 'Overall', 'marketplace': 'Marketplace', 'minimal-pairs': 'Minimal Pairs',
  'antonym': 'Antonym', 'daily-challenge': 'Daily Challenge', 'preposition': 'Preposition',
  'boggle': 'Boggle', 'word-scramble': 'Scramble', 'typing': 'Typing', 'flashcard': 'Flashcard',
  'vocab': 'Vocabulary', 'number': 'Numbers', 'math': 'Math', 'currency': 'Currency',
  'time-seasons': 'Time & Seasons', 'sentence-builder': 'Sentence Builder',
  'fill-blank': 'Fill Blank', 'memory-match': 'Memory Match', 'hangman': 'Hangman',
  'word-families': 'Word Families', 'compound-word': 'Compound Builder',
  'verb-conjugation': 'Verbs', 'noun-class': 'Noun Class', 'word-ladder': 'Word Ladder',
  'crossword': 'Crossword', 'picture': 'Picture Game', 'mention': 'Pronunciation'
};

class SidebarLeaderboard {
  constructor() {
    this.currentGame = 'overall';
    this.data = null;
    this.feedbackEl = document.getElementById('sidebar-lb-feedback');
    this.tableBody = document.getElementById('sidebar-lb-table-body');
    this.tabsEl = document.getElementById('sidebar-lb-tabs');
    this.userStatsEl = document.getElementById('sidebar-lb-user-stats');
    this.gameSummaryEl = document.getElementById('sidebar-lb-game-summary');
    this.userNameEl = document.getElementById('sidebar-lb-user-name');
    this.userPlaysEl = document.getElementById('sidebar-lb-user-plays');
    this.userTotalEl = document.getElementById('sidebar-lb-user-total');
    this.userAccEl = document.getElementById('sidebar-lb-user-acc');
    this.userGamesEl = document.getElementById('sidebar-lb-user-games');
    this.gameNameEl = document.getElementById('sidebar-lb-game-name');
    this.gamePlaysEl = document.getElementById('sidebar-lb-game-plays');
    this.gamePlayersEl = document.getElementById('sidebar-lb-game-players');
  }

  async load() {
    this.showFeedback('Loading leaderboard...', 'info');
    try {
      const r = await fetch('/api/leaderboard?game=overall&limit=50');
      const d = await r.json();
      if (!d.success) throw new Error(d.error);
      this.data = d;
      this.buildTabs();
      this.renderOverall();
      this.loadUserStats();
      this.showFeedback('Leaderboard loaded', 'info');
    } catch (e) {
      this.showFeedback('Error loading leaderboard: ' + e.message, 'incorrect');
    }
  }

  buildTabs() {
    this.tabsEl.innerHTML = '';
    const allGames = ['overall', ...GAME_TYPES];
    allGames.forEach(gt => {
      const btn = document.createElement('button');
      btn.className = 'btn sidebar-lb-tab' + (gt === this.currentGame ? ' active' : '');
      btn.innerHTML = gt === 'overall' ? '<i class="fas fa-star"></i> Overall' : (GAME_LABELS[gt] || gt);
      btn.style.margin = '2px';
      btn.style.fontSize = '0.75rem';
      btn.onclick = () => this.switchGame(gt);
      this.tabsEl.appendChild(btn);
    });
  }

  async switchGame(game) {
    this.currentGame = game;
    this.tabsEl.querySelectorAll('.sidebar-lb-tab').forEach(b => b.classList.remove('active'));
    const tabs = this.tabsEl.querySelectorAll('.sidebar-lb-tab');
    const idx = ['overall', ...GAME_TYPES].indexOf(game);
    if (tabs[idx]) tabs[idx].classList.add('active');
    if (game === 'overall') {
      this.renderOverall();
    } else {
      await this.renderGame(game);
    }
  }

  renderOverall() {
    const d = this.data;
    if (!d || !d.overall) return;
    this.gameSummaryEl.style.display = 'none';
    this._renderTable(d.overall);
  }

  async renderGame(game) {
    try {
      const r = await fetch('/api/leaderboard?game=' + game + '&limit=50');
      const d = await r.json();
      if (!d.success) throw new Error(d.error);
      const rows = d.per_game && d.per_game[game] ? d.per_game[game] : [];
      this.gameSummaryEl.style.display = 'block';
      this.gameNameEl.textContent = GAME_LABELS[game] || game;
      this.gamePlaysEl.textContent = rows.reduce((s, r) => s + r.plays, 0);
      this.gamePlayersEl.textContent = rows.length;
      this._renderTable(rows);
    } catch (e) {
      this.showFeedback('Error: ' + e.message, 'incorrect');
    }
  }

  _renderTable(rows) {
    const tbody = this.tableBody;
    tbody.innerHTML = '';
    if (!rows || rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:20px;color:#888;">No data yet. Play some games to get ranked!</td></tr>';
      return;
    }
    rows.forEach(r => {
      const tr = document.createElement('tr');
      const isMe = r.username === this.data.current_user;
      if (isMe) tr.style.background = '#fff3cd';
      const medal = r.rank === 1 ? '\uD83E\uDD47' : r.rank === 2 ? '\uD83E\uDD48' : r.rank === 3 ? '\uD83E\uDD49' : '';
      const avgPerPlay = r.plays > 0 ? (r.total_score / r.plays).toFixed(1) : '0.0';
      const lastPlayed = r.last_played ? new Date(r.last_played).toLocaleDateString() : '-';
      tr.innerHTML =
        '<td style="font-weight:bold;font-size:1rem;">' + (medal || r.rank) + '</td>' +
        '<td style="font-weight:' + (isMe ? '800' : '400') + ';">' + r.username + (isMe ? ' (you)' : '') + '</td>' +
        '<td style="text-align:right;font-weight:600;">' + r.total_score.toLocaleString() + '</td>' +
        '<td style="text-align:right;">' + r.plays + '</td>' +
        '<td style="text-align:right;">' + r.avg_accuracy + '%</td>' +
        '<td style="text-align:right;">' + r.best_score.toLocaleString() + '</td>' +
        '<td style="text-align:right;">' + avgPerPlay + '</td>' +
        '<td style="text-align:right;font-size:0.8rem;color:#888;">' + lastPlayed + '</td>';
      tbody.appendChild(tr);
    });
  }

  async loadUserStats() {
    try {
      const r = await fetch('/api/leaderboard/user');
      const d = await r.json();
      if (!d.success) return;
      this.userStatsEl.style.display = 'block';
      this.userNameEl.textContent = '\uD83D\uDC64 ' + d.username;
      this.userPlaysEl.textContent = d.overall.total_plays;
      this.userTotalEl.textContent = d.overall.total_score;
      this.userAccEl.textContent = d.overall.avg_accuracy + '%';
      this.userGamesEl.textContent = d.overall.games_unlocked;
    } catch (e) {
      console.error('User stats error:', e);
    }
  }

  showFeedback(msg, t) { this.feedbackEl.innerHTML = msg; this.feedbackEl.className = 'game-feedback feedback-' + t; }
}

window.sidebarLB = new SidebarLeaderboard();

// ============================================================
// STUDY APP — Complete Dangme Curriculum
// ============================================================

// ---- PHONETICS DATA ----

const VOWEL_BASIC    = ['a','e','ɛ','i','o','ɔ','u'];
const VOWEL_HIGH     = ['á','é','ɛ́','í','ó','ɔ́','ú'];
const VOWEL_LOW      = ['à','è','ɛ̀','ì','ò','ɔ̀','ù'];
const VOWEL_MACRON   = ['ā','ē','ɛ̄','ī','ō','ɔ̄','ū'];
const VOWEL_NASAL    = ['ã','ɛ̃','ĩ','ɔ̃','ũ'];
const VOWEL_NASALHIGH = ['ã́','ɛ̃́','ĩ́','ɔ̃́','ṹ'];
const VOWEL_NASALBAR = ['ã̄','ɛ̃̄','ĩ̄','ɔ̃̄','ũ̄'];
// A plain vowel and its low-tone (grave) spelling sound identical, so
// they are taught as one chip: "a / à".
const VOWEL_PLAINLOW = VOWEL_BASIC.map((b, i) => b + ' / ' + VOWEL_LOW[i]);
const VOWEL_GROUP_NAMES = [
  ['study-vow-plainlow', VOWEL_PLAINLOW, 'Plain'],
  ['study-vow-high', VOWEL_HIGH, 'High tone'],
  ['study-vow-macron', VOWEL_MACRON, 'Level tone'],
  ['study-vow-nasal', VOWEL_NASAL, 'Nasal'],
  ['study-vow-nasalhigh', VOWEL_NASALHIGH, 'Nasal + high'],
  ['study-vow-nasalbar', VOWEL_NASALBAR, 'Nasal + level']
];

const CONSONANTS = ['b','d','f','g','h','j','k','l','m','n','p','r','s','t','v','w','y','z'];
const CONSONANT_CLUSTERS = ['kp','kpl','ts','tsl','gb','gbl','ny','nyl','ng','ngl','ngm','ngml'];
const CONSONANT_DESC = {
  b:'as in "bed"', d:'as in "dog"', f:'as in "fun"', g:'as in "go"',
  h:'as in "hat"', j:'as in "jump"', k:'as in "kite"', l:'as in "love"',
  m:'as in "man"', n:'as in "no"', p:'as in "pen"', r:'as in "run"',
  s:'as in "sun"', t:'as in "top"', v:'as in "van"', w:'as in "we"',
  y:'as in "yes"', z:'as in "zoo"'
};

// ---- NUMBER DATA (from MODEL TRAINER.json lines 3-23) ----
const BASE_NUMS = [
  {num:1, word:'kákē'},{num:2, word:'ényɔ̃'},{num:3, word:'étɛ̃̄'},
  {num:4, word:'éywiɛ'},{num:5, word:'énũɔ̃̄'},{num:6, word:'ékpa'},
  {num:7, word:'kpaagō'},{num:8, word:'kpaanyɔ̃'},{num:9, word:'nɛ̃̄ɛ̃̄'},
  {num:10, word:'nyɔ̃ngmã́'}
];

const TENS_LIST = [
  {num:20, word:'nyĩngmí ényɔ̃'},{num:30, word:'nyĩngmí étɛ̃̄'},{num:40, word:'nyĩngmí éywiɛ'},
  {num:50, word:'nyĩngmí énũɔ̃'},{num:60, word:'nyĩngmí ékpa'},{num:70, word:'nyĩngmí kpaagō'},
  {num:80, word:'nyĩngmí kpaanyɔ̃'},{num:90, word:'nyĩngmí nɛ̃̄ɛ̃̄'}
];

// ---- EXAMPLE WORDS DATA (all entries verified in MODEL TRAINER.json) ----
const EXAMPLE_VERBS = [
  {dg:'bá', en:'come'},{dg:'hō', en:'go / leave'},{dg:'de', en:'say / tell'},
  {dg:'ye', en:'eat'},{dg:'dã', en:'drink'},{dg:'je', en:'remove / take off'},
  {dg:'pee', en:'do / make'},{dg:'nu', en:'hear'},{dg:'le', en:'know'},
  {dg:'sɔle', en:'pray'},{dg:'tsɔɔ', en:'show / teach'},{dg:'hã́', en:'give'},
  {dg:'gbe', en:'beat / kill'},{dg:'tsɛ́', en:'call'},{dg:'kpe', en:'gather / meet'},
  {dg:'fɔ́', en:'greet'},{dg:'do', en:'dance'},{dg:'nyɛ̃ɛ̃', en:'walk'},
  {dg:'bi', en:'ask'},{dg:'hla', en:'search / seek'},{dg:'ngma', en:'write'},
  {dg:'ka', en:'tempt / try / test'},{dg:'ká', en:'dry'},{dg:'kpá', en:'close / stop / finish'},
  {dg:'sɛ', en:'announce'},{dg:'gba', en:'divide / narrate / tell'},{dg:'tu fo', en:'flee / run'}
];

const EXAMPLE_EVERYDAY = [
  {dg:'we', en:'home / house'},{dg:'nyũ̄', en:'water'},{dg:'tso', en:'tree / wood'},
  {dg:'la', en:'fire'},{dg:'ngɛ', en:'be at / exist / have'},{dg:'kpakpa', en:'fine / good'},
  {dg:'sika', en:'money'},{dg:'tsũ̄', en:'room'},{dg:'mã', en:'town / country'},
  {dg:'ngo', en:'salt'},{dg:'hĩ', en:'be good / good'},{dg:'muɔ̄', en:'blood'},
  {dg:'agbo', en:'big / large'},{dg:'tsuo', en:'all / entirely'},{dg:'nɔ́ fɛɛ nɔ́', en:'everybody / everything'}
];

const EXAMPLE_BODY = [
  {dg:'yī', en:'head'},{dg:'hɛngmɛ', en:'eye'},{dg:'nya', en:'mouth'},
  {dg:'tue', en:'ear'},{dg:'nine', en:'arm / hand'},{dg:'nane', en:'foot / leg'},
  {dg:'tsui', en:'heart'},{dg:'he womi', en:'skin'},{dg:'lilɛ', en:'tongue'},
  {dg:'nyɛ̃', en:'mother'},{dg:'tsɛ̄', en:'father / owner'},{dg:'nyɛminyumu', en:'brother'},
  {dg:'nyɛmiyo', en:'sister'},{dg:'binyumu', en:'son'},{dg:'biyo', en:'daughter'},
  {dg:'weku', en:'family'},{dg:'huno', en:'husband'},{dg:'kɔni', en:'shoulder'}
];

// ---- STUDY APP CLASS ----

class StudyApp {
  constructor() {
    this._initTabs();
    this._initPhonetics();
    this._initRecordedPhonetics();
    this._initNumbering();
    this._initExamples();
    this._initConverter();
  }

  speak(chunk) { speakDangme(chunk, null); }

  // -------- PHONETICS --------

  _initPhonetics() {
    VOWEL_GROUP_NAMES.forEach(([id, chars]) => this._buildVowGrid(id, chars));
    this._buildConsGrid('study-cons', CONSONANTS);
    this._buildConsGrid('study-cons-clusters', CONSONANT_CLUSTERS);
  }

  _initRecordedPhonetics() {
    const el = document.getElementById('study-phon-rec');
    if (!el) return;
    fetch('/api/study/phonetics')
      .then(r => r.json())
      .then(d => {
        if (!d.success) throw new Error(d.error || 'Failed to load recorded phonetics');
        el.style.display = 'block';
        const loading = document.getElementById('study-phon-loading');
        if (loading) loading.remove();
        const allStems = [];
        d.groups.forEach(g => {
          const label = document.createElement('div');
          label.style.cssText = 'font-size:0.82rem;font-weight:600;color:var(--primary);margin-bottom:6px;';
          label.textContent = g.onset === 'Vowels' ? 'Vowels (recorded)' : g.onset + ' — recorded syllables';
          el.appendChild(label);
          const row = document.createElement('div');
          row.style.cssText = 'display:flex;flex-wrap:wrap;gap:3px;margin-bottom:10px;';
          g.items.forEach(it => {
            const btn = document.createElement('button');
            btn.textContent = it.label;
            btn.title = 'Play recording: ' + it.label;
            btn.className = 'btn btn-sm';
            btn.style.cssText = 'font-size:1.05rem;padding:2px 8px;border:1px solid var(--border-color);border-radius:5px;background:white;cursor:pointer;';
            btn.addEventListener('click', () => {
              this.speakRecording(it.play);
              btn.style.background = '#d4edda'; btn.style.borderColor = '#28a745';
              setTimeout(() => { btn.style.background = 'white'; btn.style.borderColor = 'var(--border-color)'; }, 400);
            });
            row.appendChild(btn);
            allStems.push(it.play);
          });
          el.appendChild(row);
        });
        this._preloadRecordings([...new Set(allStems)].slice(0, 120));
      })
      .catch(e => {
        const loading = document.getElementById('study-phon-loading');
        if (loading) loading.innerHTML = '<i class="fas fa-exclamation-triangle"></i> Failed to load recorded phonetics: ' + e.message;
      });
  }

  getRecordingAudio(stem) {
    if (!this._audioCache) this._audioCache = new Map();
    let a = this._audioCache.get(stem);
    if (!a) {
      a = new Audio('/audio_files/' + encodeURIComponent(stem) + '.wav');
      a.preload = 'auto';
      this._audioCache.set(stem, a);
    }
    return a;
  }

  speakRecording(stem) {
    this.getRecordingAudio(stem).play().catch(() => this.speak(stem));
  }

  _preloadRecordings(stems) {
    // Buffer recordings in the background, a few at a time, so the
    // first click on any syllable plays instantly.
    let i = 0;
    const step = () => {
      stems.slice(i, i + 8).forEach(s => this.getRecordingAudio(s));
      i += 8;
      if (i < stems.length) setTimeout(step, 300);
    };
    setTimeout(step, 800);
  }

  _buildVowGrid(id, chars) {
    const el = document.getElementById(id);
    if (!el || el.dataset.built) return;
    el.dataset.built = '1';
    chars.forEach(ch => {
      const btn = document.createElement('button');
      btn.textContent = ch;
      btn.title = ch;
      btn.className = 'btn btn-sm';
      btn.style.cssText = 'font-size:1.2rem;padding:2px 10px;border:1px solid var(--border-color);border-radius:5px;background:white;cursor:pointer;';
      btn.addEventListener('click', () => {
        this.speak(ch.split(' / ')[0]);
        btn.style.background = '#d4edda'; btn.style.borderColor = '#28a745';
        setTimeout(() => { btn.style.background = 'white'; btn.style.borderColor = 'var(--border-color)'; }, 400);
      });
      el.appendChild(btn);
    });
  }

  _buildConsGrid(id, chars) {
    const el = document.getElementById(id);
    if (!el || el.dataset.built) return;
    el.dataset.built = '1';
    chars.forEach(ch => {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:1px;';
      const btn = document.createElement('button');
      btn.textContent = ch;
      btn.className = 'btn btn-sm';
      btn.style.cssText = 'font-size:1.3rem;padding:2px 10px;min-width:38px;border:1px solid var(--border-color);border-radius:5px;background:white;cursor:pointer;';
      const lbl = document.createElement('div');
      lbl.style.cssText = 'font-size:0.6rem;color:#888;text-align:center;line-height:1.1;';
      lbl.textContent = ch === 'ŋ' ? 'ng' : ch === 'ɲ' ? 'ny' : ch;
      btn.addEventListener('click', () => {
        this.speak(ch);
        btn.style.background = '#d4edda'; btn.style.borderColor = '#28a745';
        setTimeout(() => { btn.style.background = 'white'; btn.style.borderColor = 'var(--border-color)'; }, 400);
      });
      wrap.appendChild(btn);
      wrap.appendChild(lbl);
      el.appendChild(wrap);
    });
  }

  // -------- NUMBERING (expandable) --------

  _initNumbering() {
    // Lesson 1: 1-10 (all shown, no expansion)
    this._buildNumGrid('study-num-basic', BASE_NUMS);

    // Lesson 2: 11-19 (all shown, no expansion)
    const teens = [];
    for (let i = 11; i <= 19; i++) {
      const unit = BASE_NUMS[i - 11];
      teens.push({num:i, word:`nyɔ̃ngmã́ kɛ ${unit.word}`});
    }
    this._buildNumGrid('study-num-teens', teens);

    // Lesson 3: Tens anchors -> expand to show each ten-range
    this._buildExpandableGrid('study-num-tens', TENS_LIST, 1);

    // Lesson 4: Hundred anchors -> expand to 100-199, 200-299 etc.
    const hundredAnchors = [];
    for (let h = 100; h <= 900; h += 100)
      hundredAnchors.push({num: h, word: h === 100 ? 'lafá' : `lafá ${['ényɔ̃','étɛ̃̄','éywiɛ','énũɔ̃̄','ékpa','kpaagō','kpaanyɔ̃','nɛ̃̄ɛ̃̄'][h/100-2]}`});
    this._buildExpandableGrid('study-num-hundreds', hundredAnchors, 2);

    // Lesson 5: Thousand anchors -> expand to 1000-1999 etc.
    const thousandAnchors = [
      {num: 1000, word: 'akpé'},{num: 2000, word: 'akpé ényɔ̃'},{num: 3000, word: 'akpé étɛ̃̄'},
      {num: 4000, word: 'akpé éywiɛ'},{num: 5000, word: 'akpé énũɔ̃̄'},{num: 6000, word: 'akpé ékpa'},
      {num: 7000, word: 'akpé kpaagō'},{num: 8000, word: 'akpé kpaanyɔ̃'},{num: 9000, word: 'akpé nɛ̃̄ɛ̃̄'},
      {num: 10000, word: 'akpé nyɔ̃ngmã́'},{num: 100000, word: 'akpé lafá'},{num: 1000000, word: 'ayɔ'}
    ];
    this._buildExpandableGrid('study-num-thousands', thousandAnchors, 3);
  }

  // Build a static grid of number cards (non-expandable, just click-to-speak)
  _buildNumGrid(id, items) {
    const el = document.getElementById(id);
    if (!el || el.dataset.built) return;
    el.dataset.built = '1';
    items.forEach(item => {
      const card = document.createElement('div');
      card.className = 'study-num-card';
      card.style.cssText = 'background:white;border:1px solid var(--border-color);border-radius:8px;padding:7px 10px;display:flex;flex-direction:column;cursor:pointer;transition:all 0.15s;';
      card.innerHTML = `<div style="font-weight:700;font-size:1rem;color:var(--primary);">${item.num}</div><div style="font-size:0.88rem;color:var(--gradient-start);font-weight:500;">${item.word}</div>`;
      card.addEventListener('click', () => {
        this.speak(item.word);
        card.style.background = '#fff3cd'; card.style.borderColor = '#ffc107';
        setTimeout(() => { card.style.background = 'white'; card.style.borderColor = 'var(--border-color)'; }, 500);
      });
      el.appendChild(card);
    });
  }

  // Build expandable anchor cards
  /* ============================================================
     NUMBER EXPLORER — collapse performance engine
     ------------------------------------------------------------
     Fixes lag/freeze when opening large number branches:
       1. ACCORDION   — only one branch stays open per level.
       2. PRUNING     — closing a branch removes its generated nodes
                        (fetched data stays cached), keeping DOM tiny.
       3. CHUNKING    — leaf rows are painted in animation-frame
                        batches so the UI thread never blocks.
       4. FETCH CACHE — every number range is requested once.
     ============================================================ */
  _initBranchState() {
    if (!this._branchGroups) this._branchGroups = new Map(); // sibling group -> open branch
    if (!this._rangeCache)   this._rangeCache   = new Map(); // 'start-end' -> items
  }

  _flashStudyCard(card) {
    card.style.background = '#fff3cd'; card.style.borderColor = '#ffc107';
    setTimeout(() => { card.style.background = 'white'; card.style.borderColor = 'var(--border-color)'; }, 450);
  }

  _makeAnchorCard(num, word, expandable) {
    const card = document.createElement('div');
    card.className = 'study-num-card';
    card.style.cssText = 'background:white;border:1px solid var(--border-color);border-radius:8px;padding:7px 10px;display:flex;flex-direction:column;cursor:pointer;transition:all 0.15s;';
    card.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><div><div style="font-weight:700;font-size:1rem;color:var(--primary);">${num.toLocaleString()}</div>` +
      (word ? `<div style="font-size:0.88rem;color:var(--gradient-start);font-weight:500;">${word}</div>` : '') +
      `</div>${expandable ? '<i class="fas fa-chevron-right" style="color:#b9ab97;font-size:0.78rem;transition:transform 0.2s ease;flex-shrink:0;"></i>' : ''}</div>`;
    return card;
  }

  _buildExpandableGrid(id, anchors, level) {
    const el = document.getElementById(id);
    if (!el || el.dataset.built) return;
    el.dataset.built = '1';
    this._initBranchState();
    anchors.forEach(a => {
      const step = Math.pow(10, level);
      const expandable = (a.num + step - 1) > a.num;
      const wrapper = document.createElement('div');
      wrapper.style.cssText = 'margin-bottom:4px;';
      const card = this._makeAnchorCard(a.num, a.word, expandable);
      const subContainer = document.createElement('div');
      subContainer.style.cssText = 'display:none;margin-top:6px;';
      if (expandable) {
        const branch = { groupEl: el, card, sub: subContainer, level,
                         start: a.num, end: a.num + step - 1,
                         loaded: false, loading: false, open: false };
        card.addEventListener('click', (e) => { e.stopPropagation(); this._toggleBranch(branch); });
      } else {
        card.addEventListener('click', () => { this.speak(a.word); this._flashStudyCard(card); });
      }
      wrapper.appendChild(card);
      wrapper.appendChild(subContainer);
      el.appendChild(wrapper);
    });
  }

  _toggleBranch(branch) {
    this._initBranchState();
    if (branch.loading) return;                 // ignore clicks mid-load
    if (branch.open) { this._closeBranch(branch); return; }
    const prev = this._branchGroups.get(branch.groupEl);
    if (prev && prev !== branch) this._closeBranch(prev);   // accordion
    this._branchGroups.set(branch.groupEl, branch);
    branch.open = true;
    branch.card.style.borderLeft = '3px solid var(--accent)';
    branch.card.style.background = '#fffdf8';
    const chev = branch.card.querySelector('.fa-chevron-right');
    if (chev) chev.style.transform = 'rotate(90deg)';
    branch.sub.style.display = 'block';
    if (!branch.loaded) this._fillBranch(branch);
  }

  _closeBranch(branch) {
    branch.open = false;
    branch.loading = false;
    branch.card.style.borderLeft = '1px solid var(--border-color)';
    branch.card.style.background = 'white';
    const chev = branch.card.querySelector('.fa-chevron-right');
    if (chev) chev.style.transform = 'rotate(0deg)';
    branch.sub.style.display = 'none';
    branch.sub.innerHTML = '';                  // prune generated nodes
    branch.loaded = false;                      // rebuilt instantly from cache
    const cur = this._branchGroups.get(branch.groupEl);
    if (cur === branch) this._branchGroups.delete(branch.groupEl);
  }

  async _fetchRange(start, end) {
    const key = start + '-' + end;
    if (this._rangeCache.has(key)) return this._rangeCache.get(key);
    const r = await fetch(`/api/study/number-translate-range?start=${start}&end=${end}`);
    const d = await r.json();
    if (!d.success) throw new Error(d.error || 'Failed to load numbers');
    this._rangeCache.set(key, d.results);
    return d.results;
  }

  _renderLeafRows(branch, grid, items, offset) {
    const CHUNK = 30;
    let i = offset;
    const paint = () => {
      if (!branch.open) return;                 // closed mid-render: stop painting
      const frag = document.createDocumentFragment();
      const stop = Math.min(i + CHUNK, items.length);
      for (; i < stop; i++) {
        const item = items[i];
        const card = document.createElement('div');
        card.style.cssText = 'background:#fffdf8;border:1px solid #eee6d8;border-radius:5px;padding:3px 6px;display:flex;flex-direction:column;cursor:pointer;transition:border-color 0.12s ease;';
        card.innerHTML = `<span style="font-weight:600;color:var(--primary);">${item.number.toLocaleString()}</span><span style="color:var(--gradient-start);font-size:0.68rem;word-break:break-word;">${item.dangme}</span>`;
        card.addEventListener('click', (e) => {
          e.stopPropagation();
          this.speak(item.dangme);
          card.style.borderColor = 'var(--accent)';
          setTimeout(() => { card.style.borderColor = '#eee6d8'; }, 350);
        });
        frag.appendChild(card);
      }
      grid.appendChild(frag);
      if (i < items.length) requestAnimationFrame(paint);
    };
    requestAnimationFrame(paint);
  }

  async _fillBranch(branch) {
    const { sub, level, start, end } = branch;
    branch.loading = true;
    sub.innerHTML = '<div style="font-size:0.75rem;color:#888;padding:4px;display:flex;align-items:center;gap:6px;"><i class="fas fa-spinner fa-spin"></i> Loading\u2026</div>';

    if (level === 1) {
      // Leaf level — fetch real Dangme words and paint chunk-by-chunk.
      try {
        const items = await this._fetchRange(start, end);
        if (!branch.open) { branch.loading = false; return; }
        sub.innerHTML = '';
        const grid = document.createElement('div');
        grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:4px;padding-left:12px;border-left:2px solid #e7dfd2;';
        sub.appendChild(grid);
        this._renderLeafRows(branch, grid, items, 0);
        branch.loaded = true;
      } catch (e) {
        sub.innerHTML = `<div style="font-size:0.72rem;color:red;padding:4px;">Error: ${e.message}</div>`;
      }
      branch.loading = false;
      return;
    }

    // Intermediate level — build sub-anchors client-side (no fetch needed).
    sub.innerHTML = '';
    const col = document.createElement('div');
    col.style.cssText = 'display:flex;flex-direction:column;gap:2px;padding-left:12px;border-left:2px solid #e7dfd2;';
    const subStep = Math.pow(10, level - 1);
    for (let n = start; n <= end; n += subStep) {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'margin-bottom:2px;';
      const head = this._makeAnchorCard(n, '', true);
      head.style.padding = '5px 8px';
      head.querySelector('div > div:first-child').style.fontSize = '0.92rem';
      const subBox = document.createElement('div');
      subBox.style.cssText = 'display:none;margin-top:2px;';
      const subEnd = Math.min(n + subStep - 1, end);
      const subBranch = { groupEl: col, card: head, sub: subBox,
                          level: level - 1, start: n, end: subEnd,
                          loaded: false, loading: false, open: false };
      head.addEventListener('click', (e) => { e.stopPropagation(); this._toggleBranch(subBranch); });
      wrap.appendChild(head);
      wrap.appendChild(subBox);
      col.appendChild(wrap);
    }
    sub.appendChild(col);
    branch.loaded = true;
    branch.loading = false;
  }

  // -------- EXAMPLES --------

  _initExamples() {
    this._buildExGrid('study-ex-verbs', EXAMPLE_VERBS);
    this._buildExGrid('study-ex-everyday', EXAMPLE_EVERYDAY);
    this._buildExGrid('study-ex-body', EXAMPLE_BODY);
  }

  _buildExGrid(id, items) {
    const el = document.getElementById(id);
    if (!el || el.dataset.built) return;
    el.dataset.built = '1';
    items.forEach(item => {
      const card = document.createElement('div');
      card.style.cssText = 'background:white;border:1px solid var(--border-color);border-radius:8px;padding:8px 10px;display:flex;justify-content:space-between;align-items:center;gap:6px;cursor:pointer;transition:all 0.15s;';
      const left = document.createElement('div');
      left.style.cssText = 'display:flex;flex-direction:column;flex:1;';
      const dgWord = document.createElement('div');
      dgWord.style.cssText = 'font-size:1rem;font-weight:600;color:var(--gradient-start);';
      dgWord.textContent = item.dg;
      left.appendChild(dgWord);
      const right = document.createElement('div');
      right.style.cssText = 'display:flex;align-items:center;gap:6px;';
      const en = document.createElement('div');
      en.style.cssText = 'font-size:0.85rem;color:var(--primary);text-align:right;';
      en.textContent = item.en;
      const audioBtn = document.createElement('button');
      audioBtn.innerHTML = '<i class="fas fa-volume-up"></i>';
      audioBtn.className = 'btn btn-sm btn-outline-primary';
      audioBtn.style.cssText = 'padding:2px 8px;';
      audioBtn.addEventListener('click', (e) => { e.stopPropagation(); this.speak(item.dg); });
      right.appendChild(en);
      right.appendChild(audioBtn);
      card.appendChild(left);
      card.appendChild(right);
      card.addEventListener('click', () => {
        this.speak(item.dg);
        card.style.background = '#fff3cd'; card.style.borderColor = '#ffc107';
        setTimeout(() => { card.style.background = 'white'; card.style.borderColor = 'var(--border-color)'; }, 500);
      });
      el.appendChild(card);
    });
  }

  // -------- TABS --------

  _initTabs() {
    document.querySelectorAll('.study-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.study-tab').forEach(t => { t.classList.remove('active'); t.classList.remove('btn-primary'); t.classList.add('btn-outline-primary'); });
        tab.classList.add('active'); tab.classList.remove('btn-outline-primary'); tab.classList.add('btn-primary');
        document.querySelectorAll('.study-section').forEach(s => s.style.display = 'none');
        const section = document.getElementById('study-' + tab.dataset.section);
        if (section) section.style.display = 'block';
        const scroll = document.getElementById('study-scroll');
        if (scroll) scroll.scrollTop = 0;
      });
    });
  }

  // -------- NUMBER CONVERTER --------

  _initConverter() {
    const input = document.getElementById('study-number-input');
    if (input) input.addEventListener('keydown', e => { if (e.key === 'Enter') this.convertNumber(); });
  }

  async convertNumber() {
    const input = document.getElementById('study-number-input');
    const val = input.value.trim();
    if (!val) return;
    const dangmeEl = document.getElementById('study-number-dangme');
    const englishEl = document.getElementById('study-number-english');
    const resultEl = document.getElementById('study-number-result');
    try {
      const r = await fetch('/api/study/number-translate?number=' + encodeURIComponent(val));
      const d = await r.json();
      if (d.success) {
        dangmeEl.textContent = d.dangme;
        englishEl.textContent = `${d.english} (${d.number})`;
        resultEl.style.display = 'block';
      } else {
        dangmeEl.textContent = 'Error: ' + (d.error || 'unknown');
        resultEl.style.display = 'block';
      }
    } catch (e) {
      dangmeEl.textContent = 'Error: ' + e.message;
      resultEl.style.display = 'block';
    }
  }

  speakNumber() {
    const word = document.getElementById('study-number-dangme').textContent;
    if (word && !word.startsWith('Error')) this.speak(word);
  }
}

window.studyApp = new StudyApp();

async function recordGameSession(gameType, score, totalQuestions, correctAnswers) {
  try {
    await fetch('/api/game/record', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        game_type: gameType,
        score: score || 0,
        total_questions: totalQuestions || 0,
        correct_answers: correctAnswers || 0
      })
    });
  } catch (e) {
    console.error('Failed to record game session:', e);
  }
}

// Initialize games
window.pronunciationGame = new DangmePronunciationGame();
window.synonymsGame = new DangmeSynonymsGame();
window.pictureGame = new DangmePictureGame();
window.mentionGame = new DangmeMentionGame();

// ============================================================
// ROLE SELECTION MODAL
// ============================================================
(function() {
  const roleModal = document.getElementById('roleModal');
  const roleForm = document.getElementById('roleForm');
  const roleContinueBtn = document.getElementById('roleContinueBtn');
  const roleSkipLink = document.getElementById('roleSkipLink');
  const roleCards = roleModal.querySelectorAll('.role-card');

  roleCards.forEach(function(card) {
    card.addEventListener('click', function() {
      roleCards.forEach(function(c) { c.classList.remove('selected'); });
      this.classList.add('selected');
      this.querySelector('input[type="radio"]').checked = true;
      roleContinueBtn.disabled = false;
    });
  });

  roleForm.addEventListener('submit', async function(e) {
    e.preventDefault();
    const selected = roleModal.querySelector('input[name="user_role"]:checked');
    if (!selected) return;
    roleContinueBtn.disabled = true;
    roleContinueBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
    try {
      await fetch('/choose-role', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'user_type=' + encodeURIComponent(selected.value)
      });
      localStorage.setItem('user_role', selected.value);
      roleModal.classList.remove('open');
      applyUserRoleView(selected.value);
    } catch(e) {
      roleContinueBtn.disabled = false;
      roleContinueBtn.innerHTML = 'Continue <i class="fas fa-arrow-right"></i>';
    }
  });

  roleSkipLink.addEventListener('click', function(e) {
    e.preventDefault();
    localStorage.setItem('user_role', 'general');
    roleModal.classList.remove('open');
    applyUserRoleView('general');
  });

  // Show role modal on first visit if not set
  function checkUserRole() {
    fetch('/api/user/role')
      .then(function(r) { return r.json(); })
      .then(function(data) {
        const role = data.user_type || 'general';
        localStorage.setItem('user_role', role);
        if (role === 'general' || !role) {
          // Check if they've already seen it
          if (!localStorage.getItem('role_seen')) {
            roleModal.classList.add('open');
            localStorage.setItem('role_seen', 'true');
          }
        }
        applyUserRoleView(role);
      })
      .catch(function() {
        const stored = localStorage.getItem('user_role') || 'general';
        applyUserRoleView(stored);
      });
  }

  // Apply role-based view
  window.applyUserRoleView = function(role) {
    const modeSelectionTitle = document.getElementById('modeSelectionTitle');
    modeSelectionTitle.textContent = role === 'student' ? 'Your Learning Dashboard' : 'Choose Your Mode';
  };

  window.openStudy = function() {
    window.location.href = '/study';
  };

  // ===== SUBJECT GAMES DATA =====
  window.SUBJECTS_DATA = {
    'language-basics': {
      name: 'Language Basics', icon: 'fas fa-font', color: '#4CAF50',
      desc: 'Master the alphabet, pronunciation, and core vocabulary',
      games: [
        { name: 'Pronunciation Game', icon: 'fas fa-gamepad', mode: 'game', desc: 'Test your Dãngme listening and spelling skills' },
        { name: 'Picture & Names Game', icon: 'fas fa-image', mode: 'picture', desc: 'Learn words through images' },
        { name: 'Vocabulary Game', icon: 'fas fa-book', mode: 'vocab', desc: 'Practice common Dangme words' },
        { name: 'Smart Flashcards', icon: 'fas fa-layer-group', mode: 'flashcard', desc: 'Build vocabulary with spaced repetition' },
        { name: 'Synonyms Game', icon: 'fas fa-equals', mode: 'synonyms', desc: 'Test knowledge of words with similar meanings' },
        { name: 'Mention Mode', icon: 'fas fa-microphone', mode: 'mention', desc: 'Listen to pronunciation and repeat it' }
      ]
    },
    'numbers-math': {
      name: 'Numbers & Math', icon: 'fas fa-calculator', color: '#2196F3',
      desc: 'Learn numbers, counting, and basic math in Dangme',
      games: [
        { name: 'Numbering Game', icon: 'fas fa-calculator', mode: 'number', desc: 'Master numbers up to 1,000,000+' },
        { name: 'Math in Dãngme', icon: 'fas fa-plus-minus', mode: 'math', desc: 'Solve math problems in Dangme' },
        { name: 'Currency Game', icon: 'fas fa-coins', mode: 'currency', desc: 'Test your knowledge of historical Dãngme currency values' },
        { name: 'Matching Race', icon: 'fas fa-stopwatch', mode: 'matching-race', desc: 'Match Dangme words to numerals before time runs out' }
      ]
    },
    'word-games': {
      name: 'Word Games', icon: 'fas fa-puzzle-piece', color: '#9C27B0',
      desc: 'Fun word puzzles and vocabulary challenges',
      games: [
        { name: 'Word Scramble', icon: 'fas fa-random', mode: 'word-scramble', desc: 'Unscramble letters to form a valid Dãngme word' },
        { name: 'Dãngme Boggle', icon: 'fas fa-search', mode: 'boggle', desc: 'Find hidden Dãngme words in a dynamic board' },
        { name: 'Hangman', icon: 'fas fa-skull', mode: 'hangman', desc: 'Guess the Dãngme word one letter at a time' },
        { name: 'Word Ladder', icon: 'fas fa-stairs', mode: 'word-ladder', desc: 'Change one letter at a time to reach the target word' },
        { name: 'Word Families', icon: 'fas fa-sitemap', mode: 'word-families', desc: 'Learn Dãngme words by themed categories' },
        { name: 'Compound Words', icon: 'fas fa-link', mode: 'compound-word', desc: 'Identify compound words built from Dãngme roots' }
      ]
    },
    'grammar': {
      name: 'Grammar', icon: 'fas fa-check-double', color: '#FF9800',
      desc: 'Master Dangme grammar, verbs, and sentence structure',
      games: [
        { name: 'Verb Conjugation', icon: 'fas fa-code-branch', mode: 'verb-conjugation', desc: 'Select the correct conjugated form for each tense' },
        { name: 'Noun Classes', icon: 'fas fa-tags', mode: 'noun-class', desc: 'Identify the noun class of a Dãngme word' },
        { name: 'Preposition Practice', icon: 'fas fa-arrow-right', mode: 'preposition', desc: 'Complete sentences with the correct preposition' },
        { name: 'Sentence Builder', icon: 'fas fa-align-left', mode: 'sentence-builder', desc: 'Arrange words into the correct Dãngme sentence' },
        { name: 'Fill in the Blank', icon: 'fas fa-underline', mode: 'fill-blank', desc: 'Complete Dãngme sentences with the missing word' }
      ]
    },
    'speaking-listening': {
      name: 'Speaking & Listening', icon: 'fas fa-headphones', color: '#E91E63',
      desc: 'Improve pronunciation and listening comprehension',
      games: [
        { name: 'Typing Tutor', icon: 'fas fa-keyboard', mode: 'typing', desc: 'Practice typing Dãngme words against the clock' },
        { name: 'Memory Match', icon: 'fas fa-brain', mode: 'memory-match', desc: 'Flip cards to match words with translations' },
        { name: 'Minimal Pairs', icon: 'fas fa-ear-listen', mode: 'minimal-pairs', desc: 'Distinguish similar Dãngme sounds and tones' }
      ]
    },
    'advanced': {
      name: 'Advanced Topics', icon: 'fas fa-star', color: '#607D8B',
      desc: 'Time, antonyms, crosswords, and daily challenges',
      games: [
        { name: 'Time & Seasons', icon: 'fas fa-calendar-alt', mode: 'time-seasons', desc: 'Learn vocabulary for days, months, seasons, and time' },
        { name: 'Antonym Match', icon: 'fas fa-arrows-alt-h', mode: 'antonym', desc: 'Find the opposite of the given Dãngme word' },
        { name: 'Crossword Puzzle', icon: 'fas fa-th', mode: 'crossword', desc: 'Fill in Dãngme words using English hints' },
        { name: 'Daily Challenge', icon: 'fas fa-calendar-day', mode: 'daily-challenge', desc: 'Complete today\'s Dãngme challenge' },
        { name: 'Marketplace Dialogues', icon: 'fas fa-store', mode: 'marketplace', desc: 'Navigate real-world Dãngme marketplace scenarios' }
      ]
    },
    'tools': {
      name: 'Text & Tools', icon: 'fas fa-wrench', color: '#00897B',
      desc: 'Text-to-speech, chatbot, and study resources',
      games: [
        { name: 'Text-to-Speech', icon: 'fas fa-microphone-alt', mode: 'tts', desc: 'Convert Dãngme text to speech with multiple voices' },
        { name: 'Translation', icon: 'fas fa-language', mode: 'translation', desc: 'Translate between Dãngme and English with pronunciation' },
        { name: 'AI Chatbot', icon: 'fas fa-robot', mode: 'chat', desc: 'Chat with an AI assistant in Dangme or English' },
        { name: 'Lessons & Study', icon: 'fas fa-book-open', mode: 'study', desc: 'Structured lessons and study materials' }
      ]
    }
  };

  // ===== SUBJECT OVERVIEW / GAMES VIEW =====
  window.showSubjectOverview = function() {
    document.getElementById('subjectOverview').style.display = 'block';
    document.getElementById('subjectGamesView').style.display = 'none';
  };

  window.showSubjectGames = function(slug) {
    var sub = window.SUBJECTS_DATA[slug];
    if (!sub) return;

    var overview = document.getElementById('subjectOverview');
    var view = document.getElementById('subjectGamesView');
    overview.style.display = 'none';
    view.style.display = 'block';

    document.getElementById('subjectHeroIcon').style.background = sub.color + '26';
    document.getElementById('subjectHeroIcon').innerHTML = '<i class="' + sub.icon + '" style="color:' + sub.color + ';"></i>';
    document.getElementById('subjectHeroTitle').textContent = sub.name;
    document.getElementById('subjectHeroDesc').textContent = sub.desc;

    var grid = document.getElementById('gamesGrid');
    var html = '';
    sub.games.forEach(function(game) {
      var isStudy = game.mode === 'study';
      var modeStr = game.mode.replace(/'/g, "\\'");
      var onclick = isStudy ? 'window.openStudy()' : 'selectMode(\'' + modeStr + '\')';
      html +=
        '<div class="game-card" onclick="' + onclick + '">' +
          '<div class="game-card-top">' +
            '<div class="game-icon-box" style="background:' + sub.color + '26;">' +
              '<i class="' + game.icon + '" style="color:' + sub.color + ';"></i>' +
            '</div>' +
            '<h3>' + game.name + '</h3>' +
          '</div>' +
          '<p>' + game.desc + '</p>' +
          '<span class="play-btn">' + (isStudy ? 'Open <i class="fas fa-book-open" style="font-size:0.65rem;"></i>' : 'Play <i class="fas fa-play" style="font-size:0.65rem;"></i>') + '</span>' +
        '</div>';
    });
    grid.innerHTML = html;

    view.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  document.addEventListener('DOMContentLoaded', checkUserRole);
})();

// ============================================================
// ADD USER ROLE API ENDPOINT (client-side helper)
// ============================================================
// The backend /api/user/role endpoint is expected to return { user_type: 'student'|'general' }
// If it doesn't exist, we handle the error gracefully.

// ============================================================
// FIRST-TIME ONBOARDING TOUR (non-blocking, once per browser)
// ============================================================
(function () {
  var KEY = 'dangme_onboarded_v1';
  try {
    if (localStorage.getItem(KEY)) return;
  } catch (e) { return; }

  var overlay = document.getElementById('onboardingOverlay');
  var iconEl = document.getElementById('onboardingIcon');
  var titleEl = document.getElementById('onboardingTitle');
  var textEl = document.getElementById('onboardingText');
  var dotsEl = document.getElementById('onboardingDots');
  var nextBtn = document.getElementById('onboardingNext');
  var skipBtn = document.getElementById('onboardingSkip');
  var closeBtn = document.getElementById('onboardingClose');
  if (!overlay || !iconEl || !titleEl || !textEl || !dotsEl || !nextBtn || !skipBtn) return;

  var steps = [
{ icon: '<i class="fas fa-graduation-cap"></i>', title: 'Welcome to Dãngme Kãnélɔ!', text: 'Learn Dangme words, numbers and culture — one tap at a time.' },
{ icon: '<i class="fas fa-book-open"></i>', title: 'Study', text: 'Open Study to type words and numbers, see them in Dangme, and hear how they sound.' },
{ icon: '<i class="fas fa-gamepad"></i>', title: 'Play', text: 'Pick a game from the menu — pictures, numbers, math, currency and more.' },
{ icon: '<i class="fas fa-volume-up"></i>', title: 'Listen', text: 'Tap any speaker icon to hear Dangme pronunciation. Listen, repeat, learn!' }
  ];
  var idx = 0;

  function done() {
    overlay.hidden = true;
    try { localStorage.setItem(KEY, '1'); } catch (e) {}
  }

  function render() {
    var s = steps[idx];
    iconEl.innerHTML = s.icon;
    titleEl.textContent = s.title;
    textEl.textContent = s.text;
    dotsEl.innerHTML = '';
    steps.forEach(function (_, i) {
      var d = document.createElement('span');
      d.className = 'onboarding-dot' + (i === idx ? ' active' : '');
      dotsEl.appendChild(d);
    });
    nextBtn.textContent = idx === steps.length - 1 ? 'Got it!' : 'Next';
  }

  nextBtn.addEventListener('click', function () {
    if (idx < steps.length - 1) { idx++; render(); } else { done(); }
  });
  skipBtn.addEventListener('click', done);
  if (closeBtn) closeBtn.addEventListener('click', done);
  overlay.addEventListener('click', function (e) { if (e.target === overlay) done(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !overlay.hidden) done(); });

  setTimeout(function () {
    overlay.hidden = false;
    render();
  }, 800);
})();

// ============================================================
// DEVICE-AWARE UI ADJUSTMENTS
// Reads device classes set by device.js and applies intelligent
// UI/UX adjustments for the current device context.
// ============================================================
(function () {
  'use strict';

  var html = document.documentElement;

  // ── 1. Font scaling: adjust root font-size for device ──
  function applyDeviceFontScale() {
    var scale = parseFloat(html.style.getPropertyValue('--device-font-scale')) || 1;
    // Apply to root for cascade (phones get slightly smaller, tablets slightly larger)
    document.documentElement.style.fontSize = (16 * scale) + 'px';
  }

  // ── 2. Touch scroll optimization ──
  function optimizeTouchScroll() {
    if (!html.classList.contains('input-touch')) return;

    // Enable momentum scrolling on iOS
    document.body.style.webkitOverflowScrolling = 'touch';

    // Prevent 300ms click delay on touch devices
    // (already handled by touch-action: manipulation in CSS, but reinforce)

    // Add passive touch listeners for better scroll performance
    var scrollContainers = document.querySelectorAll('.chat-messages, .game-container, .fs-active');
    scrollContainers.forEach(function (el) {
      el.style.webkitOverflowScrolling = 'touch';
    });
  }

  // ── 3. Prevent accidental zoom on double-tap ──
  function preventAccidentalZoom() {
    if (!html.classList.contains('input-touch')) return;

    var lastTap = 0;
    document.addEventListener('touchend', function (e) {
      var now = Date.now();
      if (now - lastTap < 300) {
        e.preventDefault();
      }
      lastTap = now;
    }, { passive: false });
  }

  // ── 4. Device-specific game card interaction ──
  function optimizeGameCards() {
    var cards = document.querySelectorAll('.game-card, .subject-card');

    if (html.classList.contains('input-touch')) {
      // Touch: use active state for visual feedback instead of hover
      cards.forEach(function (card) {
        card.addEventListener('touchstart', function () {
          this.style.transform = 'scale(0.97)';
          this.style.transition = 'transform 0.1s ease';
        }, { passive: true });
        card.addEventListener('touchend', function () {
          var el = this;
          el.style.transform = '';
          setTimeout(function () { el.style.transition = ''; }, 150);
        }, { passive: true });
      });
    }
  }

  // ── 5. Orientation change handling ──
  function handleOrientationChange() {
    // Scroll to top on orientation change to prevent layout issues
    window.addEventListener('orientationchange', function () {
      setTimeout(function () {
        window.scrollTo(0, 0);
      }, 300);
    });
  }

  // ── 6. Connection-aware loading ──
  function optimizeForConnection() {
    if (html.classList.contains('save-data') || html.classList.contains('net-slow')) {
      // Reduce animations on slow connections
      html.classList.add('prefers-reduced-motion');
    }
  }

  // ── 7. PWA fullscreen mode adjustments ──
  function adjustForPWA() {
    if (html.classList.contains('pwa-standalone')) {
      // Add extra padding for status bar on PWA
      document.body.style.paddingTop = 'env(safe-area-inset-top)';
    }
  }

  // ── 8. High-DPR display optimization ──
  function optimizeForDPR() {
    var dpr = parseFloat(html.getAttribute('data-device-dpr')) || 1;
    if (dpr >= 3) {
      // High-DPR: use subpixel rendering for smoother text
      document.body.style.webkitFontSmoothing = 'antialiased';
      document.body.style.MozOsxFontSmoothing = 'grayscale';
    }
  }

  // ── Initialize all device optimizations ──
  function initDeviceOptimizations() {
    applyDeviceFontScale();
    optimizeTouchScroll();
    preventAccidentalZoom();
    optimizeGameCards();
    handleOrientationChange();
    optimizeForConnection();
    adjustForPWA();
    optimizeForDPR();
  }

  // Run after DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDeviceOptimizations);
  } else {
    initDeviceOptimizations();
  }

  // Re-apply on device change (resize, fold, etc.)
  var reapplyTimer = null;
  var observer = new MutationObserver(function () {
    clearTimeout(reapplyTimer);
    reapplyTimer = setTimeout(function () {
      applyDeviceFontScale();
      optimizeTouchScroll();
      optimizeGameCards();
    }, 200);
  });
  observer.observe(html, { attributes: true, attributeFilter: ['class'] });
})();