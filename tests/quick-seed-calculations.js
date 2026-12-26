'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const app = fs.readFileSync(path.join(__dirname, '../app.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');

function sourceBetween(source, start, end) {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from + start.length);
  assert.ok(from >= 0 && to > from, 'Missing source section: ' + start);
  return source.slice(from, to);
}

const controls = sourceBetween(html, '<section id="quickSeed" hidden>', '</section>');
const appCode = [
  sourceBetween(app, 'const $=id=>', '\n').replace(/^.*F=(\d+\.\d+).*$/, 'const F=$1;'),
  sourceBetween(app, 'const esc=', '\n'),
  sourceBetween(app, 'const productionText=', '\n'),
  sourceBetween(app, 'const isPackingLine=', '\n'),
  sourceBetween(app, 'function renderOperationalGuide(', 'function renderPackAll('),
  sourceBetween(app, 'const fmt=', '\n'),
  sourceBetween(app, 'function formulaText(', '\n'),
  sourceBetween(app, 'function packFormula(', 'function renderLinePackAll('),
  sourceBetween(app, "let qsOperation=", 'function saveQuickSeedDraft('),
  sourceBetween(app, 'function qsChooseTareUnit(', 'function syncQsOperation('),
  sourceBetween(app, 'function syncQsOperation(', 'const QS_ORDERS_KEY'),
  sourceBetween(app, 'function qsDecimalFraction(', '// Pack All works'),
  sourceBetween(app, 'function renderPackAll(', "$('quickSeedHome').onclick="),
  sourceBetween(app, "document.querySelectorAll('[data-qs-operation]').forEach(b=>b.addEventListener",
    '// PO Weight Calculator:')
].join('\n');
const calculator = new vm.Script(appCode, { filename: 'app.js (Quick Seed extraction)' });

function mockElement() {
  const listeners = new Map();
  return {
    value: '', textContent: '', innerHTML: '', hidden: false, children: [], dataset: {},
    classList: { toggle() {} },
    setAttribute() {},
    addEventListener(event, handler) { listeners.set(event, handler); },
    dispatch(event) {
      const handler = listeners.get(event);
      assert.ok(handler, 'Missing Quick Seed ' + event + ' handler');
      handler();
    },
    append(...children) { this.children.push(...children); },
    replaceChildren() { this.children = []; }
  };
}

function runCalculator(inputs) {
  const elements = new Map();
  const datasetKeys = { operation: 'qsOperation', unit: 'qsUnit', 'tare-unit': 'qsTareUnit' };
  const buttons = { operation: new Map(), unit: new Map(), 'tare-unit': new Map() };
  for (const [tag] of controls.matchAll(/<[a-z][^>]*>/gi)) {
    const id = tag.match(/\bid="([^"]+)"/)?.[1];
    if (id?.startsWith('qs')) {
      const element = mockElement();
      element.value = tag.match(/\bvalue="([^"]*)"/)?.[1] ?? '';
      element.hidden = /\shidden(?=\s|>)/.test(tag);
      elements.set(id, element);
    }
    const button = tag.match(/\bdata-qs-(operation|unit|tare-unit)="([^"]+)"/);
    if (button) {
      const [, kind, value] = button;
      const element = mockElement();
      element.dataset[datasetKeys[kind]] = value;
      buttons[kind].set(value, element);
    }
  }

  const $ = id => {
    assert.ok(elements.has(id), 'Missing Quick Seed element: ' + id);
    return elements.get(id);
  };
  const totalMeaning = mockElement();
  $('qsTotalKg').closest = () => ({ querySelector: () => totalMeaning });

  const document = {
    createElement: mockElement,
    querySelectorAll(selector) {
      const kind = Object.keys(buttons).find(key => selector === '[data-qs-' + key + ']');
      assert.ok(kind, 'Unexpected selector: ' + selector);
      return [...buttons[kind].values()];
    }
  };
  calculator.runInNewContext({ $, document, prefs: { language: 'en' }, saveQuickSeedDraft() {} });

  const { unit, operation, tareUnit, ...fields } = inputs;
  if (tareUnit) buttons['tare-unit'].get(tareUnit).dispatch('click');
  for (const [field, value] of Object.entries(fields)) $('qs' + field).value = String(value);
  if (unit) buttons.unit.get(unit).dispatch('click');
  if (operation) buttons.operation.get(operation).dispatch('click');
  $(Object.hasOwn(fields, 'Available') ? 'qsAvailable' : 'qsSize').dispatch('input');

  const weight = prefix => [$(prefix + 'Kg').textContent, $(prefix + 'Lb').textContent];
  const error = id => $(id).hidden ? null : $(id).textContent;
  const breakdown = Object.fromEntries($('qsBreakdown').children
    .filter(row => row.className === 'detailrow')
    .map(row => row.children.map(cell => cell.textContent)));

  return {
    net: weight('qsNet'), fill: weight('qsFill'), gross: weight('qsGross'), total: weight('qsTotal'),
    fillHidden: $('qsFillCard').hidden, grossHidden: $('qsGrossCard').hidden, pcHidden: $('qsPcField').hidden,
    chemHidden: $('qsChemField').hidden, tareHidden: $('qsTareField').hidden,
    packFillHidden: $('qsPackAllFillCard').hidden,
    guideTitles: [...$('qsGuide').innerHTML.matchAll(/class="guideNum">\d+<\/span><strong>([^<]+)/g)]
      .map(([, title]) => title),
    heading: $('qsTotalHeading').textContent,
    samples: breakdown['Samples (KG)'], raw: breakdown['Seed + Overpack + Samples'],
    seedPerBag: breakdown['Seed + Overpack / EA'], orderError: error('qsError'),
    packExpanded: !$('qsPackAllExpanded').hidden, packError: error('qsPackAllError'),
    pack: Object.fromEntries(Object.entries({
      full: 'Ea', order: 'PoEa', difference: 'Difference', outcome: 'DifferenceMessage',
      remaining: 'Remaining', used: 'Used', fill: 'FillTotal'
    }).map(([key, suffix]) => [key, $('qsPackAll' + suffix).textContent])),
    packRounding: $('qsPackFormula').innerHTML.match(/(?:Round down = |Full bags: )[^<]+/)?.[0] ?? null,
    packBoundary: $('qsPackFormula').innerHTML.match(/<div>([^<]+ ÷ [^<]+)<\/div><div>(Less than [^<]+)/)?.slice(1) ?? null
  };
}

