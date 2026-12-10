'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const s=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8');
const extract=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)+1));
const code=extract('function unitKg(','function sampleRows(')+extract('function calculate(){','function renderCalculationGuide()')+extract('function qsFormatRemainingKg(','// Pack All works')+extract('function packFormula(',"$('quickHome').onclick");
function run(fields={},rows=[],lang='en'){
 const els=new Map();const $=id=>{if(!els.has(id))els.set(id,{value:'',hidden:false,textContent:'',innerHTML:'',classList:{toggle(){},remove(){}},replaceChildren(){}});return els.get(id)};
 const defaults={packSize:100,ea:100,pc:2500,packUnit:'KS',seedType:'commercial',crop:'corn',condition:'treated',l1OverMode:'custom',l1OverCustom:1,l1Regular:5,regular:'auto',tare:0,tareUnit:'KG',availableKg:''};for(const [k,v] of Object.entries({...defaults,...fields}))$(k).value=String(v);$('extraPanel').hidden=true;
 const ctx={$,line:'1',mode:'treat',prefs:{language:lang},F:2.2046,lastResult:null,syncLine1(){},saveLineDraft(){},renderLineSampleSummary(){},updateExtra(){},sampleRows:()=>rows,rates:()=>({over:1,chem:0}),isPackOnly:()=>false,overrides:{},settingKey:()=>'',validPositive:n=>Number.isFinite(n)&&n>0,fmt:(n,d)=>Number(n).toFixed(d),esc:String,renderLine1Extras(){},renderCalculationGuide(){}};
 vm.createContext(ctx);vm.runInContext(code+'\ncalculate();',ctx);return {r:ctx.lastResult,els,$};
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
