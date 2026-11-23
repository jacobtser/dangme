/**
 * crypto.randomUUID polyfill for non-secure contexts (HTTP).
 * Puter.js SDK requires this — only natively available on HTTPS/localhost.
 * Uses Object.defineProperty to ensure the polyfill sticks even if
 * window.crypto has restrictive property descriptors.
 *
 * Kept in sync with /static/js/crypto-polyfill.js (Flask copy).
 */
(function () {
  'use strict';

  function uuidv4() {
    var d = crypto.getRandomValues(new Uint8Array(16));
    d[6] = (d[6] & 0x0f) | 0x40;
    d[8] = (d[8] & 0x3f) | 0x80;
    var h = function (b) { return ('0' + b.toString(16)).slice(-2); };
    return (
      h(d[0]) + h(d[1]) + h(d[2]) + h(d[3]) + '-' +
      h(d[4]) + h(d[5]) + '-' +
      h(d[6]) + h(d[7]) + '-' +
      h(d[8]) + h(d[9]) + '-' +
      h(d[10]) + h(d[11]) + h(d[12]) + h(d[13]) + h(d[14]) + h(d[15])
    );
  }

  // Ensure crypto object exists on window
  if (typeof window !== 'undefined' && typeof window.crypto === 'undefined') {
    window.crypto = {
      getRandomValues: function (arr) {
        for (var i = 0; i < arr.length; i++) {
          arr[i] = Math.floor(Math.random() * 256);
        }
        return arr;
      }
    };
  }

  var c = typeof crypto !== 'undefined' ? crypto : null;
  if (!c) return;

  // Check if randomUUID already works
  try {
    if (typeof c.randomUUID === 'function') {
      var test = c.randomUUID();
      if (typeof test === 'string' && test.length === 36) return; // already works
    }
  } catch (e) { /* fall through to polyfill */ }

  // Use Object.defineProperty for maximum compatibility
  try {
    Object.defineProperty(c, 'randomUUID', {
      value: uuidv4,
      writable: true,
      configurable: true,
      enumerable: false
    });
  } catch (e) {
    c.randomUUID = uuidv4;
  }
})();
