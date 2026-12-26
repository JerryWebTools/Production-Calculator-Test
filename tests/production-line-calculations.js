'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const app = fs.readFileSync(path.join(__dirname, '../app.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');

function between(start, end, source = app) {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from + start.length);
  assert.ok(from >= 0 && to > from, 'Missing source section: ' + start);
  return source.slice(from, to);
}

const calculator = new vm.Script([
  between('const $=id=>', 'function show('),
  between('function home()', 'const l1Moves='),
  between('const draftKey=', 'function renderLineSampleSummary('),
  between('function renderLineSampleSummary(', 'async function capture('),
  between('async function capture(', 'function row('),
  between('function load(r)', 'function settingsFor('),
  between('function qsFormatRemainingKg(', '// Pack All works'),
  between('function matchingTareConversion(', 'function updateRegular('),
  between('function renderOperationalGuide(', 'function renderPackAll('),
  between('function packFormula(', "$('quickHome').onclick"),
  between("// Navigation\n", '// TEST release notes:'),
  between("$('availableKg').addEventListener('input'", "$('settingsBtn').onclick=openPrefs;"),
  'globalThis.result = () => lastResult;',
  'globalThis.confirmTestReset = () => reset();',
  'globalThis.loadSaved = () => load(saved[0]);',
  `if ($('l1Regular')) ${between("$('l1Regular').oninput=", ';')};`,
  "globalThis.bindLine1Seeds = seed => {" +
    between("seed.querySelectorAll('button').forEach", '\n') + "};"
].join('\n'), { filename: 'app.js (production line extraction)' });

function control() {
  const listeners = new Map();
  let value = '', innerHTML = '', textContent = '';
  return {
    get value() { return value; },
    set value(input) { value = String(input); },
    get innerHTML() { return innerHTML; },
    set innerHTML(input) { innerHTML = input; textContent = ''; this.children = []; },
    get textContent() { return textContent; },
    set textContent(input) { textContent = input; innerHTML = ''; this.children = []; },
    hidden: false, children: [], dataset: {},
    classList: { toggle() {}, remove() {} },
    setAttribute() {}, replaceChildren() { this.innerHTML = ''; },
    addEventListener(event, handler) { listeners.set(event, handler); },
    dispatch(event) {
      const handler = this['on' + event] || listeners.get(event);
      assert.equal(typeof handler, 'function', 'Missing ' + event + ' handler');
      handler();
    }
  };
}

function open(line, mode, overrides) {
  const fields = new Map();
  const buttons = { line: new Map(), mode: new Map() };
  for (const [tag] of html.matchAll(/<[a-z][^>]*>/gi)) {
    const id = tag.match(/\bid="([^"]+)"/)?.[1];
    if (id) fields.set(id, control());
    const button = tag.match(/\bdata-(line|mode)="([^"]+)"/);
    if (button) {
      const [, kind, key] = button;
      buttons[kind].set(key, { ...control(), dataset: { [kind]: key } });
    }
  }
  // These result cards are mounted by Line 1's layout code in the browser.
  const seedButtons = new Map(['commercial', 'parent', 'peas'].map(seed => [seed, { ...control(), dataset: { seed } }]));
  if (line === '1') {
    for (const id of ['l1Regular', 'l1Net', 'l1NetLb', 'l1WithOver', 'l1WithOverLb', 'l1Formula', 'l1TotalTitle']) {
      fields.set(id, control());
    }
  }
  const get = id => {
    assert.ok(fields.has(id), 'Missing calculator control: ' + id);
    return fields.get(id);
  };
  const storage = new Map([['production-calculator-v22-settings', JSON.stringify(overrides ?? {})]]);
  const savedKey = 'production-calculator-v22-saved';
  const alerts = [];
  const document = {
    getElementById: id => fields.get(id) ?? null,
    querySelector: selector => {
      assert.equal(selector, "header");
      return {dataset: {view: "calc"}};
    },
    querySelectorAll(selector) {
      if (selector === '.sample-row') return get('sampleRows').children;
      if (selector === '[data-line]') return [...buttons.line.values()];
      if (selector === '[data-mode]') return [...buttons.mode.values()];
      if (selector === '[data-seed]') return [...seedButtons.values()];
      if (selector === '[data-l1-unit]') return [];
      throw new Error('Unexpected selector: ' + selector);
    }
  };
  // UI layout is mocked. Save and load use the application handlers and in-memory JSON storage.
  const context = vm.createContext({
    document,
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, String(value))
    },
    prefs: { language: 'en' },
    layoutLine1() {}, show() {}, title() {}, renderSaved() {}, translateUI() {},
    structuredClone, window: { scrollTo() {}, ProdIcons: { render: () => "" } }, alert: message => alerts.push(message),
    openResetConfirmation(origin) {
      assert.equal(origin, 'line3');
      context.confirmTestReset();
    },
    openPrefs() {}, settingsFor() {}, saveSettings() {}, restoreSettings() {}
  });
  calculator.runInContext(context);
  context.bindLine1Seeds({ querySelectorAll: () => [...seedButtons.values()] });
  const navigate = (line, mode) => {
    buttons.line.get(line).onclick();
    if (mode) buttons.mode.get(mode).onclick();
  };
  navigate(line, mode);
  return {
    get, navigate, result: context.result, loadSaved: context.loadSaved,
    saved: () => JSON.parse(storage.get(savedKey) ?? '[]'), alerts,
    selectSeed: seed => seedButtons.get(seed).onclick(),
    set(more) {
      for (const [id, value] of Object.entries(more)) {
        const field = get(id);
        field.value = value;
        field.dispatch(id === 'tareUnit' ? 'change' : 'input');
      }
    },
    samples(inputs) {
      get('sampleRows').children = inputs.map(([qty, weight, unit]) => ({
        querySelector(selector) {
          if (selector === '.l1RowTotal strong') return null;
          return { value: { '.sampleQty': String(qty), '.sampleWeight': String(weight), '.sampleUnit': unit }[selector] };
        }
      }));
      get('packSize').dispatch('input');
    }
  };
}