// Fixed expectations were calculated independently from the documented unit and weight
// rules using decimal arithmetic and 2.2046 LB/KG. Display strings include units.
const kgLb = (kg, lb) => [kg + ' KG', lb + ' LB'];
const noWeight = ['—', '—'];
const standard = { Size: 100, Ea: 100, Pc: 2500, Over: 1, Chem: 1, Samples: 5, Tare: '.100', tareUnit: 'KG' };
const kgOrder = { unit: 'KG', Size: 10, Ea: 2, Over: 0, Chem: 0, Samples: 0 };
const short = 'Bags short of order';
const extra = 'Extra bags possible';
const exact = 'Exact order quantity';
const samplesWarning = 'Available seed is less than the samples reserved. No full bags can be packed.';
const invalidOrder = 'Enter a positive pack size, whole-number EA, valid PC for KS/MS, percentages from 0 to 100, and nonnegative samples/tare.';
const invalidAvailable = 'Enter a valid nonnegative available seed weight in KG.';
const clearedPack = {
  full: '—', order: '—', difference: '—', outcome: '—', remaining: '—', used: '—', fill: '—'
};

function pack(full, order, difference, outcome, remaining, used, fill) {
  return {
    full: full + ' EA', order: order + ' EA', difference: difference + ' EA', outcome,
    remaining: remaining + ' KG', used: used + ' KG', fill: fill + ' KG'
  };
}

