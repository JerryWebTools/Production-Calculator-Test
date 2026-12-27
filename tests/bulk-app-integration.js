// Exercise the actual Bulk Line calculation with the shared exact weight helpers.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const app = fs.readFileSync(path.join(__dirname, '../app.js'), 'utf8');
function section(start,end) {
 const a=app.indexOf(start), b=app.indexOf(end,a+1);
 assert.ok(a>=0&&b>a,start);
 return app.slice(a,b);
}
const {plan,sampleWeights}=vm.runInNewContext([
 'const F=2.2046; const validPositive=x=>Number.isFinite(x)&&x>0;',
 section('function lineDecimal(', 'let linePackFractions'),
 section('function bulkWeight(', "const BULK_DRAFT_KEY"),
 section('function bulkSampleWeights(', 'function bulkUpdate('),
 '({plan:bulkPlan,sampleWeights:bulkSampleWeights})'
].join('\n'));
const base={basis:'total',unit:'KG',size:'1000',poUnit:'KG',poWeight:'35400',ea:'25',pc:'3896',
 over:'0',chem:'0',samples:[5n,1n],distribution:'11547'};
const run=fields=>plan({...base,...fields});
const number=([num,den])=>Number(num)/Number(den);
const equal=run({basis:'equal'});
assert.equal(equal.options.length,5);
assert.equal(equal.recommended.count,16n);
assert.equal(equal.recommended.halfKg,1442n);
assert.equal(number(equal.recommended.remaining),6);
assert.deepEqual(Array.from(equal.options,o=>[o.count,Number(o.halfKg)/2,number(o.remaining)]),
 [[14n,824,6],[15n,769,7],[16n,721,6],[17n,678.5,7.5],[18n,641,4]]);
for (const option of equal.options) {
 assert.ok(number(option.remaining)>=0);
 assert.equal(Number(option.count*option.halfKg)/2+number(option.remaining),11542);
}
assert.equal(run({basis:'equal',distribution:'4.999'}).options.length,0);
assert.equal(run({basis:'equal',distribution:'5.75'}).options.length,1);
const exportOrder=run({ea:'0'});
assert.equal(exportOrder.full,35n);
assert.equal(number(exportOrder.partial),400);
assert.equal(number(exportOrder.required),35405);
const domestic=run({basis:'per',unit:'LB',size:'2000',over:'1',chem:'0',poWeight:'1'});
assert.equal(domestic.full,25n);
assert.equal(domestic.partial[0],0n);
assert.equal(domestic.requiredKg,22912n);
assert.equal(run({basis:'per',unit:'LB',size:'2000',over:'1',samples:[6n,1n]}).requiredKg,22913n);
assert.ok(Math.abs(number(domestic.fill)*2.2046-2020)<1e-9);
const domesticWeight=run({poWeight:'5100',poUnit:'LB',size:'2500',unit:'LB',over:'1',ea:''});
assert.equal(domesticWeight.full,2n);
assert.ok(Math.abs(number(domesticWeight.partialFill)*2.2046-101)<1e-9);
assert.equal(number(domesticWeight.partial)*2.2046,100);
const tl=run({basis:'per',unit:'TL',size:'2.5',over:'1'});
const lb=run({basis:'per',unit:'LB',size:'2500',over:'1'});
assert.equal(number(tl.net),number(lb.net));
assert.equal(number(tl.required),number(lb.required));
assert.equal(number(run({basis:'per',unit:'TL',size:'2',over:'1'}).required),number(domestic.required));
const count=run({basis:'per',unit:'MS',size:'5',ea:'2',over:'1'});
assert.equal(count.full,2n);
assert.equal(count.partialFill[0],0n);
assert.equal(run({basis:'per',unit:'KS',size:'5000',ea:'2',over:'1'}).requiredKg,count.requiredKg);
assert.equal(run({basis:'per',unit:'MS',pc:''}),null);
assert.equal(run({basis:'per',ea:'2.5'}),null);
assert.equal(run({basis:'total',poWeight:'',ea:'12'}),null);
assert.equal(run({poWeight:'1000.000000001'}).requiredKg,1006n);
assert.equal(run({poWeight:'999.999999999'}).full,0n);
assert.equal(run({poUnit:'TL',poWeight:'2.5',unit:'LB',size:'2500'}).partial[0],0n);
assert.equal(run({basis:'per',size:'1000',ea:'1',over:'1',chem:'2'}).requiredKg,1036n);
// Historical explicit inputs, independent of the changed presets and order-basis UI.
assert.equal(number(run({poWeight:'30000',over:'0.5'}).required),30155);
assert.equal(run({poWeight:'29741',over:'0.5'}).requiredKg,29895n);
assert.equal(run({basis:'per',unit:'MS',size:'5',ea:'60',over:'1',chem:'1.2'}).requiredKg,35706n);
assert.equal(run({poWeight:'741',over:'0.5'}).requiredKg,750n);
const samples=sampleWeights([
 {qty:'2',weight:'5',unit:'KS'}, {qty:'1',weight:'250',unit:'G'}, {qty:'2',weight:'0.25',unit:'KG'}
],'2500');
assert.equal(samples.invalid,false);
assert.ok(Math.abs(number(samples.custom)-(4/2.2046+0.75))<1e-12);
assert.equal(sampleWeights([{qty:'1',weight:'1',unit:'MS'}],'').invalid,true);
console.log('PASS Bulk Line exact planning: historical cases, total PO partials, EA/KS/MS, TL, rates, boundary and equal-weight alternatives');