const lines = { '1': 'Line 1', '3': 'Line 3', '4': 'Line 4', leg: 'Leg', standalone: 'Standalone' };
const scenarios = [];
const add = (line, group, name, inputs, expected) => scenarios.push({ line, group, name, inputs, expected });
// Keep the original defect inputs and Build 52 observations for review.
function corrected(line, name, inputs, expected, build52) {
  scenarios.push({ line, group: 'corrected', name, inputs, expected, build52 });
}

function readout(test, inputs) {
  if (inputs.seed) test.selectSeed(inputs.seed);
  test.set(inputs.fields ?? {});
  if (inputs.samples) test.samples(inputs.samples);
  if (inputs.reset) test.get('reset').dispatch('click');
  if (inputs.edit) test.set(inputs.edit);
  inputs.actions?.(test);
  const r = test.result();
  const get = test.get;
  const packHtml = get('packAllOutput').innerHTML;
  const packRows = Object.fromEntries(Array.from(
    packHtml.matchAll(/<span>([^<]+)<\/span><strong>([^<]+)<\/strong>/g),
    ([, label, value]) => [label, value]
  ));
  return {
    ...(r ?? {}),
    hasResult: r !== null,
    pcShown: !get('pcField').hidden,
    packShown: !get('packAll').hidden,
    bagShown: !get('bagResults').hidden,
    cropShown: !get('cropField').hidden,
    total: get('totalKg').textContent,
    pounds: get('totalLb').textContent,
    baseDisplay: get(r?.line === '1' ? 'l1Net' : 'bagKg').textContent,
    guide: get('guideContent').innerHTML,
    breakdown: get('breakdown').innerHTML,
    packOutput: packHtml,
    packContext: get('resultContext').textContent,
    eaSummary: get('eaSummary').textContent,
    tareEntry: get('tare').value,
    grossDisplay: get('secondKg').textContent,
    fillDisplay: get('breakdown').innerHTML.match(/<span>Fill (?:Target )?Weight \/ EA<\/span><strong>([^<]+)<\/strong>/)?.[1],
    error: get('error').hidden ? null : get('error').textContent,
    suggested: get('extraSuggested').textContent,
    packPrompt: get('packAllOutput').textContent,
    packError: packHtml.match(/<p class="error">([^<]+)<\/p>/)?.[1] ?? null,
    full: packRows['Complete Bags'] ?? packHtml.match(/class="qsPackAllEa">([^<]+)</)?.[1],
    remaining: packRows['Remaining Seed'],
    difference: packRows['Actual EA Difference']
  };
}