const approved = [
  ['100 KS checkpoint with customary 1% overpack and 5 KG sample', standard, {
    net: kgLb('18.144', '40.00'), seedPerBag: '18.325 KG / 40.40 LB',
    fill: kgLb('18.509', '40.80'), gross: kgLb('18.609', '41.02'), grossHidden: false,
    raw: '1,837.532 KG / 4,051.02 LB', total: kgLb('1,838', '4,052.05'),
    samples: '5.000 KG', pcHidden: false, orderError: null
  }],
  ['25 KG per bag, 2 EA, zero overpack, chemical and samples',
    { ...kgOrder, Size: 25 }, {
      net: kgLb('25.000', '55.12'), fill: kgLb('25.000', '55.12'),
      total: kgLb('50', '110.23'), pcHidden: true, orderError: null
    }],
  ['40 LB converts to KG before applying the whole-KG ceiling',
    { ...kgOrder, unit: 'LB', Size: 40, Ea: 1 }, {
      net: kgLb('18.144', '40.00'), fill: kgLb('18.144', '40.00'),
      total: kgLb('19', '41.89'), pcHidden: true
    }],
  ['Operational LB factor gives exactly 1,000 KG',
    { ...kgOrder, unit: 'LB', Size: '2204.6', Ea: 1 }, {
      net: kgLb('1,000.000', '2,204.60'), fill: kgLb('1,000.000', '2,204.60'),
      total: kgLb('1,000', '2,204.60'), pcHidden: true
    }],
  ['0.1 MS matches 100 KS with the same PC and quantity',
    { ...standard, unit: 'MS', Size: '.1' }, {
      net: kgLb('18.144', '40.00'), fill: kgLb('18.509', '40.80'), total: kgLb('1,838', '4,052.05')
    }],
  ['Decimal weight with custom overpack and combined sample mass',
    { ...kgOrder, Size: '12.5', Ea: 3, Over: '1.25', Chem: '1.2', Samples: '2.75', Tare: '.125', tareUnit: 'KG', Available: 41 }, {
      net: kgLb('12.500', '27.56'), fill: kgLb('12.808', '28.24'), gross: kgLb('12.933', '28.51'),
      samples: '2.750 KG', raw: '40.719 KG / 89.77 LB', total: kgLb('41', '90.39'),
      pack: pack(3, 3, 0, exact, '0.281', '37.969', '38.424')
    }],
  ['Entered Parent/Basic reference values of 0.5% overpack and 1.5 KG regular sample',
    { ...kgOrder, Ea: 4, Over: '.5', Samples: '1.5' }, {
      seedPerBag: '10.050 KG / 22.16 LB', raw: '41.700 KG / 91.93 LB', total: kgLb('42', '92.59')
    }],
  ['Treating Only ignores chemical and hides packing weights',
    { ...kgOrder, operation: 'treat', Over: 1, Chem: '', Samples: 5, Tare: '.1' }, {
      total: kgLb('26', '57.32'), fillHidden: true, grossHidden: true, orderError: null
    }],
  ['Treating Only ignores invalid stored chemical, tare and weight-mode PC',
    { ...kgOrder, operation: 'treat', Pc: 'invalid', Chem: 'invalid', Tare: 'invalid',
      Over: 1, Samples: 5, Available: 40 }, {
      total: kgLb('26', '57.32'), pcHidden: true, chemHidden: true, tareHidden: true,
      fillHidden: true, grossHidden: true, packFillHidden: true, orderError: null,
      pack: pack(3, 2, '+1', 'Extra bag possible', '4.700', '30.300', '30.300'),
      guideTitles: ['Calculate seed weight per pack', 'Calculate the order weight',
        'Add extra seed (overpack)', 'Add samples', 'Round up the total weight']
    }],
  ['Packing Only with untreated material and pre-chemical available seed',
    { ...kgOrder, operation: 'pack', Over: 1, Samples: 5, Available: '25.25' }, {
      fill: kgLb('10.100', '22.27'), total: kgLb('26', '57.32'),
      pack: pack(2, 2, 0, exact, '0.050', '20.200', '20.200'), packError: null
    }],
  ['Pack All exact weight and quantity after sample reservation',
    { ...kgOrder, Samples: 5, Available: 25 }, {
      pack: pack(2, 2, 0, exact, '0.000', '20.000', '20.000'),
      packError: null, packRounding: 'Round down = 2 EA'
    }],
  ['Pack All exact quantity with a remainder and treated fill', { ...standard, Available: 1838 }, {
    pack: pack(100, 100, 0, exact, '0.468', '1,832.532', '1,850.857'), packError: null
  }],
  ['Pack All shortfall', { ...standard, Available: 1800 }, {
    pack: pack(97, 100, -3, short, '17.444', '1,777.556', '1,795.332')
  }],
  ['Pack All surplus', { ...standard, Available: 1900 }, {
    pack: pack(103, 100, '+3', extra, '7.492', '1,887.508', '1,906.383')
  }],
  ['Pack All surplus with zero chemical and unchanged seed use',
    { ...standard, Chem: 0, Available: 1900 }, {
      pack: pack(103, 100, '+3', extra, '7.492', '1,887.508', '1,887.508')
    }],
  ['Pack All near threshold uses unrounded weight per bag',
    { ...standard, Available: '1837.51' }, {
      pack: pack(99, 100, -1, 'Bag short of order', '18.303', '1,814.207', '1,832.349')
    }],
  ['Pack All below sample reserve', { ...standard, Available: 3 }, {
    pack: pack(0, 100, -100, short, '0.000', '0.000', '0.000'),
    packError: samplesWarning, packRounding: null
  }],
  ['Pack All can reserve the sample but cannot fill a bag', { ...standard, Available: 20 }, {
    pack: pack(0, 100, -100, short, '15.000', '0.000', '0.000'), packError: null
  }],
  ['Pack All exact decimal multiple: 0.3 KG available for 0.1 KG bags',
    { ...kgOrder, Size: '.1', Ea: 3, Available: '.3' }, {
      pack: pack(3, 3, 0, exact, '0.000', '0.300', '0.300'), packRounding: 'Round down = 3 EA'
    }],
  ['Whole-KG ceiling at an exact decimal total: 100 × 0.07 KG',
    { ...kgOrder, Size: '.07', Ea: 100 }, {
      raw: '7.000 KG / 15.43 LB', total: kgLb('7', '15.43')
    }]
];

