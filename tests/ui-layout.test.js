const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('home implements the approved MagicPath two-column composition', () => {
  assert.match(html, /class="home-layout"/);
  assert.match(html, /class="trust-badge"/);
  assert.match(html, /class="upload-card"/);
  assert.match(html, /Capisci cosa conta/);
  assert.match(html, /prima di firmare\./);
});

test('results expose the approved compact report shell', () => {
  assert.match(html, /class="results-brand"/);
  assert.match(html, /class="results-overview"/);
  assert.match(html, /id="scoreContainer" class="score-container hidden"/);
  assert.match(html, /id="markdownOutput" class="markdown-body"/);
});


test('adapts the report when top sections are materially imbalanced', () => {
  const script = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');

  assert.match(script, /function updateReportLayout\(\)/);
  assert.match(script, /getBoundingClientRect\(\)\.height/);
  assert.match(script, /heightDelta > 96 && heightRatio > 1\.28/);
  assert.match(script, /classList\.toggle\('report-stacked', shouldStack\)/);
  assert.match(script, /addEventListener\('resize', scheduleReportLayoutUpdate\)/);
  assert.match(css, /\.markdown-body\.report-stacked/);
  assert.match(css, /\.markdown-body\.report-stacked \.summary-grid[\s\S]*repeat\(3, minmax\(0, 1fr\)\)/);
});


test('promotes money classifications to a full-width report section', () => {
  const script = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');

  assert.match(script, /classificationHeading\.className = 'report-heading report-heading-categories'/);
  assert.match(script, /'report-money-classifications'/);
  assert.match(script, /insertAdjacentElement\('afterend', classificationHeading\)/);
  assert.match(script, /classificationHeading\.insertAdjacentElement\('afterend', moneyGrid\)/);
  assert.match(script, /breakdownItem\.remove\(\)/);
  assert.match(css, /\.report-heading-categories[\s\S]*grid-column: 1 \/ -1/);
  assert.match(css, /\.report-money-classifications[\s\S]*grid-column: 1 \/ -1/);
});