// Expectations are literal values worked from the input quantities and F = 2.2046.
// Example: 100 KS at PC 2500 is 40 LB, or 18.143880976... KG. Values tested
// at the rounding boundary use exact decimal arithmetic in the reference.
const approved = 'approved';
const current = 'characterization';
const kg = (packSize, ea, more = {}) => ({
  packUnit: 'KG', packSize, ea, ...('tare' in more && !('tareUnit' in more) ? { tareUnit: 'KG' } : {}), ...more
});
const packOnly = line => line === 'leg' || line === 'standalone';
const packMode = line => line === '3' || line === '4' ? 'pack' : undefined;
const crop = line => line === '4' ? 'peas' : 'normalCorn';
const noRates = line => ({ [line + '|' + crop(line) + '|commercial']: { over: 0, chem: 0 } });

add('1', approved, 'Commercial sample and pre-treatment basis', {
  fields: kg(10, 2, { tare: 2 }), overrides: { '1|normalCorn|commercial': { over: 20, chem: 3 } }
}, { regular: 5, chem: 0, tareKg: 0, bagShown: false, baseDisplay: '10.000 KG', rawTotalKg: 25.2, total: '26 KG' });
add('1', current, 'Auto seed rate and Parent sample preset', {
  seed: 'parent', fields: kg(25, 4, { l1OverMode: 'auto' })
}, { over: 0.5, regular: 1.5, rawTotalKg: 102, total: '102 KG' });
add('1', current, 'Provisional Peas/Beans sample input', {
  seed: 'peas', fields: kg(25, 4)
}, { over: 0.5, regular: 5, rawTotalKg: 105.5, total: '106 KG' });
add('1', current, 'Custom 1.25% and independent sample mass', {
  fields: kg(20, 4, { l1OverCustom: 1.25, l1Regular: 0.25 }), samples: [[3, 0.5, 'KG'], [2, 2.2046, 'LB']]
}, { over: 1.25, customSampleKg: 3.5, samples: 3.75, rawTotalKg: 84.75, total: '85 KG' });
add('1', current, 'Blank, incomplete and valid sample rows together', {
  fields: kg(10, 2), samples: [[1, '', 'KS'], [2, '', 'KG'], [1, 0.5, 'KG']]
}, { invalidSample: true, pcShown: false, samples: 5.5, total: '26 KG',
  error: 'Incomplete sample — excluded from preliminary result.' });
add('1', current, 'Overpack above 100% clears result', {
  fields: kg(10, 2, { l1OverCustom: 100.001 })
}, { hasResult: false, total: '—' });
add('1', current, 'Blank regular sample clears result', {
  fields: kg(10, 2, { l1Regular: '' })
}, { hasResult: false, total: '—' });
add('1', approved, 'Pack All reserves regular and custom samples before flooring', {
  fields: kg(10, 2, { availableKg: 37 }), samples: [[2, 0.5, 'KG']]
}, { packShown: true, full: '3 EA', remaining: '0.700 KG', difference: '+1 EA' });