// These cases document Build 51 behavior where policy is open or validation is
// implementation-defined. Quick Seed accepts one manually entered sample mass.
// It has no regular/custom selector, sample rows or automatic overpack field.
const characterization = [
  ['Treated Packing Only currently uses the pre-chemical basis',
    { ...kgOrder, operation: 'pack', Over: 1, Chem: 1, Samples: 5, Tare: '.1', Available: '25.3' }, {
      heading: 'TOTAL SEED FOR PACKING', samples: '5.000 KG', fill: kgLb('10.201', '22.49'),
      raw: '25.200 KG / 55.56 LB', total: kgLb('26', '57.32'),
      pack: pack(2, 2, 0, exact, '0.100', '20.200', '20.402')
    }],
  ['Initial blank form and available seed', {}, {
    net: noWeight, fill: noWeight, total: noWeight, orderError: null,
    packExpanded: false, packError: null, pack: clearedPack
  }],
  ['Blank overpack does not apply the 1% placeholder', { ...standard, Over: '' }, {
    total: noWeight, orderError: null
  }],
  ['Blank sample does not apply the 5 KG placeholder', { ...standard, Samples: '' }, {
    total: noWeight, orderError: null
  }],
  ['Blank required PC in a KS order', { ...standard, Pc: '' }, {
    total: noWeight, orderError: null
  }],
  ['Zero pack size', { ...standard, Size: 0 }, { total: noWeight, orderError: invalidOrder }],
  ['Zero PC', { ...standard, Pc: 0 }, { total: noWeight, orderError: invalidOrder }],
  ['Zero EA', { ...standard, Ea: 0 }, { total: noWeight, orderError: invalidOrder }],
  ['Fractional EA', { ...standard, Ea: '2.5' }, { total: noWeight, orderError: invalidOrder }],
  ['Negative sample mass', { ...standard, Samples: -1 }, { total: noWeight, orderError: invalidOrder }],
  ['Overpack above 100%', { ...standard, Over: '100.01' }, { total: noWeight, orderError: invalidOrder }],
  ['Malformed pack size', { ...standard, Size: 'abc' }, { total: noWeight, orderError: invalidOrder }],
  ['Decimal PC is accepted', { ...standard, Size: '.001', Pc: '2.5', Ea: 1, Over: 0, Chem: 0, Samples: 0 }, {
    net: kgLb('0.181', '0.40'), total: kgLb('1', '2.20'), orderError: null
  }],
  ['Zero available with zero samples expands Pack All', { ...kgOrder, Available: 0 }, {
    packExpanded: true, pack: pack(0, 2, -2, short, '0.000', '0.000', '0.000'), packError: null
  }],
  ['Negative available seed', { ...kgOrder, Available: '-1' }, {
    total: kgLb('20', '44.09'), pack: clearedPack, packError: invalidAvailable
  }],
  ['Grouped numeric text is rejected by Pack All', { ...kgOrder, Available: '1,000' }, {
    pack: clearedPack, packError: invalidAvailable
  }],
  ['Available seed with an incomplete order', { Available: 25 }, {
    total: noWeight, pack: clearedPack, packError: 'Complete the order details above to calculate Pack All.'
  }]
];

