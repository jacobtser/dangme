/* ============================================================
   DEVICE DETECTION LAYER v3 — Intelligent Device Recognition
   Uses screen.width (physical) for device type, viewport for layout.
   Adds backward-compat device-mobile class for existing templates.
   ============================================================ */
(function () {
  'use strict';

  var html = document.documentElement;
  var vw, vh, sw, sh, dpr, orientation, isTouch, isCoarse, isFine;

  var DEVICE_CLASSES = 'device-phone device-tablet device-laptop device-desktop device-tv device-mobile';
  var INPUT_CLASSES  = 'input-touch input-pointer input-coarse input-fine';
  var ORIENT_CLASSES = 'orient-portrait orient-landscape';
  var SIZE_CLASSES   = 'size-xs size-sm size-md size-lg size-xl size-xxl';
  var DPR_CLASSES    = 'dpr-1 dpr-15 dpr-2 dpr-3 dpr-4';

  function removeClasses(cls) {
    cls.split(' ').forEach(function (c) { html.classList.remove(c); });
  }

  // ── Helpers ──
  function isRealPhone(ua) {
    return /Android(.*Mobile|.*Mobi)|iPhone|iPod|webOS.*Mobile|BlackBerry.*Mobile|Opera Mini|Windows Phone/i.test(ua);
  }

  function isTablet(ua) {
    return /iPad|Android(?!.*Mobile)|Tablet|Silk|Kindle|PlayBook/i.test(ua);
  }

  function isTV(ua) {
    return /tv|smarttv|smart-tv|googletv|roku|appletv|firetv|androidtv|NETTV|HbbTV/i.test(ua);
  }

  // ── Core detection ──
  function detect() {
    vw = Math.max(document.documentElement.clientWidth || 0, window.innerWidth || 0);
    vh = Math.max(document.documentElement.clientHeight || 0, window.innerHeight || 0);
    sw = screen.width || 0;
    sh = screen.height || 0;
    dpr = window.devicePixelRatio || 1;
    orientation = (vw > vh) ? 'landscape' : 'portrait';

    isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    isCoarse = window.matchMedia('(pointer: coarse)').matches;
    isFine   = window.matchMedia('(pointer: fine)').matches;

    var ua = navigator.userAgent || '';

    // ── 1. Device type: use SCREEN size (physical), not viewport ──
    removeClasses(DEVICE_CLASSES);

    if (isTV(ua)) {
      html.classList.add('device-tv');
    } else if (isRealPhone(ua)) {
      // Confirmed real phone via UA string
      html.classList.add('device-phone');
      html.classList.add('device-mobile');
    } else if (isTablet(ua)) {
      // Confirmed tablet via UA string
      html.classList.add('device-tablet');
    } else if (sw > 0 && sw <= 480) {
      // Small screen device (could be phone or small embed)
      html.classList.add('device-phone');
      html.classList.add('device-mobile');
    } else if (sw >= 481 && sw <= 767) {
      // Medium-small screen — likely a phone in landscape or small device
      html.classList.add('device-phone');
      html.classList.add('device-mobile');
    } else if (sw >= 768 && sw <= 1023) {
      // Tablet-sized physical screen
      html.classList.add('device-tablet');
    } else if (sw >= 1024 && sw <= 1439) {
      // Laptop-sized screen
      html.classList.add('device-laptop');
    } else if (sw >= 1440) {
      // Large monitor / desktop
      html.classList.add('device-desktop');
    } else {
      // Fallback: use viewport width
      if (vw <= 767) {
        html.classList.add('device-phone');
        html.classList.add('device-mobile');
      } else if (vw <= 1023) {
        html.classList.add('device-tablet');
      } else if (vw <= 1366) {
        html.classList.add('device-laptop');
      } else {
        html.classList.add('device-desktop');
      }
    }

    // ── 2. Input method ──
    removeClasses(INPUT_CLASSES);
    if (isTouch) html.classList.add('input-touch');
    if (isCoarse) html.classList.add('input-coarse');
    if (isFine) html.classList.add('input-fine');
    if (!isTouch) html.classList.add('input-pointer');

    // ── 3. Viewport size tier (for layout, not device identity) ──
    removeClasses(SIZE_CLASSES);
    if (vw <= 359) html.classList.add('size-xs');
    else if (vw <= 479) html.classList.add('size-sm');
    else if (vw <= 767) html.classList.add('size-md');
    else if (vw <= 1023) html.classList.add('size-lg');
    else if (vw <= 1366) html.classList.add('size-xl');
    else html.classList.add('size-xxl');

    // ── 4. Orientation ──
    removeClasses(ORIENT_CLASSES);
    html.classList.add('orient-' + orientation);

    // ── 5. DPR tier ──
    removeClasses(DPR_CLASSES);
    if (dpr < 1.5) html.classList.add('dpr-1');
    else if (dpr < 2) html.classList.add('dpr-15');
    else if (dpr < 3) html.classList.add('dpr-2');
    else if (dpr < 4) html.classList.add('dpr-3');
    else html.classList.add('dpr-4');

    // ── 6. Hover capability ──
    var hasHover = window.matchMedia('(hover: hover)').matches;
    html.classList.toggle('has-hover', hasHover);
    html.classList.toggle('no-hover', !hasHover);

    // ── 7. Fold detection ──
    var isFoldable = window.matchMedia('(spanning: single-fold-vertical)').matches ||
                     window.matchMedia('(spanning: single-fold-horizontal)').matches;
    html.classList.toggle('device-foldable', isFoldable);

    // ── 8. PWA / Standalone mode ──
    var isStandalone = window.matchMedia('(display-mode: standalone)').matches ||
                      navigator.standalone === true;
    html.classList.toggle('pwa-standalone', isStandalone);

    // ── 9. Connection quality ──
    if (navigator.connection) {
      var conn = navigator.connection;
      var speed = conn.downlink || 10;
      html.classList.remove('net-slow', 'net-medium', 'net-fast');
      if (speed < 1) html.classList.add('net-slow');
      else if (speed < 5) html.classList.add('net-medium');
      else html.classList.add('net-fast');
    }

    // ── 10. Save data ──
    var saveData = navigator.connection && navigator.connection.saveData;
    html.classList.toggle('save-data', !!saveData);

    // ── 11. Data attributes for JS/CSS ──
    html.setAttribute('data-device-width', vw);
    html.setAttribute('data-device-height', vh);
    html.setAttribute('data-device-dpr', dpr);
    html.setAttribute('data-orientation', orientation);
    html.setAttribute('data-screen-width', sw);
    html.setAttribute('data-screen-height', sh);

    // ── 12. CSS custom properties ──
    var minTarget = isCoarse ? 48 : (isTouch ? 44 : 32);
    html.style.setProperty('--min-touch-target', minTarget + 'px');

    var fontScale = 1;
    if (html.classList.contains('device-phone') && dpr >= 3) fontScale = 0.95;
    else if (html.classList.contains('device-tablet')) fontScale = 1.02;
    html.style.setProperty('--device-font-scale', fontScale);
  }

  // Run immediately
  detect();

  // Re-detect on resize (debounced)
  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(detect, 100);
  });

  // Re-detect on orientation change
  window.addEventListener('orientationchange', function () {
    setTimeout(detect, 200);
  });

  // Re-detect when media queries change
  if (window.matchMedia) {
    ['(pointer: coarse)', '(pointer: fine)', '(hover: hover)',
     '(display-mode: standalone)', '(spanning: single-fold-vertical)'].forEach(function (q) {
      try { window.matchMedia(q).addEventListener('change', detect); } catch (e) {}
    });
  }

  // Re-detect on visibility change
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) detect();
  });
})();
