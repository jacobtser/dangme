/**
 * ============================================================
 * AIService.js — Centralized Puter.js AI Module
 * ============================================================
 *
 * A reusable, production-ready service layer that wraps Puter.js
 * auth + AI capabilities. Provides clean, importable functions
 * for any component in the application.
 *
 * User-Pays Model: Users authenticate with their own free Puter
 * accounts. Zero API hosting costs for the developer.
 *
 * Usage (global):
 *   await AIService.initAI()
 *   await AIService.login()
 *   const reply = await AIService.askAI([{ role: 'user', content: 'Hi' }])
 *
 * Usage (ES module import — if your bundler supports it):
 *   import AIService from './aiService.js'
 *
 * Error Codes:
 *   NOT_INITIALIZED  — Puter.js SDK not loaded
 *   NOT_SIGNED_IN    — User must authenticate first
 *   AUTH_CANCELLED   — User closed the sign-in popup
 *   AUTH_BLOCKED     — Browser blocked the sign-in popup
 *   RATE_LIMITED     — User hit their personal daily allowance
 *   AI_ERROR         — General AI call failure
 *   NETWORK_ERROR    — Network / timeout failure
 * ============================================================
 */

(function (root) {
  'use strict';

  // ── Error Code Constants ──────────────────────────────────
  const ERR = Object.freeze({
    NOT_INITIALIZED: 'NOT_INITIALIZED',
    NOT_SIGNED_IN:   'NOT_SIGNED_IN',
    AUTH_CANCELLED:  'AUTH_CANCELLED',
    AUTH_BLOCKED:    'AUTH_BLOCKED',
    RATE_LIMITED:    'RATE_LIMITED',
    AI_ERROR:        'AI_ERROR',
    NETWORK_ERROR:   'NETWORK_ERROR',
  });

  // ── Custom Error Class ────────────────────────────────────
  class AIServiceError extends Error {
    constructor(code, message, original) {
      super(message);
      this.name = 'AIServiceError';
      this.code = code;
      this.original = original || null;
    }
  }

  // ── Singleton State ───────────────────────────────────────
  let _initialized = false;
  let _signedIn = false;
  let _user = null;
  let _initPromise = null;

  // ── Default Model ─────────────────────────────────────────
  const DEFAULT_MODEL = 'gpt-5-nano';

  // ── Helper: wait for Puter SDK ────────────────────────────
  function waitForPuter(timeout = 10000) {
    return new Promise((resolve, reject) => {
      if (typeof puter !== 'undefined') return resolve(puter);
      const start = Date.now();
      const check = setInterval(() => {
        if (typeof puter !== 'undefined') {
          clearInterval(check);
          resolve(puter);
        } else if (Date.now() - start > timeout) {
          clearInterval(check);
          reject(new AIServiceError(
            ERR.NOT_INITIALIZED,
            'Puter.js SDK did not load within ' + timeout + 'ms. Check your network or script tag.'
          ));
        }
      }, 100);
    });
  }

  // ── Helper: wrap Puter auth errors ────────────────────────
  function wrapAuthError(err) {
    const code = err?.code || err?.message || err?.msg || '';
    const msg = (err?.msg || err?.message || '').toLowerCase();
    if (code === 'auth_window_closed' || code === 'popup_closed_by_user' || msg.includes('auth_window_closed') || msg.includes('popup_closed_by_user')) {
      return new AIServiceError(ERR.AUTH_CANCELLED, 'Sign-in was cancelled — the popup was closed before completing authentication.', err);
    }
    if (code === 'popup_blocked' || msg.includes('popup_blocked')) {
      return new AIServiceError(ERR.AUTH_BLOCKED, 'Browser blocked the sign-in popup. Please allow popups for this site and try again.', err);
    }
    if (code === 'not_available_in_app' || msg.includes('not_available_in_app')) {
      return new AIServiceError(ERR.AUTH_CANCELLED, 'Sign-in is not available inside a Puter app.', err);
    }
    if (msg.includes('network') || msg.includes('fetch') || msg.includes('timeout')) {
      return new AIServiceError(ERR.NETWORK_ERROR, 'Network error during sign-in. Please check your connection.', err);
    }
    return new AIServiceError(ERR.AI_ERROR, 'Sign-in failed: ' + (err?.msg || err?.message || 'Unknown error'), err);
  }

  // ── Helper: wrap AI errors ────────────────────────────────
  function wrapAIError(err) {
    const msg = (err?.message || err?.msg || String(err)).toLowerCase();
    if (msg.includes('rate') && msg.includes('limit')) {
      return new AIServiceError(ERR.RATE_LIMITED, 'You have reached your daily AI usage limit. Try again tomorrow.', err);
    }
    if (msg.includes('unauthorized') || msg.includes('not signed in') || msg.includes('not_authenticated')) {
      return new AIServiceError(ERR.NOT_SIGNED_IN, 'You are not signed in. Please log in to use AI features.', err);
    }
    if (msg.includes('network') || msg.includes('fetch') || msg.includes('timeout')) {
      return new AIServiceError(ERR.NETWORK_ERROR, 'Network error. Please check your connection and try again.', err);
    }
    return new AIServiceError(ERR.AI_ERROR, 'AI request failed: ' + (err?.message || err?.msg || 'Unknown error'), err);
  }

  // ── Helper: pull the text out of any Puter response shape ──
  // Puter returns OpenAI-style objects for most models, but some
  // providers hand back a bare string or a choices[] array.
  function extractContent(response) {
    if (response == null) return '';
    if (typeof response === 'string') return response;
    if (typeof response.text === 'string') return response.text;
    if (typeof response.content === 'string') return response.content;

    var message = response.message;
    if (!message && Array.isArray(response.choices) && response.choices[0]) {
      message = response.choices[0].message || response.choices[0];
    }
    if (message) {
      var c = message.content;
      if (typeof c === 'string') return c;
      if (Array.isArray(c)) {
        return c.map(function (part) {
          return part && (part.text || part.content) ? (part.text || part.content) : '';
        }).join('');
      }
    }
    return '';
  }

  // ============================================================
  // PUBLIC API
  // ============================================================
  const AIService = {

    /** Expose error codes for consumers */
    ERR: ERR,

    /** Expose the custom error class */
    Error: AIServiceError,

    // ── initAI() ──────────────────────────────────────────
    /**
     * Initialize the AI service. Waits for Puter SDK to load,
     * checks auth state, caches user info.
     *
     * @returns {Promise<{signedIn: boolean, user: object|null}>}
     */
    async initAI() {
      if (_initPromise) return _initPromise;

      _initPromise = (async () => {
        try {
          await waitForPuter();
          _signedIn = await puter.auth.isSignedIn();
          if (_signedIn) {
            try { _user = await puter.auth.getUser(); } catch (_) { _user = null; }
          }
          _initialized = true;
          return { signedIn: _signedIn, user: _user };
        } catch (err) {
          _initialized = false;
          // Do not cache a rejected boot attempt: a later click can retry
          // once the Puter SDK has finished loading.
          _initPromise = null;
          throw err;
        }
      })();

      return _initPromise;
    },

    // ── isAuthenticated() ─────────────────────────────────
    /**
     * Quick check: is the user currently signed in?
     * @returns {Promise<boolean>}
     */
    async isAuthenticated() {
      if (!_initialized) await AIService.initAI();
      return _signedIn;
    },

    // ── getUser() ─────────────────────────────────────────
    /**
     * Get the current Puter user object (or null).
     * @returns {Promise<object|null>}
     */
    async getUser() {
      if (!_initialized) await AIService.initAI();
      return _user;
    },

    // ── login() ───────────────────────────────────────────
    /**
     * Trigger Puter sign-in popup. Must be called from a user
     * action (click/tap) because browsers block silent popups.
     *
     * @param {object} [options] — optional signIn options
     * @returns {Promise<{signedIn: boolean, user: object}>}
     */
    async login(options) {
      if (!_initialized) await AIService.initAI();
      try {
        const result = await puter.auth.signIn(options);
        _signedIn = true;
        try { _user = await puter.auth.getUser(); } catch (_) { _user = null; }
        return { signedIn: true, user: _user };
      } catch (err) {
        throw wrapAuthError(err);
      }
    },

    // ── logout() ──────────────────────────────────────────
    /**
     * Sign out the current user.
     * @returns {Promise<void>}
     */
    async logout() {
      if (!_initialized) await AIService.initAI();
      try {
        await puter.auth.signOut();
      } catch (_) { /* best-effort */ }
      _signedIn = false;
      _user = null;
    },

    // ── askAI(messages, options) ──────────────────────────
    /**
     * Universal wrapper for puter.ai.chat(). Accepts an array
     * of messages (OpenAI format) and optional config.
     *
     * @param {Array<{role: string, content: string}>} messages
     * @param {object} [options]
     * @param {string} [options.model]       — model name (default: gpt-5-nano)
     * @param {number} [options.temperature] — 0-2
     * @param {number} [options.max_tokens]  — max output tokens
     * @param {boolean} [options.stream]     — enable streaming
     * @param {boolean} [options.normalize]  — force OpenAI response format
     * @param {Array}   [options.tools]      — function definitions
     * @returns {Promise<object>} — response with .content, .provider, etc.
     */
    async askAI(messages, options = {}) {
      if (!_initialized) await AIService.initAI();
      if (!_signedIn) {
        throw new AIServiceError(ERR.NOT_SIGNED_IN, 'You must be signed in to use AI features.');
      }

      const config = {
        model: options.model || DEFAULT_MODEL,
        normalize: options.normalize !== undefined ? options.normalize : true,
      };
      if (options.temperature !== undefined) config.temperature = options.temperature;
      if (options.max_tokens !== undefined) config.max_tokens = options.max_tokens;
      if (options.stream !== undefined) config.stream = options.stream;
      if (options.tools !== undefined) config.tools = options.tools;

      try {
        const response = await puter.ai.chat(messages, config);
        return {
          content: extractContent(response),
          provider: response?.provider || config.model,
          finishReason: response?.finish_reason || 'stop',
          raw: response,
        };
      } catch (err) {
        throw wrapAIError(err);
      }
    },

    // ── generateText(prompt, options) ─────────────────────
    /**
     * Quick single-shot text generation. Sends a single user
     * message and returns the text response.
     *
     * @param {string} prompt — the user prompt
     * @param {object} [options] — same as askAI options
     * @returns {Promise<string>} — the generated text
     */
    async generateText(prompt, options = {}) {
      const result = await AIService.askAI([{ role: 'user', content: prompt }], options);
      return result.content;
    },

    // ── chatStream(messages, options, onChunk) ────────────
    /**
     * Streaming wrapper. Calls onChunk(text) for each chunk.
     *
     * @param {Array<{role: string, content: string}>} messages
     * @param {object} [options]
     * @param {function} onChunk — callback(chunkText)
     * @returns {Promise<string>} — full accumulated text
     */
    async chatStream(messages, options, onChunk) {
      if (!_initialized) await AIService.initAI();
      if (!_signedIn) {
        throw new AIServiceError(ERR.NOT_SIGNED_IN, 'You must be signed in to use AI features.');
      }

      const config = {
        model: (options && options.model) || DEFAULT_MODEL,
        stream: true,
        normalize: true,
      };
      if (options && options.temperature !== undefined) config.temperature = options.temperature;
      if (options && options.max_tokens !== undefined) config.max_tokens = options.max_tokens;

      try {
        const response = await puter.ai.chat(messages, config);
        let fullText = '';
        for await (const part of response) {
          if (part?.text) {
            fullText += part.text;
            if (onChunk) onChunk(part.text);
          }
        }
        return fullText;
      } catch (err) {
        throw wrapAIError(err);
      }
    },

    // ── listModels() ─────────────────────────────────────
    /**
     * List available AI models from Puter.
     * @returns {Promise<Array>}
     */
    async listModels() {
      if (!_initialized) await AIService.initAI();
      try {
        return await puter.ai.listModels();
      } catch (err) {
        throw wrapAIError(err);
      }
    },
  };

  // ── Expose globally ───────────────────────────────────────
  root.AIService = AIService;

  // Also support ES module export if possible
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AIService;
  }

})(typeof window !== 'undefined' ? window : this);