const decimalPack = { ...kgOrder, Size: '.1', Ea: 3 };
const boundary = [
  ['Genuine KG excess shares a binary Number with the exact boundary',
    { ...kgOrder, Size: '.070000000000000001', Ea: 100 }, { total: kgLb('8', '17.64') }],
  ['Genuine LB excess shares a binary Number with the exact boundary',
    { ...kgOrder, unit: 'LB', Size: '2204.6000000000001', Ea: 1 }, { total: kgLb('1,001', '2,206.80') }],
  ['Genuine KG deficit just below a whole total',
    { ...kgOrder, Size: '.069999999999999999', Ea: 100 }, { total: kgLb('7', '15.43') }],
  ['Pack All shortfall shares a binary Number with the exact boundary',
    { ...decimalPack, Available: '.29999999999999999' }, {
      pack: pack(2, 3, -1, 'Bag short of order', '0.100', '0.200', '0.200'),
      packRounding: 'Full bags: 2 EA',
      packBoundary: ['0.29999999999999999 KG ÷ 0.100 KG', 'Less than 3 EA']
    }],
  ['Pack All genuine fractional excess',
    { ...decimalPack, Available: '.30000000000000001' }, {
      pack: pack(3, 3, 0, exact, '0.000', '0.300', '0.300')
    }],
  ['Pack All exact boundary after sample reservation',
    { ...decimalPack, Samples: '.1', Available: '.4' }, {
      pack: pack(3, 3, 0, exact, '0.000', '0.300', '0.300')
    }],
  ['Pack All genuine shortfall within 1e-9 EA',
    { ...decimalPack, Available: '.29999999999' }, {
      pack: pack(2, 3, -1, 'Bag short of order', '0.100', '0.200', '0.200'),
      packRounding: 'Full bags: 2 EA',
      packBoundary: ['0.29999999999 KG ÷ 0.100 KG', 'Less than 3 EA']
    }],
  ['Pack All small weights after sample reservation',
    { ...kgOrder, Size: '.0000001', Ea: 3, Samples: '.0000002', Available: '.0000005' }, {
      pack: pack(3, 3, 0, exact, '0.000', '0.000', '0.000')
    }],
  ['Large exact total',
    { ...kgOrder, Size: '.07', Ea: 1000000 }, { total: kgLb('70,000', '154,322.00') }],
  ['Large Pack All order with genuine shortfall',
    { ...decimalPack, Ea: 1000000, Available: '99999.999999999999' }, {
      pack: pack('999,999', '1,000,000', -1, 'Bag short of order', '0.100', '99,999.900', '99,999.900')
    }],
  ['Fractional overpack and samples with exact Pack All',
    { ...kgOrder, Size: '.8', Ea: 100, Over: '1.25', Samples: '.1', Available: '81.1' }, {
      total: kgLb('82', '180.78'), pack: pack(100, 100, 0, exact, '0.000', '81.000', '81.000')
    }],
  ['KS with fractional PC and exact Pack All boundary',
    { ...kgOrder, unit: 'KS', Size: '2.2046', Pc: '62.5', Ea: 3, Available: '48' }, {
      pack: pack(3, 3, 0, exact, '0.000', '48.000', '48.000')
    }],
  ['Exact ceiling exceeds the safe-integer limit',
    { ...kgOrder, Size: '9007199254740991.1', Ea: 1 }, {
      total: noWeight, orderError: 'The values are too large to calculate safely.'
    }],
  ['Large fractional remainder retains input precision',
    { ...kgOrder, Size: 1, Ea: 1, Available: '9007199254740990.75' }, {
      pack: pack('9,007,199,254,740,990', 1, '+9,007,199,254,740,989', extra,
        '0.750', '9,007,199,254,740,990.000', '9,007,199,254,740,990.000')
    }],
  ['Sample reserve genuinely exceeds available despite identical binary Numbers',
    { ...kgOrder, Samples: '.30000000000000001', Available: '.3' }, {
      packError: samplesWarning, packRounding: null
    }]
];

let failures = 0;
for (const [group, cases] of Object.entries({ approved, characterization, boundary })) {
  let passed = 0;
  for (const [name, inputs, expected] of cases) {
    let actual;
    let error;
    try {
      const result = runCalculator(inputs);
      actual = Object.fromEntries(Object.keys(expected).map(key => [key, result[key]]));
      assert.deepEqual(actual, expected);
      passed++;
    } catch (failure) {
      error = failure.message;
      failures++;
    }
    console.log(JSON.stringify({ group, name, inputs, expected, actual, status: error ? 'FAIL' : 'PASS', error }));
  }
  console.log(group + ': ' + passed + ' passed, ' + (cases.length - passed) + ' failed');
}
console.log('Quick Seed: ' + (approved.length + characterization.length + boundary.length - failures) + ' passed, ' + failures + ' failed');
process.exitCode = failures ? 1 : 0;