test('cache-busts redesigned assets after layout changes', () => {
  assert.match(html, /style\.css\?v=2\.11\.2/);
  assert.match(html, /script\.js\?v=2\.11\.2/);
  assert.match(html, /app-version" content="2\.11\.2"/);
});

// ---------------------------------------------------------------------------
// Viewport fit: no screen may need vertical scrolling to reach its UI.
// Runs in headless Chrome (CHROME_PATH or a standard install); skipped if none.
// LAYOUT_SCREENSHOTS_DIR=<dir> also saves a PNG per format and state;
// LAYOUT_REPORT=1 prints the measurements.
// ---------------------------------------------------------------------------

const { launchChrome, findChrome } = require('./helpers/headless-chrome');

const VIEWPORTS = [
  { name: '390x664', width: 390, height: 664, mobile: true },
  { name: '768x1024', width: 768, height: 1024, mobile: true },
  { name: '1280x720', width: 1280, height: 720, mobile: false },
  { name: '1440x900', width: 1440, height: 900, mobile: false },
];

const SAMPLE_FILE = `currentFiles = [{ name: 'contratto-locazione-bilocale-milano-2027.pdf', type: 'application/pdf', size: 1, base64: '' }]; updateUI();`;

const SAMPLE_REPORT_HTML = `
<h3>In sintesi</h3>
<ul>
<li><strong>Oggetto:</strong> Locazione ad uso abitativo di un bilocale arredato a Milano.</li>
<li><strong>Durata:</strong> 4 anni dal 1° febbraio 2027, rinnovo automatico di altri 4 salvo disdetta.</li>
<li><strong>Scadenze chiave:</strong> Disdetta con 6 mesi di preavviso via raccomandata; canone entro il giorno 5.</li>
</ul>
<h3>Impatto economico</h3>
<ul>
<li><strong>Canone/costo ricorrente:</strong> 950 € al mese più 120 € di spese condominiali forfettarie.</li>
<li><strong>Esborso iniziale o alla conclusione:</strong> 4.020 € alla firma: deposito, primo canone, spese e registrazione.</li>
<li><strong>Come sono classificate le somme:</strong>
<ul>
<li><strong>2.850 € · Deposito cauzionale</strong> — Restituibile a fine contratto, salvo danni documentati.</li>
<li><strong>950 € · Canone anticipato</strong> — Copre il primo mese di locazione.</li>
<li><strong>120 € · Spese condominiali</strong> — Forfettarie, nessun conguaglio indicato nel documento.</li>
<li><strong>100 € · Costo non rimborsabile</strong> — Registrazione del contratto a carico del conduttore.</li>
</ul>
</li>
</ul>
<h3>Punti da verificare</h3>
<ol>
<li><strong>Recesso anticipato</strong> · (art. 4) — Il preavviso di 6 mesi è indicato, ma non è chiaro se il recesso sia ammesso nel primo anno.</li>
<li><strong>Spese condominiali</strong> · (art. 6) — L'importo forfettario non prevede conguaglio: verifica cosa include e se può cambiare.</li>
<li><strong>Restituzione del deposito</strong> · (art. 9) — Non sono indicati tempi né modalità di restituzione del deposito cauzionale.</li>
<li><strong>Modifiche unilaterali</strong> · (art. 12) — Il locatore può aggiornare il regolamento interno con semplice comunicazione scritta.</li>
</ol>
<h3>Prossimo passo</h3>
<p><strong>Chiedi per iscritto se il recesso è possibile nel primo anno e con quali costi.</strong></p>`;

const STATES = [
  { name: 'home', setup: '' },
  { name: 'file selected', setup: SAMPLE_FILE },
  { name: 'loading', setup: `${SAMPLE_FILE} setAnalyzing(true);` },
  { name: 'help', setup: `document.getElementById('helpBtn').click();`, dialog: '#helpModal .modal-content' },
  {
    name: 'report',
    // Long by nature: the page may scroll, but its actions must stay on screen.
    longContent: true,
    actions: ['#exportPdfBtn', '#closeBtn'],
    setup: `
      window.marked = { parse: () => ${JSON.stringify(SAMPLE_REPORT_HTML)} };
      window.DOMPurify = { sanitize: (value) => value };
      renderResults('🧭 **Necessità di verifica: 6/10**\\n\\n### In sintesi');`,
  },
];

const MEASURE = `(() => {
  const vh = window.innerHeight;
  const vw = window.innerWidth;
  const root = document.documentElement;
  const interactive = 'a[href], button, input, select, textarea, [role="button"], [tabindex]:not([tabindex="-1"])';
  const shown = [...document.querySelectorAll(interactive)]
    .filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden');
  const label = (el) => (el.id ? '#' + el.id : el.tagName.toLowerCase() + '.' + el.className);
  return {
    verticalOverflow: Math.round(root.scrollHeight - vh),
    horizontalOverflow: Math.round(root.scrollWidth - vw),
    controlsOutside: shown.filter((el) => {
      const r = el.getBoundingClientRect();
      return r.top < -0.5 || r.bottom > vh + 0.5 || r.left < -0.5 || r.right > vw + 0.5;
    }).map(label),
    smallTargets: shown.filter((el) => el.type !== 'file').filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width < 44 || r.height < 44;
    }).map((el) => label(el) + ' ' + Math.round(el.getBoundingClientRect().width) + 'x' + Math.round(el.getBoundingClientRect().height)),
  };
})()`;

const SETTLE = `new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 350))))`;

test('every screen fits the first view at 390x664, 768x1024, 1280x720 and 1440x900', {
  skip: !findChrome() && 'Chrome not found (set CHROME_PATH)',
  timeout: 180000,
}, async () => {
  const browser = await launchChrome();
  const problems = [];
  const lines = [];
  const screenshotsDir = process.env.LAYOUT_SCREENSHOTS_DIR;
  if (screenshotsDir) fs.mkdirSync(screenshotsDir, { recursive: true });

  try {
    for (const viewport of VIEWPORTS) {
      const page = await browser.newPage(viewport);

      for (const state of STATES) {
        const where = `${viewport.name} ${state.name}`;
        await page.open(path.join(__dirname, '..', 'index.html'));
        await page.evaluate(`document.documentElement.style.scrollBehavior = 'auto'; ${state.setup}; ${SETTLE}`);
        await page.evaluate(`window.scrollTo(0, 0); ${SETTLE}`);

        const m = await page.evaluate(MEASURE);
        lines.push(`${where.padEnd(24)} overflow ${String(m.verticalOverflow).padStart(5)}px | outside: ${m.controlsOutside.join(', ') || '-'} | <44px: ${m.smallTargets.join(', ') || '-'}`);
        if (screenshotsDir) {
          await page.screenshot(path.join(screenshotsDir, `${viewport.name}-${state.name.replace(/\s+/g, '-')}.png`));
        }

        if (m.horizontalOverflow > 0) problems.push(`${where}: horizontal overflow ${m.horizontalOverflow}px`);
        if (viewport.mobile && m.smallTargets.length) problems.push(`${where}: touch targets under 44px: ${m.smallTargets.join(', ')}`);

        if (state.longContent) {
          for (const position of ['top', 'bottom']) {
            if (position === 'bottom') {
              await page.evaluate(`window.scrollTo(0, document.documentElement.scrollHeight); ${SETTLE}`);
            }
            const hidden = await page.evaluate(`${JSON.stringify(state.actions)}.filter((selector) => {
              const r = document.querySelector(selector).getBoundingClientRect();
              return r.top < 0 || r.bottom > window.innerHeight;
            })`);
            if (hidden.length) problems.push(`${where}: actions off screen at ${position}: ${hidden.join(', ')}`);
          }
        } else {
          if (m.verticalOverflow > 0) problems.push(`${where}: page scrolls by ${m.verticalOverflow}px`);
          if (m.controlsOutside.length) problems.push(`${where}: controls outside the first view: ${m.controlsOutside.join(', ')}`);
        }

        if (state.dialog) {
          const fits = await page.evaluate(`(() => {
            const r = document.querySelector(${JSON.stringify(state.dialog)}).getBoundingClientRect();
            return r.top >= 0 && r.bottom <= innerHeight;
          })()`);
          if (!fits) problems.push(`${where}: dialog does not fit the viewport`);
        }
      }

      await page.close();
    }
  } finally {
    await browser.close();
  }

  if (process.env.LAYOUT_REPORT) console.log(lines.join('\n'));
  assert.deepEqual(problems, []);
});