for (const line of ['3', '4']) {
  add(line, approved, 'Treat Only uses order EA, excludes chemical and tare', {
    mode: 'treat', fields: kg(10, 2, { tare: 1, extra: 4 }),
    overrides: { [line + '|' + crop(line) + '|commercial']: { over: 1, chem: 3 } }
  }, { cropShown: false, bagShown: true, packShown: true, calculatedEa: 2, chem: 0, tareKg: 0,
    regular: 5, rawTotalKg: 25.2, total: '26 KG' });
  add(line, approved, 'Treat Only Pack All uses untreated inventory, ignores Extra EA and floors at the boundary', {
    mode: 'treat', fields: kg('.1', 3, { availableKg: '.29999999999', regular: 'none', extra: 2 }),
    overrides: { [line + '|' + crop(line) + '|commercial']: { over: 0, chem: 10 } }
  }, { packShown: true, calculatedEa: 3, chem: 0, full: '2 EA', remaining: '0.100 KG', difference: '-1 EA' });
  add(line, current, 'Treat & Pack applies entered extras only to treatment total', {
    mode: 'pack', fields: kg(10, 100, { extra: 2, tare: 0.2 }),
    overrides: { [line + '|' + crop(line) + '|commercial']: { over: 1, chem: 2 } }
  }, { extraEa: 2, calculatedEa: 102, rawTotalKg: 1035.2, total: '1,036 KG',
    baseDisplay: '10.000 KG', fillDisplay: '10.302 KG / 22.71 LB', grossDisplay: '10.502 KG', bagShown: true });
  add(line, current, 'Extra EA stays zero when the suggestion rises to three at 101 EA', {
    mode: 'pack', fields: kg(1, 100), edit: { ea: 101 }
  }, { extraEa: 0, calculatedEa: 101, suggested: 'Suggested: +3 EA', total: '108 KG' });
  add(line, current, 'Pack All uses untreated weight and compares with order EA', {
    mode: 'pack', fields: kg(10, 2, { extra: 1, tare: 1, availableKg: 25.3 }),
    overrides: { [line + '|' + crop(line) + '|commercial']: { over: 1, chem: 1 } }
  }, { calculatedEa: 3, full: '2 EA', remaining: '0.100 KG', difference: '0 EA' });
}
add('3', current, 'Spinach Commercial default and decimal-PC KS sample', {
  mode: 'pack', fields: kg(20, 5, { crop: 'spinach', pc: 62.5, regular: 'none' }),
  samples: [[2, 2.2046, 'KS']]
}, { over: 0.5, chem: 0, pcShown: true, customSampleKg: 32, rawTotalKg: 132.5, total: '133 KG' });
add('3', current, 'Shrunken corn Parent rates and regular sample', {
  mode: 'pack', fields: kg(10, 2, { crop: 'shrunkenCorn', seedType: 'parent' })
}, { over: 0.5, chem: 1.2, regular: 1.5, rawTotalKg: 21.6, fillDisplay: '10.171 KG / 22.42 LB' });
add('4', current, 'Beans Commercial default and gram samples', {
  mode: 'pack', fields: kg(10, 2, { crop: 'beans', regular: '3' }), samples: [[3, 250, 'G']]
}, { over: 1, chem: 0, regular: 3, customSampleKg: 0.75, rawTotalKg: 23.95, total: '24 KG' });
add('4', approved, 'Parent/Basic automatic sample', {
  mode: 'pack', fields: kg(10, 2, { seedType: 'parent' })
}, { over: 0.5, chem: 0, regular: 1.5, total: '22 KG' });

for (const line of ['leg', 'standalone']) {
  add(line, current, 'Normal corn treated basis, fixed sample, and LB tare', {
    fields: kg(10, 2, { tareUnit: 'LB', tare: 0.44092, availableKg: 25.3 })
  }, { over: 1, chem: 1, regular: 5, tareKg: 0.2, rawTotalKg: 25.402, total: '26 KG',
    baseDisplay: '10.000 KG', fillDisplay: '10.201 KG / 22.49 LB', grossDisplay: '10.401 KG',
    full: '1 EA', remaining: '10.099 KG', difference: '-1 EA' });
  add(line, current, 'Untreated disables chemical with the same available material', {
    fields: kg(10, 2, { condition: 'untreated', availableKg: 25.3 })
  }, { chem: 0, rawTotalKg: 25.2, total: '26 KG', full: '2 EA', remaining: '0.100 KG', difference: '0 EA',
    grossDisplay: 'Enter Bag Tare to calculate' });
  add(line, current, 'Untreated spinach with 0.5% and mixed sample units', {
    fields: kg(25, 4, { crop: 'spinach', condition: 'untreated', regular: 'none', pc: 2500 }),
    samples: [[2, 250, 'G'], [2, 2.2046, 'LB'], [1, 5.5115, 'KS'], [1, 0.0055115, 'MS']]
  }, { over: 0.5, chem: 0, pcShown: true, samples: 4.5, rawTotalKg: 105, total: '105 KG' });
  add(line, approved, 'Tare unit switch uses preserved legacy factor', {
    fields: kg(10, 2, { tare: 1.25 }), edit: { tareUnit: 'LB' }
  }, { tareKg: line === 'standalone' ? 1.250113399256101 : 1.25, grossDisplay: '11.451 KG', total: '26 KG' });
}
add('standalone', current, 'Historical shrunken corn example using Standalone rounding', {
  fields: { crop: 'shrunkenCorn', packUnit: 'MS', packSize: 5, pc: 3896, ea: 60 }
}, { over: 1, chem: 1.2, base: 582.1317048299794, netBag: 595.0084581408185,
  rawTotalKg: 35705.50748844911, total: '35,706 KG', pounds: '78,717.45 LB' });

