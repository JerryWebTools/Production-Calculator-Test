'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const s=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8');
const extract=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)+1));
const code=extract('function updateSampleToggle(','function reset(')+extract('const productionText=','function saveLineDraft(')+extract('const hasOperationDrafts=','const CROPS=')+extract('function renderLine1OverpackStatus(','function syncLine1(')+extract('function unitKg(','function sampleRows(')+extract('function calculate(){','function renderCalculationGuide()')+extract('function qsFormatRemainingKg(','// Pack All works')+extract('function packFormula(',"$('quickHome').onclick");
function run(fields={},rows=[],lang='en'){
 const els=new Map();const $=id=>{if(!els.has(id))els.set(id,{value:'',hidden:false,textContent:'',innerHTML:'',classList:{toggle(){},remove(){}},replaceChildren(){},setAttribute(){}});return els.get(id)};
 const defaults={packSize:100,ea:100,pc:2500,packUnit:'KS',seedType:'commercial',crop:'corn',condition:'treated',l1OverMode:'custom',l1OverCustom:1,l1Regular:5,regular:'auto',tare:0,tareUnit:'KG',availableKg:''};for(const [k,v] of Object.entries({...defaults,...fields}))$(k).value=String(v);$('extraPanel').hidden=true;
 const ctx={$,line:'1',mode:'treat',prefs:{language:lang},F:2.2046,lastResult:null,syncLine1(){},saveLineDraft(){},renderLineSampleSummary(){},updateExtra(){},sampleRows:()=>rows,rates:()=>({over:1,chem:0}),isPackOnly:()=>false,overrides:{},settingKey:()=>'',validPositive:n=>Number.isFinite(n)&&n>0,fmt:(n,d)=>Number(n).toFixed(d),esc:String,renderLine1Extras(){},renderCalculationGuide(){}};
 vm.createContext(ctx);vm.runInContext(code+"\ncalculate();renderLine1OverpackStatus($('seedType').value,prefs.language==='es');",ctx);return {r:ctx.lastResult,els,$};
}
const a=run();assert.equal(a.r.totalKg,1838);assert.equal(a.r.totalLb.toFixed(2),'4052.05');
assert.equal(run({seedType:'parent',l1OverCustom:.5,l1Regular:1.5}).r.totalKg,1825);
assert.equal(run({seedType:'peas',l1OverCustom:.5}).r.totalKg,1829);
assert.equal(run({packSize:25,packUnit:'KG',ea:2,l1OverCustom:0,l1Regular:0}).r.totalKg,50);
assert.equal(run({packSize:40,packUnit:'LB',ea:1,l1OverCustom:0,l1Regular:0}).r.totalKg,19);
assert.equal(run({packSize:.1,packUnit:'MS'}).r.totalKg,1838);
const b=run({},[{qty:'3',weight:'.5',unit:'KG'}]);assert.equal(b.r.samples,6.5);assert.equal(b.r.totalKg,1840);
assert.equal(run({},[{qty:'1',weight:'',unit:'KS'}]).r.invalidSample,false);
assert.equal(run({},[{qty:'2',weight:'',unit:'KS'}]).r.invalidSample,true);
assert.equal(run({packUnit:'KG',pc:''},[{qty:'1',weight:'10',unit:'KS'}]).r.invalidSample,true);
assert.equal(run({},[{qty:'1',weight:'10',unit:'KS'},{qty:'1',weight:'.01',unit:'MS'},{qty:'1',weight:'2.2046',unit:'LB'}]).r.customSampleKg.toFixed(3),'4.629');
assert.match(run({availableKg:1838}).$('packAllOutput').innerHTML,/100 EA/);
assert.match(run({availableKg:1},[],'es').$('packAllOutput').innerHTML,/Semilla insuficiente/);
console.log('PASS: 13 Line 1 calculation scenarios (actual calculate and Pack All, mocked DOM)');

const boundaryFields = { packSize: '.1', packUnit: 'KG', ea: 3, l1OverCustom: 0, l1Regular: 0.1 };
const below = run({ ...boundaryFields, availableKg: '.39999999999' }, [], 'es').$('packAllOutput').innerHTML;
assert.match(below, /0\.39999999999 KG − 0\.100 KG Muestras = 0\.29999999999 KG/);
assert.match(below, /0\.29999999999 KG ÷ 0\.100 KG<\/div><div>Menos de 3 EA<\/div><div>Bolsas completas: 2 EA/);
assert.match(below, /Semilla restante<\/span><strong>0\.100 KG/);
const exact = run({ ...boundaryFields, availableKg: '.4' }).$('packAllOutput').innerHTML;
assert.match(exact, /0\.400 KG − 0\.100 KG Samples = 0\.300 KG/);
assert.match(exact, /0\.300 KG ÷ 0\.100 KG\/EA = 3\.00 EA<\/div><div>Round down = 3 EA/);
console.log('PASS: 2 Line 1 Pack All explanation checks');

const overpackMessages = [
  ['commercial', '1.00', 'en', 'Default: 1%'],
  ['parent', '0.5', 'en', 'Default: 0.5%'],
  ['peas', '0.50', 'es', 'Predeterminado: 0.5%'],
  ['commercial', '0', 'en', 'Custom Overpack'],
  ['parent', '1.25', 'es', 'Sobreempaque personalizado'],
  ['peas', '100', 'en', 'Custom Overpack'],
  ['commercial', '', 'en', ''],
  ['commercial', '101', 'es', ''],
  ['parent', '-1', 'es', ''],
];
for (const [seedType, l1OverCustom, language, message] of overpackMessages) {
  assert.equal(run({ seedType, l1OverCustom }, [], language).$('l1DefaultOver').textContent, message);
}
assert.equal(run({ l1OverMode: 'auto', l1OverCustom: '9' }).$('l1DefaultOver').textContent, '');
console.log('PASS: 10 Line 1 overpack status checks');
