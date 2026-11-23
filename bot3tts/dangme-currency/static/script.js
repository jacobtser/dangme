(function() {
  'use strict';

  const categories = {
    "C": "Cowry",
    "D": "Dangme Traditional",
    "B": "British Colonial",
    "G": "Ghanaian (old)"
  };

  const catColors = {
    "C": "#6b7280",
    "D": "#059669",
    "B": "#2563eb",
    "G": "#d97706"
  };

  let units = [];

  // ── Fetch units on load ──
  fetch('/api/units')
    .then(r => r.json())
    .then(data => {
      units = data;
      populateSelects();
      populateTable();
    });

  function populateSelects() {
    const fromSel = document.getElementById('c-from');
    const toSel = document.getElementById('c-to');
    const sSel = document.getElementById('s-unit');

    [fromSel, toSel, sSel].forEach(sel => { sel.innerHTML = ''; });

    fromSel.innerHTML = buildOptions('D');
    toSel.innerHTML = buildOptions('B');
    sSel.innerHTML = buildOptions('D');
  }

  function buildOptions(selectedCat) {
    const groups = {};
    for (const u of units) {
      const catKey = u.cat_key;
      const cat = categories[catKey] || catKey;
      if (!groups[cat]) groups[cat] = [];
      const dangme = u.dangme && u.dangme !== '-' ? ` (${u.dangme})` : '';
      groups[cat].push(`<option value="${u.name}">${u.name}${dangme}</option>`);
    }
    let html = '';
    for (const [cat, opts] of Object.entries(groups)) {
      html += `<optgroup label="${cat}">${opts.join('')}</optgroup>`;
    }
    return html;
  }

  // ── Tab switching ──
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', function() {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(tc => tc.classList.remove('active'));
      this.classList.add('active');
      const target = document.getElementById('tab-' + this.dataset.tab);
      if (target) target.classList.add('active');
      if (this.dataset.tab === 'table') populateTable();
    });
  });

  // ── Convert form ──
  document.getElementById('convert-form').addEventListener('submit', function(e) {
    e.preventDefault();
    const amount = parseFloat(document.getElementById('c-amount').value);
    const from = document.getElementById('c-from').value;
    const to = document.getElementById('c-to').value;

    if (!amount || amount <= 0) { showConvertError('Enter a positive amount'); return; }
    if (from === to) { showConvertError('Source and target are the same unit'); return; }

    fetch('/api/convert', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({amount, from, to})
    })
    .then(r => r.json())
    .then(data => {
      if (data.error) { showConvertError(data.error); return; }
      const el = document.getElementById('c-result');
      el.classList.remove('hidden', 'error');
      el.innerHTML = `
        <div class="result-label">Result</div>
        <div class="result-big">${fmt(data.amount)} ${data.from} = ${fmt(data.result)} ${data.to}</div>
      `;
    });
  });

  function showConvertError(msg) {
    const el = document.getElementById('c-result');
    el.classList.remove('hidden');
    el.classList.add('error');
    el.innerHTML = `<div class="result-label">Error</div><div>${msg}</div>`;
  }

  // ── Show All form ──
  document.getElementById('showall-form').addEventListener('submit', function(e) {
    e.preventDefault();
    const amount = parseFloat(document.getElementById('s-amount').value);
    const unit = document.getElementById('s-unit').value;

    if (!amount || amount <= 0) { showAllError('Enter a positive amount'); return; }

    fetch('/api/show', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({amount, unit})
    })
    .then(r => r.json())
    .then(data => {
      if (data.error) { showAllError(data.error); return; }
      renderShowAll(data);
    });
  });

  function showAllError(msg) {
    const el = document.getElementById('s-result');
    el.classList.remove('hidden');
    el.innerHTML = `<div class="result-box error">${msg}</div>`;
  }

  function renderShowAll(data) {
    const el = document.getElementById('s-result');
    el.classList.remove('hidden');

    let html = `<div class="result-box" style="overflow-x:auto;">`;
    html += `<div class="result-label">${fmt(data.amount)} ${data.unit}`;
    if (data.dangme_label) html += ` (${data.dangme_label})`;
    html += ` = ${fmt(data.total_cowries)} cowries</div>`;

    // Main table
    html += `<table class="data-table">`;
    html += `<tr><th>Unit</th><th class="num">Value</th><th>Dangme</th><th>Category</th><th>Note</th></tr>`;
    for (const row of data.rows) {
      if (row.value < 0.0001) continue;
      html += `<tr>
        <td><strong>${row.name}</strong></td>
        <td class="num">${fmt(row.value)}</td>
        <td><span class="dangme-tag">${row.dangme}</span></td>
        <td><span class="cat-badge" style="background:${catColors[row.cat_key] || '#6b7280'}">${row.category}</span></td>
        <td style="color:var(--muted);font-size:0.8rem">${row.note}</td>
      </tr>`;
    }
    html += `</table>`;

    // String multiples
    html += `<div class="section-title">Dangme String Multiples</div>`;
    html += `<table class="data-table">`;
    html += `<tr><th>Dangme</th><th class="num">Strings</th><th class="num">Cowries</th><th class="num">Value</th><th>Equivalent</th></tr>`;
    for (const row of data.string_rows) {
      html += `<tr>
        <td><strong>${row.name}</strong></td>
        <td class="num">${row.strings}</td>
        <td class="num">${row.cowries}</td>
        <td class="num">${fmt(row.value)}</td>
        <td style="color:var(--muted);font-size:0.8rem">${row.note}</td>
      </tr>`;
    }
    html += `</table>`;

    // Summary
    const s = data.summary;
    html += `<div class="summary-line">
      <strong>${fmt(s.cowries)}</strong> cowries =
      <strong>${fmt(s.age)}</strong> age =
      <strong>${fmt(s.meu)}</strong> meu =
      <strong>${fmt(s.strings)}</strong> strings =
      <strong>${fmt(s.pence)}</strong> pence =
      <strong>${fmt(s.shillings)}</strong> shillings =
      <strong>${fmt(s.pounds)}</strong> pounds
    </div>`;

    html += `</div>`;
    el.innerHTML = html;
  }

  // ── Table tab ──
  function populateTable() {
    fetch('/api/table')
      .then(r => r.json())
      .then(data => renderTable(data));
  }

  function renderTable(data) {
    const el = document.getElementById('table-container');
    let html = '';

    html += `<div class="section-title">All Units (1 string = 40 cowries)</div>`;
    html += `<table class="data-table">`;
    html += `<tr><th>Unit</th><th class="num">Cowries</th><th>Dangme</th><th>Category</th><th>Note</th></tr>`;
    for (const u of data.units) {
      html += `<tr>
        <td><strong>${u.name}</strong></td>
        <td class="num">${u.cowries}</td>
        <td><span class="dangme-tag">${u.dangme}</span></td>
        <td><span class="cat-badge" style="background:${catColors[u.cat_key] || '#6b7280'}">${u.category}</span></td>
        <td style="color:var(--muted);font-size:0.8rem">${u.note}</td>
      </tr>`;
    }
    html += `</table>`;

    html += `<div class="section-title">Dangme String Multiples</div>`;
    html += `<table class="data-table">`;
    html += `<tr><th>Dangme</th><th class="num">Strings</th><th class="num">Cowries</th><th>British Equivalent</th></tr>`;
    for (const sm of data.string_mults) {
      html += `<tr>
        <td><strong>${sm.name}</strong></td>
        <td class="num">${sm.strings}</td>
        <td class="num">${sm.cowries}</td>
        <td style="color:var(--muted);font-size:0.8rem">${sm.note}</td>
      </tr>`;
    }
    html += `</table>`;

    el.innerHTML = html;
  }

  function fmt(n) {
    if (typeof n !== 'number') return n;
    if (Number.isInteger(n)) return n.toString();
    if (Math.abs(n) >= 100) return n.toFixed(2);
    if (Math.abs(n) >= 1) return n.toFixed(4);
    return n.toFixed(6);
  }

})();