for (const line of Object.keys(lines)) {
  const mode = packMode(line);
  const overrides = noRates(line);
  const fields = kg(0.1, 3, line === '1' ? { l1OverCustom: 0, l1Regular: 0 } : { regular: 'none' });
  add(line, current, 'LB pack at the preserved conversion factor', {
    mode, overrides, fields: { ...fields, packUnit: 'LB', packSize: 2.2046 }
  }, { pcShown: false, base: 1, rawTotalKg: 3, total: '3 KG', pounds: '6.61 LB' });
  for (const [unit, size] of [['KS', 5.5115], ['MS', 0.0055115]]) {
    add(line, current, unit + ' pack conversion with PC', {
      mode, overrides, fields: { ...fields, packUnit: unit, packSize: size, pc: 2500 }
    }, { pcShown: true, base: 1, rawTotalKg: 3, total: '3 KG', pounds: '6.61 LB' });
  }
  add(line, current, 'KS pack requires positive PC', {
    mode, fields: { ...fields, packUnit: 'KS', packSize: 100, pc: 0 }
  }, { hasResult: false, pcShown: true, total: '—' });
  add(line, current, 'Fractional order EA clears an existing result', {
    mode, fields, edit: { ea: 2.5 }
  }, { hasResult: false, total: '—' });
  add(line, current, 'Zero pack size clears an existing result', {
    mode, fields, edit: { packSize: 0 }
  }, { hasResult: false, total: '—' });
  add(line, current, 'Count sample exposes PC for a weight order', {
    mode, fields, samples: [[1, 10, 'KS']]
  }, line === '1'
    ? { hasResult: true, pcShown: true, invalidSample: true, samples: 0 }
    : { hasResult: false, pcShown: true, total: '—', error: 'Complete or remove invalid custom sample rows.' });
  add(line, current, 'Pack All with exactly enough after reservation', {
    mode, overrides, fields: { ...fields, availableKg: 0.4 }, samples: [[1, 0.1, 'KG']]
  }, { packShown: true, full: '3 EA', remaining: '0.000 KG', difference: '0 EA' });
  add(line, current, 'Pack All at exactly the sample reserve', {
    mode, overrides, fields: { ...fields, availableKg: 0.1 }, samples: [[1, 0.1, 'KG']]
  }, { full: '0 EA', remaining: '0.000 KG', difference: '-3 EA', packError: null });
  add(line, current, 'Pack All below sample reserve', {
    mode, overrides, fields: { ...fields, availableKg: 0.09 }, samples: [[1, 0.1, 'KG']]
  }, { packError: 'Not enough available seed for samples: 0.090 KG available, 0.100 KG reserved.' });
  add(line, current, 'Pack All rejects negative available weight', {
    mode, overrides, fields: { ...fields, availableKg: -1 }
  }, { packPrompt: 'Enter a valid KG amount.' });
  add(line, current, 'Genuine fraction above the KG ceiling boundary', {
    mode, overrides, fields: { ...fields, packSize: 0.0701, ea: 100 }
  }, { rawTotalKg: 7.01, total: '8 KG', pounds: '17.64 LB' });
  corrected(line, 'Whole-KG ceiling of 100 × 0.07 KG', {
    mode, overrides, fields: { ...fields, packSize: 0.07, ea: 100 }
  }, { total: '7 KG', pounds: '15.43 LB' }, { total: '8 KG', pounds: '17.64 LB' });
  corrected(line, 'Pack All for 0.29999999999 KG at 0.1 KG per bag', {
    mode, overrides, fields: { ...fields, availableKg: '0.29999999999' }
  }, { full: '2 EA', remaining: '0.100 KG', difference: '-1 EA' },
  { full: '3 EA', remaining: '0.000 KG', difference: '0 EA' });

  if (mode || packOnly(line)) {
    add(line, current, 'Negative tare clears totals and gross target', {
      mode, fields, edit: { tare: -0.01 }
    }, { hasResult: false, total: '—', grossDisplay: '—' });
    corrected(line, 'Reset and reselect LB tare after a previous LB selection', {
      mode, fields: { tareUnit: 'LB' }, reset: true,
      actions(test) {
        assert.equal(test.get('tareUnit').value, line === 'standalone' ? 'KG' : 'LB');
        test.set(kg(10, 2, { tare: 1 }));
        test.set({ tareUnit: 'LB' });
      }
    }, { tareEntry: '2.205', tareKg: line === 'standalone' ? 1.0001814388097614 : 1 }, { tareEntry: '1', tareKg: 0.4535970244035199 });
  }
  if (mode) {
    corrected(line, 'Fractional Extra EA entered after a valid calculation', {
      mode, fields: kg(10, 2), edit: { extra: 0.5 }
    }, { hasResult: false, total: '—', error: 'Extra EA must be a whole number of zero or greater.' },
    { hasResult: false, total: '26 KG', error: 'Extra EA must be a whole number of zero or greater.' });
  }
}

