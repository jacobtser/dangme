      (function () {
        var el = document.getElementById('wbDate');
        if (!el) return;
        try {
          var now = new Date();

          // English date
          var day = now.toLocaleDateString(undefined, { weekday: 'long' });
          var rest = now.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });

          // Dangme date — calendar terms taken verbatim from MODEL_TRAINER.json
          // (english_to_dangme map; first/primary dialect variant used).
          var DG_DAYS = ['Hɔgba', 'Hɔɛgbí', 'Pɛplɛgbi', 'Sɔ̄', 'So', 'Soha', 'Hɔ']; // Sun..Sat
          var DG_MONTHS = ['Jɔ̃ne', 'Lãmĩ', 'Mããle', 'Nɔ̃ɔ̃le', 'Ongɔɔmã', 'Osabú',
                           'Yomle', 'Mãya', 'Lemɔ', 'Kɔle', 'Sɛklɛ', 'Mãja'];
          var dg = DG_DAYS[now.getDay()] + ', ' + now.getDate() + ' ' +
                   DG_MONTHS[now.getMonth()] + ' ' + now.getFullYear();

          el.innerHTML = '<span class="wb-date-dg">' + dg + '</span>' +
                         '<strong>' + day + '</strong>' + rest;
        } catch (e) { el.style.display = 'none'; }
      })();