const coverage = 'coverage';
add('leg', coverage, 'Custom overpack preserves treated fill, sample reserve and exact bag boundary', {
  fields: kg(10, 2, { crop: 'shrunkenCorn', productionOverpack: 2.75, tare: 0.25, availableKg: 25.7966 })
}, { over: 2.75, chem: 1.2, netBag: 10.3983, rawTotalKg: 25.7966, total: '26 KG',
  full: '2 EA', remaining: '0.000 KG', grossDisplay: '10.648 KG' });

add('leg', coverage, 'Custom zero on untreated parent seed preserves the sample preset', {
  fields: kg(10, 2, { seedType: 'parent', condition: 'untreated', productionOverpack: 0, availableKg: 21.5 })
}, { over: 0, chem: 0, regular: 1.5, netBag: 10, total: '22 KG',
  full: '2 EA', remaining: '0.000 KG' });

add('leg', coverage, 'Reject out of range custom overpack and clear prior packing results', {
  fields: kg(10, 2, { availableKg: 30 }), edit: { productionOverpack: -0.1 }
}, { hasResult: false, total: '—', packShown: false, error: 'Enter an overpack percentage from 0 to 100.' });


for (const line of Object.keys(lines)) {
  const mode = packMode(line);
  const overrides = noRates(line);
  const fields = kg('1e-1', 3, line === '1' ? { l1OverCustom: 0, l1Regular: 0 } : { regular: 'none' });

  for (const [size, total] of [
    ['0.069999999999999999', '7 KG'], ['7e-2', '7 KG'], ['0.070000000000000001', '8 KG']
  ]) {
    add(line, coverage, 'Decimal ceiling boundary, 100 × ' + size + ' KG', {
      mode, overrides, fields: { ...fields, ea: 100, packSize: size }
    }, { total });
  }
  for (const [unit, size] of [['LB', '2.2046e1'], ['KS', '5.5115e1'], ['MS', '5.5115e-2']]) {
    add(line, coverage, 'Exact ' + unit + ' boundary with exponent notation', {
      mode, overrides, fields: { ...fields, packUnit: unit, packSize: size, pc: '2.5e3' }
    }, { total: '30 KG' });
  }
  add(line, coverage, 'LB ceiling detects a genuine excess lost by Number', {
    mode, overrides, fields: { ...fields, packUnit: 'LB', packSize: '22.046000000000000001', ea: 1 }
  }, { total: '11 KG' });
  add(line, coverage, 'Pack All exact 0.3 KG for three 0.1 KG bags', {
    mode, overrides, fields: { ...fields, availableKg: '3e-1' }
  }, { full: '3 EA', remaining: '0.000 KG', difference: '0 EA' });
  add(line, coverage, 'Pack All decimal shortfall with identical binary inventory', {
    mode, overrides, fields: { ...fields, availableKg: '0.29999999999999999' }
  }, { full: '2 EA', remaining: '0.100 KG', difference: '-1 EA' });
  add(line, coverage, 'Pack All genuine excess with exact half-step display', {
    mode, overrides, fields: { ...fields, availableKg: '0.3005' }
  }, { full: '3 EA', remaining: '0.001 KG', difference: '0 EA' });
  add(line, coverage, 'Zero inventory cannot fill a very small bag', {
    mode, overrides, fields: { ...fields, packSize: '1e-10', availableKg: 0 }
  }, { full: '0 EA', remaining: '0.000 KG', difference: '-3 EA' });

  const reserveFields = { ...fields, ...(line === '1' ? { l1Regular: '1e-1' } : {}), availableKg: '0.3' };
  const reserveRows = line === '1' ? [[1, '2e-1', 'KG']] : [[1, '1e-1', 'KG'], [1, '2e2', 'G']];
  add(line, coverage, 'Pack All at the exact sum of decimal sample weights', {
    mode, overrides, fields: reserveFields, samples: reserveRows
  }, { full: '0 EA', remaining: '0.000 KG', packError: null });
  add(line, coverage, 'Pack All just below the exact composite sample reserve', {
    mode, overrides, fields: { ...reserveFields, availableKg: '0.299999999999999999' }, samples: reserveRows
  }, { packError: 'Not enough available seed for samples: 0.300 KG available, 0.300 KG reserved.' });

  const mixedFields = line === '1' ? { l1OverCustom: '2.5e1', l1Regular: 0 } : { regular: 'none' };
  add(line, coverage, 'Mixed sample units and preserved treatment or packing basis', {
    mode,
    overrides: { [line + '|' + crop(line) + '|commercial']: { over: 25, chem: 20 } },
    fields: kg(4, 2, { ...mixedFields, pc: '2.5e3', availableKg: '15.499999999999999' }),
    samples: [
      line === '1' ? [2, '2.5e-1', 'KG'] : [2, '2.5e2', 'G'],
      [1, '2.2046e0', 'LB'], [1, '5.5115e0', 'KS'], [1, '5.5115e-3', 'MS']
    ]
  }, packOnly(line)
    ? { samples: 3.5, total: '16 KG', full: '1 EA', remaining: '6.000 KG', difference: '-1 EA' }
    : { samples: 3.5, total: '14 KG', full: '2 EA', remaining: '2.000 KG', difference: '0 EA' });

  if (line === '1') continue;
  add(line, coverage, 'Save in KG, switch to LB, load the saved KG tare, then switch both ways', {
    mode, fields: kg(10, 2, { tare: 1.25 }),
    actions(test) {
      test.get('save').dispatch('click');
      const stored = test.saved();
      assert.equal(stored.length, 1);
      assert.equal(stored[0].tareKg, 1.25);
      test.set({ tareUnit: 'LB' });
      test.loadSaved();
      assert.equal(test.get('tareUnit').value, 'KG');
      assert.equal(test.get('tare').value, line === 'standalone' ? '1.250' : '1.25');
      test.set({ tareUnit: 'LB' });
      assert.equal(test.get('tare').value, '2.756');
      test.set({ tareUnit: 'KG' });
    }
  }, { tareEntry: line === 'standalone' ? '1.250' : '1.25', tareKg: 1.25 });
  add(line, coverage, 'Return through home after LB and convert KG to LB and back', {
    mode, fields: { tareUnit: 'LB' },
    actions(test) {
      test.get('homeShortcut').dispatch('click');
      test.navigate(line, mode);
      if (line === '3' || line === '4' || line === 'leg') {
        assert.equal(test.get('tareUnit').value, 'LB');
        test.set({ tareUnit: 'KG' });
      }
      test.set(kg(10, 2, { tare: 1, tareUnit: 'LB' }));
      assert.equal(test.get('tare').value, '2.205');
      test.set({ tareUnit: 'KG' });
    }
  }, { tareEntry: line === 'standalone' ? '1.000' : '1', tareKg: 1 });
  if (!mode) continue;

  add(line, coverage, 'Treat Only exact ceiling with the alternate mode selected', {
    mode: 'treat', overrides, fields: kg('7e-2', 100, { regular: 'none' })
  }, { total: '7 KG', packShown: true });
  add(line, coverage, 'Switch to Treat Only and back after using LB tare', {
    mode, fields: { tareUnit: 'LB' },
    actions(test) {
      test.get('back').dispatch('click');
      test.navigate(line, 'treat');
      assert.equal(test.get('tareField').hidden, true);
      test.get('back').dispatch('click');
      test.navigate(line, 'pack');
      if (line === '3' || line === '4' || line === 'leg') {
        assert.equal(test.get('tareUnit').value, 'LB');
        test.set({ tareUnit: 'KG' });
      }
      test.set(kg(10, 2, { tare: 1, tareUnit: 'LB' }));
    }
  }, { tareEntry: '2.205', tareKg: 1 });

  for (const extra of [-1, 0.5]) {
    add(line, coverage, 'Invalid Extra EA clears prior results, shows a disclosure notice and blocks saving: ' + extra, {
      mode, overrides, fields: kg(10, 2, { regular: 'none', tare: 1, availableKg: 25 }),
      actions(test) {
        test.get('standaloneGuide').open = true;
        test.get('standaloneGuide').dispatch('toggle');
        for (const id of ['guideContent', 'breakdown', 'packAllOutput']) assert.ok(test.get(id).innerHTML);
        test.set({ extra });
        test.get('save').dispatch('click');
        assert.equal(test.saved().length, 0);
        assert.equal(test.alerts.length, 1);
        test.set({ packSize: 0 });
        assert.equal(test.get('eaSummary').textContent, 'Calculated EA: —');
        test.set({ packSize: 10 });
      }
    }, { hasResult: false, total: '—', pounds: '—', baseDisplay: '—', grossDisplay: '—',
      guide: '<p>Enter order details to calculate.</p>', breakdown: '<p>Enter order details to calculate.</p>',
      packOutput: '', packShown: false, eaSummary: 'Calculated EA: —',
      packContext: 'Enter order details to calculate.', error: 'Extra EA must be a whole number of zero or greater.' });
  }
  add(line, coverage, 'Blank Extra EA recovers as zero, then a whole extra bag recalculates', {
    mode, overrides, fields: kg(10, 2, { regular: 'none', tare: 1, availableKg: 25 }),
    actions(test) {
      test.set({ extra: 0.5 });
      assert.equal(test.result(), null);
      test.set({ extra: '' });
      assert.equal(test.result().extraEa, 0);
      assert.equal(test.get('totalKg').textContent, '20 KG');
      test.set({ extra: 1 });
    }
  }, { total: '30 KG', error: null, full: '2 EA', remaining: '5.000 KG',
    difference: '0 EA', grossDisplay: '11.000 KG', calculatedEa: 3 });
}

add('4', coverage, 'Enter a different production line after having used LB tare', {
  mode: 'pack',
  actions(test) {
    test.navigate('3', 'pack');
    test.set({ tareUnit: 'LB' });
    test.get('homeShortcut').dispatch('click');
    test.navigate('4', 'pack');
    assert.equal(test.get('tareUnit').value, 'LB');
    test.set(kg(10, 2, { tare: 1 }));
    test.set({ tareUnit: 'LB' });
  }
}, { tareEntry: '2.205', tareKg: 1 });

const continuous = new Set(['base', 'netBag', 'rawTotalKg', 'tareKg', 'customSampleKg', 'samples']);
function compare(actual, expected) {
  for (const [key, value] of Object.entries(expected)) {
    if (typeof value === 'number' && continuous.has(key)) {
      assert.ok(Number.isFinite(actual[key]) && Math.abs(actual[key] - value) <= 1e-9,
        key + ': expected ' + value + ', got ' + actual[key]);
    } else {
      assert.equal(actual[key], value, key);
    }
  }
}

const counts = {};
let failures = 0;
for (const { line, group, name, inputs, expected, build52 } of scenarios) {
  const tally = counts[line] ??= { approved: 0, characterization: 0, corrected: 0, coverage: 0, failed: 0 };
  try {
    const observed = readout(open(line, inputs.mode, inputs.overrides), inputs);
    compare(observed, expected);
    if (build52) {
      const actual = Object.fromEntries(Object.keys(expected).map(key => [key, observed[key]]));
      console.log(JSON.stringify({ line: lines[line], name, build52, actual, status: 'CORRECTED' }));
    }
    tally[group]++;
  } catch (error) {
    failures++;
    tally.failed++;
    console.error(lines[line] + ' / ' + group + ' / ' + name + '\n' + error.stack);
  }
}
for (const [line, tally] of Object.entries(counts)) console.log(lines[line], tally);
const corrections = Object.values(counts).reduce((sum, tally) => sum + tally.corrected, 0);
console.log('Production lines: ' + (scenarios.length - failures) + ' passed (including '
  + corrections + ' corrected-result regressions), ' + failures + ' failed');
if (failures) process.exitCode = 1;
