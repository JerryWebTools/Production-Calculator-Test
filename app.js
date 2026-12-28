(()=>{'use strict';
const $=id=>document.getElementById(id), F=2.2046, SETTINGS_KEY='production-calculator-v22-settings', SAVED_KEY='production-calculator-v22-saved';
const hasOperationDrafts=value=>value==='3'||value==='4'||isPackingLine(value);
const hasCustomOverpack=value=>value==='4'||isPackingLine(value);
const isPackingLine=value=>value==='leg'||value==='standalone';
const CROPS={1:['normalCorn','shrunkenCorn','peas','beans','spinach','other'],3:['normalCorn','shrunkenCorn','peas','spinach','other'],4:['peas','beans'],leg:['normalCorn','shrunkenCorn','peas','beans','spinach','other'],standalone:['normalCorn','shrunkenCorn','peas','beans','spinach','other']};
const NAMES={normalCorn:'Normal Corn',shrunkenCorn:'Shrunken Corn',peas:'Peas',beans:'Beans',spinach:'Spinach',other:'Other'};
const read=(key,fallback)=>{try{const x=JSON.parse(localStorage.getItem(key));return x&&typeof x==='object'?x:fallback}catch{return fallback}};
let overrides=read(SETTINGS_KEY,{}),saved=Array.isArray(read(SAVED_KEY,[]))?read(SAVED_KEY,[]):[],line=null,mode=null,extraManual=false,settingReturn='calc',lastResult=null;
const fmt=(x,d)=>Number(x).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const validPositive=x=>Number.isFinite(x)&&x>0;
const icon=name=>window.ProdIcons.render(name);
const persist=(key,obj)=>{try{localStorage.setItem(key,JSON.stringify(obj));return true}catch{alert(key===SAVED_KEY&&(line==='1'||line==='bulk'||hasOperationDrafts(line))&&prefs.language==='es'?'No se pudo guardar. Revisa el almacenamiento.':'Unable to save on this device. Check browser storage settings.');return false}};
function show(view){
 if(view==='modeScreen')layoutLine3(false);
 if(view==='calc'||view==='bulkCalc')bulkMountProduction(view==='bulkCalc');
 if(typeof quickFloatOrigin!=='undefined'&&quickFloatOrigin)closeQuickFloat();
 ['home','modeScreen','coming','bulkCalc','calc','settings','saved','quick','quickSeed','boxSplit','preferences','brain'].forEach(id=>$(id).hidden=id!==view);
 const header=document.querySelector('header');
 const isHome=view==='home';
 header.dataset.view=view;
 globalThis.ProdDetails?.setVisible(view==='bulkCalc'||view==='calc'&&(line==='1'||hasOperationDrafts(line)));
 if(view==='calc'){
  syncProductionLayout();
  if(hasOperationDrafts(line))renderSaved();
 }
 globalThis.QuickNotes?.setContext(view,line,()=>{
  if(view==='quickSeed')return qsOperation;
  if(view==='bulkCalc'||isPackOnly())return 'pack';
  if(view==='calc'||view==='settings'||view==='preferences')return mode==='pack'?'both':mode==='treat'?'treat':null;
  return null;
 });
 header.classList.toggle('insideView',!isHome);
 $('globalNav').hidden=view==='brain';
 $('back').disabled=isHome;
 $('modeLabel').hidden=true;
 document.body.classList.toggle('quick-active',view==='quick');
 if($('installBanner'))$('installBanner').hidden=view!=='home'||window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true||(()=>{try{return localStorage.getItem('production-calculator-install-banner-dismissed')==='yes'}catch{return false}})();document.body.classList.toggle('brain-active',view==='brain');
}

function title(name,sub){const tr=v=>prefs.language==='es'?(v==='Line 1'?'Línea 1':translations[v]||v):v;const label=((document.querySelector('#calc:not([hidden])')||!$('bulkCalc').hidden)&&sub&&['Treat & Pack','Treat Only','Pack Only'].includes(sub))?name+' · '+sub:name;$('title').textContent=tr(label);$('subtitle').textContent=tr(sub);}
function home(){line=null;mode=null;show('home');title('Production Calculator','Choose a production line.');}
function openLine(v){line=v;if(v==='bulk'){openBulk();return;}openCalc(v==='3'||v==='4'?activeOrderMode():v==='1'?'treat':'standalone');}
function cropOptions(select,items){select.innerHTML=items.map(c=>`<option value="${c}">${NAMES[c]}</option>`).join('');}
function defaults(l,c,s){return {over:(c==='spinach'&&(l==='3'||l==='standalone'||l==='leg')?0.5:s==='commercial'?1:0.5),chem:(l==='3'||l==='standalone'||l==='leg')?(c==='normalCorn'?1:c==='shrunkenCorn'?1.2:0):0};}
function settingKey(l,c,s){return `${l}|${c}|${s}`;}
function formulaOverrideKey(l,c,s){
 return l==='3'?`${settingKey(l,c,s)}|${mode}`:settingKey(l,c,s);
}
function configuredRates(l,c,s){
 const shared=overrides[settingKey(l,c,s)];
 const specific=l==='3'?overrides[formulaOverrideKey(l,c,s)]:undefined;
 return {...defaults(l,c,s),...(specific===null?{}:specific||shared||{})};
}
function rates(l,c,s){
 const historical=hasOperationDrafts(l)&&operationHistory?.crop===c&&operationHistory.seed===s;
 const current=configuredRates(l,c,s);
 return historical?{...current,...operationHistory.rates}:current;
}
const isPackOnly=()=>isPackingLine(line);
const lineName=v=>v==='standalone'?'Standalone':v==='leg'?'Leg':v==='bulk'?'Bulk Line':'Line '+v;

const orderPackExamples=['Examples: 100KS, 80KS, 50KS, 25KS, 20KS, 10KS, 500KS - 1MS, 5MS - 25KG, 20KG, 10KG, 1KG - 50LB','Ejemplos: 100KS, 80KS, 50KS, 25KS, 20KS, 10KS, 500KS - 1MS, 5MS - 25KG, 20KG, 10KG, 1KG - 50LB'];
const l1Moves=[],l1Changes=[];
function l1Move(el,parent){const marker=document.createComment('line1 original');el.before(marker);l1Moves.push([el,marker]);parent.append(el);}
function layoutLine1(active){
 if(!hasOperationDrafts(line)||$('calc').dataset.layoutOwner!==line)layoutLine3(false);
 if(!hasOperationDrafts(line)&&productionDisclosureMoves.length)restoreSharedLineCopy();
 const root=$('calc');if(root.classList.contains('line1Layout')===active)return;
 if(!active){for(const [el,marker] of l1Moves.reverse())marker.replaceWith(el);l1Moves.length=0;for(const undo of l1Changes.reverse())undo();l1Changes.length=0;root.querySelectorAll('.l1Added').forEach(e=>e.remove());root.classList.remove('line1Layout');$('calcId').placeholder='Calculation ID (optional)';$('calcId').removeAttribute('aria-label');$('l1OverCustom').setAttribute('aria-label','Custom overpack percentage');$('addSample').disabled=false;$('l1Controls').hidden=true;$('availableKg').placeholder='e.g. 2850';$('pc').placeholder='4500';$('ea').placeholder='300';return;}
 root.classList.add('line1Layout');const input=root.firstElementChild,grid=input.querySelector('.grid'),result=root.querySelector('.result');
 const add=(parent,tag,cls,html='')=>{const e=document.createElement(tag);e.className='l1Added '+cls;e.innerHTML=html;parent.append(e);return e;};
 const cls=(el,c)=>{const old=el.className;l1Changes.push(()=>el.className=old);el.className=c;};
 const html=(el,v)=>{const old=el.innerHTML;l1Changes.push(()=>el.innerHTML=old);el.innerHTML=v;};
 const tr=(en,es)=>`<span data-l1-en="${en}" data-l1-es="${es}">${en}</span>`;
 cls(input,'qsPanel qsOrderPanel');cls(result,'qsPanel qsResultPanel result');
 const head=add(input,'div','qsOrderHeading',`<h2>Enter Order Details</h2><button type="button" class="qsReset" id="l1Reset">${icon('rotate-ccw')} ${tr('Reset','Restablecer')}</button>`);input.prepend(head);$('l1Reset').onclick=confirmLineReset;
 const seed=add(input,'div','qsOperation',`<div class="qsUnitTitle" id="l1SeedTypeLabel">${tr('Seed Type','Tipo de semilla')}</div><div class="qsOperationButtons" role="group" aria-labelledby="l1SeedTypeLabel">${[['commercial','Commercial','Comercial'],['parent','Basic / Parent','Básica / Parental'],['peas','Peas / Beans','Chícharos / Frijoles']].map(([v,en,es])=>`<button type="button" data-seed="${v}">${tr(en,es)}</button>`).join('')}</div>`);head.after(seed);seed.querySelectorAll('button').forEach(b=>b.onclick=()=>{$('seedType').value=b.dataset.seed;$('l1OverMode').value='custom';$('l1OverCustom').value=b.dataset.seed==='commercial'?'1':'0.5';$('l1Regular').value=b.dataset.seed==='parent'?'1.5':'5';calculate();});
 const pack=add(input,'div','qsPackRow');seed.after(pack);const pl=add(pack,'label','qsField qsPackSize',tr('Pack Size','Tamaño de empaque'));l1Move($('packSize'),pl);const units=add(pack,'div','qsUnitField',`<div class="qsUnitTitle" id="l1UnitLabel">${tr('Select Unit','Seleccionar unidad')}</div><div class="qsUnitButtons" role="group" aria-labelledby="l1UnitLabel">${['KS','MS','KG','LB'].map(u=>`<button type="button" class="qsUnitButton" data-l1-unit="${u}">${u}</button>`).join('')}</div>`);units.querySelectorAll('button').forEach(b=>b.onclick=()=>{$('packUnit').value=b.dataset.l1Unit;calculate();});const examples=add(input,'p','qsExamples qsPackExamples',tr(...orderPackExamples));pack.after(examples);
 const fields=add(input,'div','qsFields');examples.after(fields);for(const [id,en,es,ex,exes] of [['pc','Seed Count (PC)','Conteo de semillas (PC)','Example: 2500 seeds/lb','Ejemplo: 2500 semillas/lb'],['ea','Quantity (EA)','Cantidad (EA)','Example: 100 bags','Ejemplo: 100 bolsas']]){const l=add(fields,'label','qsField',tr(en,es));l1Move($(id),l);add(l,'span','qsExamples',tr(ex,exes));if(id==='pc')l.id='l1PcField';}
 const compact=add(input,'div','l1Compact');const over=add(compact,'label','qsField',tr('Overpack (%)','Sobreempaque (%)'));l1Move($('l1OverCustom'),over);add(over,'span','qsExamples','<span id="l1DefaultOver" aria-live="polite"></span>');const reg=add(compact,'label','qsField',tr('Regular Sample (KG)','Muestra regular (KG)')+'<input id="l1Regular" type="number" min="0" step="any" inputmode="decimal"><span class="qsExamples" id="l1DefaultReg"></span>');$('l1Regular').oninput=calculate;const custom=add(compact,'div','qsField',tr('Custom Samples','Muestras adicionales'));l1Move($('samplesToggle'),custom);cls($('samplesToggle'),'qsReset l1SampleToggle');add(custom,'span','qsExamples','<span id="l1SampleIndicator"></span>');
 const sampleCard=$('samplesBody').closest('.card');cls(sampleCard,'l1SampleCard');l1Move(sampleCard,input);$('samplesBody').hidden=true;
 const body=$('samplesBody'),sampleHead=add(body,'div','l1SampleHead',`<strong>${tr('Custom Samples','Muestras adicionales')}</strong>`);body.prepend(sampleHead);l1Move($('addSample'),sampleHead);cls($('addSample'),'qsReset');html($('addSample'),icon('plus')+tr('Add Sample','Agregar muestra'));
 const summary=add(body,'div','l1SampleTotals');summary.id='l1SampleTotals';const done=add(body,'button','qsReset l1Done',tr('Done','Listo'));done.type='button';done.onclick=finishCustomSamples;
 const rh=add(result,'div','qsResultHeading','<h2>Results</h2>');result.prepend(rh);l1Move($('quickSummary'),rh);cls($('quickSummary'),'qsReset');html($('quickSummary'),icon('calculator')+' Quick Calculator');const total=add(result,'div','qsTotalCard');rh.after(total);for(const el of [$('resultHeading'),$('totalKg'),$('totalLb'),$('resultContext')])l1Move(el,total);cls($('resultHeading'),'l1TotalHeading');const heading=add(total,'strong','', '<span id="l1TotalTitle"></span>');total.prepend(heading);cls($('totalKg'),'qsTotalNumber');cls($('totalLb'),'qsLb');cls($('resultContext'),'qsMeaning');add(total,'div','l1FormulaBox',`<strong>${tr('Calculation Formula','Fórmula de cálculo')}</strong><div id="l1Formula"></div>`);
 const mini=add(result,'div','qsSmallCards');for(const [id,en,es,meaning,meaningEs] of [['l1Net','Net Seed / EA','Semilla neta / EA','Actual seed weight per bag, before overpack and chemical weight.','Peso neto por bolsa, sin sobreempaque ni químico.'],['l1WithOver','Seed + Overpack / EA','Semilla + sobreempaque / EA','Seed weight per bag, including overpack. Excludes chemical and bag tare.','Peso de semilla por bolsa con sobreempaque. No incluye químico ni tara.']])add(mini,'div','qsSmallCard',`${tr(en,es)}<div id="${id}" class="qsSmallNumber">—</div><div id="${id}Lb" class="qsLb">—</div><p class="qsMeaning">${tr(meaning,meaningEs)}</p>`);
 for(const [d,ref] of [[result.querySelector('details'),'qsBreakdownDetails'],[$('standaloneGuide'),'qsGuideDetails']]){l1Move(d,root);cls(d,'qsDisclosure qsInfoCard');html(d.querySelector('summary'),$(ref).querySelector('summary').innerHTML);const h=d.querySelector('.qsInfoHeading');if(h){const guide=ref==='qsGuideDetails';h.innerHTML=`<strong>${tr(guide?'How Was This Calculated?':'Calculation Breakdown',guide?'¿Cómo se calculó?':'Desglose del cálculo')}</strong><small>${tr(guide?'Step-by-step formulas and explanations':'Detailed seed and weight calculations',guide?'Fórmulas y explicaciones paso a paso':'Cálculos detallados de semilla y peso')}</small>`;}}
 const pa=$('packAll');cls(pa,'qsPanel qsPackAllPanel');html(pa.querySelector('h2'),tr('Pack All Calculator','Calculadora de empaque total'));html(pa.querySelector('p'),tr('Enter available seed to estimate how many full bags you can pack.','Ingresa la semilla disponible para calcular cuántas bolsas completas puedes empacar.'));cls(pa.querySelector('p'),'qsExamples');const al=$('availableKg').closest('label');cls(al,'qsField qsAvailableField');for(const node of [...al.childNodes].filter(n=>n.nodeType===3)){const marker=document.createComment('original label');node.replaceWith(marker);l1Changes.push(()=>marker.replaceWith(node));}const lab=add(al,'span','',tr('Available Seed (KG) — Before Chemical','Semilla disponible (KG) — Antes del químico'));al.prepend(lab);
 cls($('packAllOutput'),'qsPackAllStatus');
 const save=$('save').closest('.card'),saveRow=$('save').closest('.saveRow');
 for(const d of [root.querySelector('details:has(#breakdown)'),$('standaloneGuide')])save.before(d);
 cls(save,'qsPanel qsSavedPanel');
 cls(saveRow,'qsSaveRow');
 const savedHead=add(save,'div','qsSavedHead',`<h2>${tr('Saved Orders','Órdenes guardadas')}</h2>`);
 save.prepend(savedHead);
 cls($('savedCount'),'qsSavedCount');
 l1Move($('savedCount'),savedHead);
 const savedLabel=add(save,'label','l1SaveLabel',tr('Order name or number (optional)','Nombre o número de orden (opcional)'));
 savedLabel.htmlFor='calcId';
 saveRow.before(savedLabel);
 add(save,'p','qsExamples',tr('Saved on this device only.','Guardadas únicamente en este dispositivo.'));
 l1Move($('savedList'),save);
 $('pc').placeholder='2500';$('ea').placeholder='100';syncLine1();translateUI();
}
const draftKey='production-calculator-line1-draft';
const draftIds=['seedType','packSize','packUnit','pc','ea','l1OverMode','l1OverCustom','l1Regular','availableKg','calcId'];
let restoringDraft=false, operationHistory=null, tareConversion=null, operationStates={};
const sharedOrderLine=()=>line==='3'||line==='4';
const sharedOrderKey=()=>`production-calculator-line${line}-active-order-v2`;
const legacyOperationKey=selectedMode=>`production-calculator-line${line}-draft-v1-${selectedMode}`;
const operationDraftKey=()=>sharedOrderLine()?sharedOrderKey():`production-calculator-${line}-draft-v1-pack`;
function activeOrderMode(){
 const active=read(sharedOrderKey(),null);
 if(active)return active.mode==='pack'?'pack':'treat';
 const treat=read(legacyOperationKey('treat'),null),pack=read(legacyOperationKey('pack'),null);
 const populated=draft=>Boolean(draft&&(['packSize','pc','ea','availableKg','calcId'].some(key=>String(draft.fields?.[key]??'').trim()!=='')||(draft.samples||[]).some(sample=>String(sample.weight??'').trim()!=='')));
 if(populated(pack)&&!populated(treat))return 'pack';
 if(populated(treat))return 'treat';
 return !treat&&pack?'pack':'treat';
}
const operationDraftIds=['crop','seedType','condition','packSize','packUnit','pc','ea','extra','regular','tare','tareUnit','availableKg','calcId'];
// Keep the existing regular-sample storage key and its legacy auto/none values.
function productionRegularSelection(){
 const field=$('productionRegular');
 return field?field.value||'auto':$('regular').value;
}
function restoreProductionRegular(selection){
 const field=$('productionRegular');
 if(field)field.value=selection==='none'?'0':selection==='auto'?'':selection??'';
}
function saveOperationDraft(){
 if(!hasOperationDrafts(line)||restoringDraft||$('calc').hidden)return;
 try{
  localStorage.setItem(operationDraftKey(),JSON.stringify({
   fields:{...Object.fromEntries(operationDraftIds.map(id=>[id,$(id).value])),regular:productionRegularSelection()},
   overpack:hasCustomOverpack(line)?$('productionOverpack').value:undefined,
   chemical:$('productionChemical')?.value||undefined,
   tareConversion:matchingTareConversion()||undefined,
   samples:sampleRows(),extraManual,history:operationHistory,production:globalThis.ProdDetails?.snapshot(),
   ...(sharedOrderLine()?{mode,operationStates}:{})
  }));
 }catch{}
}
function restoreOperationDraft(){
 const draft=read(operationDraftKey(),null)??(sharedOrderLine()?read(legacyOperationKey(mode),null):null);
 if(!draft)return;
 for(const id of operationDraftIds)if(typeof draft.fields?.[id]==='string')$(id).value=draft.fields[id];
 restoreProductionRegular(draft.fields?.regular);
 $('tareUnit').dataset.previous=$('tareUnit').value;
 tareConversion=draft.tareConversion||null;
 if($('productionChemical'))$('productionChemical').value=draft.chemical??'';
 (draft.samples||[]).forEach(sample=>addSample(sample,false));
 extraManual=draft.extraManual===true;
 operationHistory=draft.history||null;
 operationStates=draft.operationStates||{};
 if(hasCustomOverpack(line))$('productionOverpack').value=draft.overpack??'';
 globalThis.ProdDetails?.restore(draft.production);
}
const productionText=(en,es)=>prefs.language==='es'?es:en;
function saveLineDraft(){if(line!=='1'||restoringDraft||!$('l1Regular'))return;try{localStorage.setItem(draftKey,JSON.stringify({fields:Object.fromEntries(draftIds.map(id=>[id,$(id).value])),samples:sampleRows(),production:globalThis.ProdDetails?.snapshot()}));}catch{}}
globalThis.ProdDetails?.wire(()=>{if(line==='bulk')bulkSaveDraft();else{saveLineDraft();saveOperationDraft();}});
function restoreLineDraft(){const d=read(draftKey,null);if(!d)return;globalThis.ProdDetails?.restore(d.production);for(const id of draftIds)if(d.fields?.[id]!=null)$(id).value=d.fields[id];$('sampleRows').replaceChildren();(d.samples||[]).forEach(addSample);}
function confirmLineReset(){openResetConfirmation('line1');}
function renderLine1OverpackStatus(seed,spanish){
 const status=$('l1DefaultOver');
 const entry=$('l1OverCustom').value;
 const preset=seed==='commercial'?1:0.5;
 const rate=Number(entry);
 const valid=$('l1OverMode').value==='custom'&&entry!==''&&Number.isFinite(rate)&&rate>=0&&rate<=100;
 const custom=valid&&rate!==preset;
 let message='';
 if(custom)message=spanish?'Sobreempaque personalizado':'Custom Overpack';
 else if(valid)message=(spanish?'Predeterminado: ':'Default: ')+preset+'%';
 if(status.textContent!==message)status.textContent=message;
 status.classList.toggle('l1CustomOverpack',custom);
}
function syncLine1(){if(!$('l1Controls'))return;const custom=true;document.querySelectorAll('[data-seed]').forEach(b=>{b.classList.toggle('qsOperationActive',b.dataset.seed===$('seedType').value);b.setAttribute('aria-pressed',String(b.dataset.seed===$('seedType').value));});$('l1OverCustom').hidden=!custom;$('l1OverCustom').disabled=!custom;if($('l1DefaultOver')){const es=prefs.language==='es',seed=$('seedType').value;renderLine1OverpackStatus(seed,es);$('l1DefaultReg').textContent=(es?'Predeterminado: ':'Default: ')+(seed==='parent'?'1.5':'5')+' KG';}document.querySelectorAll('[data-l1-unit]').forEach(b=>{const on=b.dataset.l1Unit===$('packUnit').value;b.classList.toggle('qsUnitActive',on);b.setAttribute('aria-pressed',String(on));});}
function formulaText(size,unit,pc,base,ea,over,samples,factor){const es=prefs.language==='es';return (['KS','MS'].includes(unit)?fmt(size*(unit==='KS'?1000:1000000),0)+(es?' semillas':' seeds')+' ÷ '+pc+' PC ÷ '+factor:unit==='LB'?size+' LB ÷ '+factor:size+' KG')+' = '+fmt(base,3)+' KG/EA\n'+fmt(base,3)+' KG × '+ea+' EA + '+over+'% '+(es?'Sobreempaque':'Overpack')+' + '+fmt(samples,2)+' KG '+(es?'Muestras':'Samples');}
function renderLine1Extras(){if(line!=='1'||!$('l1Net'))return;const r=lastResult;const t=(a,b)=>prefs.language==='es'?b:a;const weight=(id,x)=>{$(id).textContent=r?fmt(x,3)+' KG':'—';$(id+'Lb').textContent=r?fmt(x*F,2)+' LB':'—';};weight('l1Net',r?.base);weight('l1WithOver',r?.base*(1+r?.over/100));$('l1Formula').textContent=r?formulaText(r.packSize,r.packUnit,r.pc,r.base,r.orderEa,r.over,r.samples,F):'';$('l1TotalTitle').textContent=t('TOTAL SEED TO TREAT','SEMILLA TOTAL PARA TRATAR');$('resultContext').textContent=r?t('Seed required before chemical, including overpack and samples. Chemical and bag tare are excluded.','Semilla requerida antes del químico, incluyendo sobreempaque y muestras. No incluye químico ni tara.'):t('Enter order details to calculate.','Ingresa los datos de la orden para calcular.');if(r?.invalidSample){$('error').hidden=false;$('error').textContent=t('Incomplete sample — excluded from preliminary result.','Muestra incompleta — excluida del resultado preliminar.');}}

function openCalc(m,{savedRecord=false,retainOrder=false}={}){
 if(retainOrder)operationStates[mode]={history:operationHistory,production:globalThis.ProdDetails?.snapshot()};
 mode=isPackOnly()?'standalone':m;globalThis.ProdDetails?.setOperation(isPackOnly()?'packing':hasOperationDrafts(line)?mode:null);layoutLine1(line==='1');show('calc');title(lineName(line),isPackOnly()?'Pack Only':m==='pack'?'Treat & Pack':'Treat Only');$('modeLabel').textContent=isPackOnly()?'Pack Only':m==='pack'?'Treat & Pack':'Treat Only';$('cropField').hidden=line==='1'||((hasOperationDrafts(line))&&mode==='treat');$('conditionField').hidden=!isPackOnly();$('tareField').hidden=!(isPackOnly()||m==='pack');$('extraPanel').hidden=!(mode==='pack'&&hasOperationDrafts(line));$('bagResults').hidden=!(isPackOnly()||mode==='pack');$('standaloneGuide').hidden=!['standalone','leg','1','3','4'].includes(line);$('standaloneGuide').open=false;$('guideContent').replaceChildren();$('resultHeading').textContent=isPackOnly()?'Total Seed Required':'Seed to Treat';$('bagHeading').textContent='Net Seed Weight / EA';$('secondHeading').textContent='Gross Bag Weight / EA';
 if(retainOrder){
  operationHistory=operationStates[mode]?.history||null;
  globalThis.ProdDetails?.restore(operationStates[mode]?.production);
  calculate();
  translateUI();
  return;
 }
 cropOptions($('crop'),CROPS[line]);if(line==='1'){restoringDraft=true;reset();restoreLineDraft();restoringDraft=false;calculate();translateUI();}else if(hasOperationDrafts(line)){
 restoringDraft=true;
 reset();
 if(!savedRecord)restoreOperationDraft();
 restoringDraft=false;
 if(!savedRecord)calculate();
 translateUI();
 }else reset();renderSaved();}
function finishCustomSamples(){
 for(const row of [...$('sampleRows').children]){
  if(row.querySelector('.sampleWeight').value===''&&['','1'].includes(row.querySelector('.sampleQty').value))row.remove();
 }
 $('samplesBody').hidden=true;
 calculate();
 translateUI();
}
function updateSampleToggle(){
 setSampleToggle($('samplesToggle'),$('samplesBody'),sampleRows());
}
function setSampleToggle(button,editor,rows){
 const closed=editor.hidden;
 const hasSamples=rows.some(row=>row.weight!==''||!['','1'].includes(row.qty));
 button.textContent=!closed?productionText('Hide samples','Ocultar muestras'):
  hasSamples?productionText('Edit samples','Editar muestras'):productionText('+ Add sample','+ Agregar muestra');
 button.setAttribute('aria-expanded',String(!closed));
}
function reset(){tareConversion=null;operationStates={};if(hasOperationDrafts(line)){operationHistory=null;if($('productionChemical'))$('productionChemical').value='';restoreProductionRegular('auto');globalThis.ProdDetails?.restore();if(hasCustomOverpack(line))$('productionOverpack').value='';}if(line==='1'){globalThis.ProdDetails?.restore();$('l1OverMode').value='custom';$('l1OverCustom').value='1';$('l1Regular').value='5';} $('availableKg').value=''; $('availableKg').value=''; $('crop').value=CROPS[line][0];$('seedType').value='commercial';$('condition').value='treated';$('packSize').value='';$('packUnit').value='KS';$('ea').value='';$('pc').value='';$('tare').value='0';$('tareUnit').value=hasOperationDrafts(line)?'LB':'KG';$('tareUnit').dataset.previous=$('tareUnit').value;$('regular').value='auto';$('calcId').value='';$('sampleRows').innerHTML='';$('samplesBody').hidden=true;extraManual=false;$('extra').value='0';calculate();}
function back(){home();}
function unitKg(w,u,pc){if(u==='KG')return w;if(u==='G')return w/1000;if(u==='LB')return w/F;if(u==='KS')return w*1000/pc/F;if(u==='MS')return w*1000000/pc/F;return NaN;}

// Production orders may use exponent notation. Keep the entered decimal digits
// for rounding decisions, while continuing to validate fields as numbers.
function lineDecimal(value){
 const text=String(value??'').trim(),numeric=Number(text);
 if(numeric===0)return [0n,1n];
 const parts=text.match(/^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i);
 if(!parts)return lineDecimal(String(numeric));
 const [,sign,whole,fraction='',exponent='0']=parts;
 const digits=(whole+fraction).replace(/0+$/,'');
 const scale=fraction.length-Number(exponent)-(whole.length+fraction.length-digits.length);
 const amount=BigInt((sign==='-'?'-':'')+digits);
 return scale>0?[amount,10n**BigInt(scale)]:[amount*10n**BigInt(-scale),1n];
}
function lineAdd([a,b],[c,d]){
 let common=b,rest=d;
 while(rest!==0n)[common,rest]=[rest,common%rest];
 return [a*(d/common)+c*(b/common),b*(d/common)];
}
function lineWeight(value,unit,pc){
 const [n,d]=lineDecimal(value);
 if(unit==='KG')return [n,d];
 if(unit==='G')return [n,d*1000n];
 const [factorNum,factorDen]=lineDecimal(F);
 if(unit==='LB')return [n*factorDen,d*factorNum];
 const [pcNum,pcDen]=lineDecimal(pc);
 return [n*(unit==='KS'?1000n:1000000n)*pcDen*factorDen,d*pcNum*factorNum];
}
function lineWithRate([n,d],rate){
 const [rateNum,rateDen]=lineDecimal(rate),hundred=100n*rateDen;
 return [n*(hundred+rateNum),d*hundred];
}
function lineQuantity(value){
 const [n,d]=lineDecimal(value);
 return n%d===0n?n/d:BigInt(Number(value));
}
// Exact operands are transient. lastResult is cloned into JSON-backed saved orders.
let linePackFractions=null;
function readSampleRows(container){
 return [...container.children].map(element=>({
  qty:element.querySelector('.sampleQty').value,
  weight:element.querySelector('.sampleWeight').value,
  unit:element.querySelector('.sampleUnit').value
 }));
}
function sampleRows(){return readSampleRows($('sampleRows'));}
function makeSampleRow(row,compact,units){
 const div=document.createElement('div');div.className='sample-row';div.innerHTML=`<label>Quantity<input class="sampleQty" type="number" min="1" step="1" value="${esc(row.qty)}"></label><label>Weight each<input class="sampleWeight" type="number" min="0" step="any" value="${esc(row.weight)}"></label><label>Unit<select class="sampleUnit">${units.map(u=>`<option ${row.unit===u?'selected':''}>${u}</option>`).join('')}</select></label><button class="secondary removeSample" type="button" aria-label="Remove sample">${icon('trash-2')}</button>`;if(compact){const labels=div.querySelectorAll('label');const [qty,size,unit]=labels;qty.firstChild.nodeValue='EA';unit.firstChild.replaceWith(Object.assign(document.createElement('span'),{textContent:'Unit'}));unit.firstChild.dataset.l1En='Unit';unit.firstChild.dataset.l1Es='Unidad';size.firstChild.nodeValue='Sample Size';size.firstChild.replaceWith(Object.assign(document.createElement('span'),{textContent:'Sample Size'}));size.firstChild.dataset.l1En='Sample Size';size.firstChild.dataset.l1Es='Tamaño';div.prepend(size,unit,qty);const total=document.createElement('div');total.className='l1RowTotal';total.innerHTML='<span data-l1-en="Weight" data-l1-es="Peso">Weight</span><strong>—</strong>';div.insertBefore(total,div.querySelector('button'));}
 return div;
}
function addSample(row={qty:'1',weight:'',unit:'KG'},update=true){
 if($('sampleRows').children.length>=20)return;
 const compact=line==='1'||hasOperationDrafts(line);
 const div=makeSampleRow(row,compact,line==='1'?['KS','MS','KG','LB']:['KG','G','LB','KS','MS']);
 $('sampleRows').append(div);
 div.querySelector('.removeSample').onclick=()=>{div.remove();calculate();};
 div.querySelectorAll('input,select').forEach(el=>el.addEventListener('input',calculate));
 if(update){calculate();if(compact)translateUI();}
}
function renderLineSampleSummary(reg,custom,pc){const es=prefs.language==='es',t=(a,b)=>es?b:a;let groups=0;for(const el of $('sampleRows').children){const out=el.querySelector('.l1RowTotal strong');if(!out)continue;const q=Number(el.querySelector('.sampleQty').value),w=Number(el.querySelector('.sampleWeight').value),u=el.querySelector('.sampleUnit').value;const kg=unitKg(w,u,pc)*q;const ok=Number.isInteger(q)&&q>0&&w>0&&Number.isFinite(kg);out.textContent=ok?fmt(kg,3)+' KG':'—';out.title=out.textContent;if(ok)groups++;}if($('l1SampleIndicator'))$('l1SampleIndicator').textContent=groups?groups+' '+(groups===1?t('group','grupo'):t('groups','grupos'))+' · '+fmt(custom,3)+' KG':t('Optional','Opcional');if($('l1SampleTotals'))$('l1SampleTotals').innerHTML=[[t('Regular Sample','Muestra regular'),reg],[t('Custom Samples','Muestras adicionales'),custom],[t('Total Samples','Total de muestras'),reg+custom]].map(([a,b])=>`<div class="detailrow"><span>${a}</span><strong>${fmt(b,3)} KG</strong></div>`).join('');$('addSample').disabled=$('sampleRows').children.length>=20;}
function updateExtra(){if($('extraPanel').hidden)return;const ea=Number($('ea').value),suggested=validPositive(ea)?1+Math.ceil(ea/100):0;$('extraSuggested').textContent=`${hasOperationDrafts(line)?productionText('Suggested','Sugerencia'):'Suggested'}: +${suggested} EA`;$('eaSummary').textContent=`${hasOperationDrafts(line)?productionLabel('Calculated EA'):'Calculated EA'}: ${validPositive(ea)?Math.floor(ea)+Math.max(0,Number($('extra').value)||0):'—'}`;}
function calculate(){updateSampleToggle();if(hasOperationDrafts(line))saveOperationDraft();if(line==='1'){syncLine1();saveLineDraft();}lastResult=null;linePackFractions=null;$('error').hidden=true;const size=Number($('packSize').value),order=Number($('ea').value),pc=Number($('pc').value),unit=$('packUnit').value,seed=$('seedType').value,crop=mode==='treat'&&hasOperationDrafts(line)?(operationHistory?.crop||CROPS[line][0]):$('crop').value,condition=$('condition').value;const countPack=['KS','MS'].includes(unit),sampleUsesPC=sampleRows().some(r=>['KS','MS'].includes(r.unit)&&r.weight!==''&&r.qty!=='');$('pcField').hidden=!(countPack||sampleUsesPC);if($('l1PcField'))$('l1PcField').hidden=!(countPack||sampleUsesPC);updateExtra();const r=rates(line,crop,seed);
const customEntry=hasCustomOverpack(line)?$('productionOverpack').value:'';
const invalidOver=hasCustomOverpack(line)&&($('productionOverpack').validity?.badInput||customEntry!==''&&!(Number(customEntry)>=0&&Number(customEntry)<=100));
const usesChemical=isPackOnly()?condition==='treated':mode==='pack';
const chemicalField=hasOperationDrafts(line)?$('productionChemical'):null;
const chemicalEntry=usesChemical?chemicalField?.value||'':'';
const invalidChemical=usesChemical&&chemicalField&&(chemicalField.validity?.badInput||
 chemicalEntry!==''&&(!Number.isFinite(Number(chemicalEntry))||Number(chemicalEntry)<0||Number(chemicalEntry)>100));
const chemicalRate=usesChemical?chemicalEntry||r.chem:0;
const chem=Number(chemicalRate),over=line==='1'&&$('l1OverMode').value!=='auto'?($('l1OverMode').value==='zero'?0:Number($('l1OverCustom').value)):customEntry!==''?Number(customEntry):r.over;$('rates').textContent=`Overpack: ${over}%${line==='1'?'':` · Chemical Weight: ${chem}%`}${overrides[settingKey(line,crop,seed)]?' · Modified Settings':''}`;$('rates').classList.toggle('settingmodified',!!overrides[settingKey(line,crop,seed)]);if(hasOperationDrafts(line))renderProductionRates(crop,seed,over,chem,invalidOver,r.chem,invalidChemical);const selection=hasOperationDrafts(line)?productionRegularSelection():$('regular').value;
const reg=line==='1'?Number($('l1Regular').value):selection==='auto'?(seed==='commercial'?5:1.5):selection==='none'?0:Number(selection);
const regularField=hasOperationDrafts(line)?$('productionRegular'):null;
const invalidRegular=regularField&&(regularField.validity?.badInput||!Number.isFinite(reg)||reg<0);
if(regularField)regularField.setAttribute('aria-invalid',String(Boolean(invalidRegular)));let custom=0,exactCustom=[0n,1n],invalidSample=false;for(const s of sampleRows()){if(s.weight===''&&(s.qty===''||s.qty==='1'))continue;const q=Number(s.qty),w=Number(s.weight);if(!Number.isInteger(q)||q<=0||!validPositive(w)||(['KS','MS'].includes(s.unit)&&!validPositive(pc))){invalidSample=true;continue;}custom+=q*unitKg(w,s.unit,pc);
 if(['KG','G','LB','KS','MS'].includes(s.unit)){
  const [n,d]=lineWeight(s.weight,s.unit,$('pc').value);
  exactCustom=lineAdd(exactCustom,[n*lineQuantity(s.qty),d]);
 }
}const samples=reg+custom;if(line==='1'||hasOperationDrafts(line))renderLineSampleSummary(invalidRegular?0:reg,custom,pc);$('sampleSummary').textContent=`${hasOperationDrafts(line)?productionText('Samples','Muestras'):'Samples'}: ${fmt(samples,3)} KG · ${fmt(samples*F,2)} LB`;
const extra=$('extraPanel').hidden?0:Number($('extra').value);
const invalidExtra=!Number.isInteger(extra)||extra<0;
if(invalidExtra)$('eaSummary').textContent=(hasOperationDrafts(line)?productionLabel('Calculated EA'):'Calculated EA')+': —';
const useSharedDisclosures=line==='1'||hasOperationDrafts(line);
const valid=!invalidRegular&&!invalidOver&&!invalidChemical&&(line!=='1'||($('l1Regular').value!==''&&Number.isFinite(reg)&&reg>=0&&Number.isFinite(over)&&over>=0&&over<=100&&($('l1OverMode').value!=='custom'||$('l1OverCustom').value!=='')))&&validPositive(size)&&Number.isInteger(order)&&order>0&&(!countPack||validPositive(pc))&&(!sampleUsesPC||validPositive(pc)||line==='1')&&(!invalidSample||line==='1')&&(!(isPackOnly()||mode==='pack')||(Number.isFinite(Number($('tare').value))&&Number($('tare').value)>=0&&$('tare').value!==''));if(!valid||invalidExtra){
 if(useSharedDisclosures)renderCalculationDisclosureNotice();
 else{
  $('breakdown').innerHTML='';
  if(line==='standalone'){
   $('standaloneGuide').hidden=true;
   $('guideContent').replaceChildren();
  }
 }
 $('packAll').hidden=line!=='1';$('packAllOutput').replaceChildren();if(line==='1'){$('availableKg').placeholder=prefs.language==='es'?'Ejemplo: 1,838 KG':'Example: 1,838 KG';$('packAllOutput').textContent=prefs.language==='es'?'Ingresa los datos de la orden.':'Enter order details first.';}$('totalKg').textContent='—';$('totalLb').textContent='—';$('bagKg').textContent='—';$('bagLb').textContent='—';$('secondKg').classList.remove('tare-prompt');$('secondKg').textContent='—';$('secondLb').textContent='—';$('resultContext').textContent='Enter order details to calculate.';if(invalidSample){$('error').textContent='Complete or remove invalid custom sample rows.';$('error').hidden=false;}else if(valid&&invalidExtra){$('error').textContent='Extra EA must be a whole number of zero or greater.';$('error').hidden=false;}if(hasOperationDrafts(line)){
 const tare=$('tare'), badTare=(isPackOnly()||mode==='pack')&&(tare.value===''||!Number.isFinite(Number(tare.value))||Number(tare.value)<0);
 tare.setAttribute('aria-invalid',String(badTare));
 if(invalidRegular){
  $('error').hidden=false;
  $('error').textContent=productionText('Enter a regular sample weight of zero or greater.','Ingresa un peso de muestra regular de cero o más.');
 }else if(invalidOver){
  $('error').hidden=false;
  $('error').textContent=productionText('Enter an overpack percentage from 0 to 100.','Ingresa un porcentaje de sobreempaque entre 0 y 100.');
 }else if(invalidChemical){
  $('error').hidden=false;
  $('error').textContent=productionText('Enter a chemical weight percentage from 0 to 100.','Ingresa un porcentaje de peso del químico entre 0 y 100.');
 }else if(badTare){
  $('error').hidden=false;
  $('error').textContent=productionText('Enter a bag tare of zero or greater. Enter 0 if the tare is unknown.','Ingresa una tara de bolsa de cero o más. Ingresa 0 si se desconoce la tara.');
 }else if(!$('error').hidden)$('error').textContent=productionLabel($('error').textContent);
 $('resultContext').textContent=productionText('Enter order details to calculate.','Ingresa los datos de la orden para calcular.');
 $('productionFormulaBox').textContent='';
 $('fillKg').textContent='—';$('fillLb').textContent='—';
 renderProductionSecondaryWeights(null);
 }renderLine1Extras();return;}
const base=unitKg(size,unit,pc),calcEa=order+extra;
const netBag=base*(1+over/100)*(1+chem/100),tareKg=(isPackOnly()||mode==='pack')?tareWeightKg(pc):0,scaleBag=netBag+tareKg;const seedBase=base*calcEa,overKg=seedBase*over/100,raw=isPackOnly()?netBag*order+samples:seedBase+overKg+samples;
let exactTotal;
if(['KG','LB','G','KS','MS'].includes(unit) && [reg,over,chem].every(value=>Number.isFinite(Number(value))) && !Number.isNaN(custom)){
 const regularValue=line==='1'?$('l1Regular').value:regularField&&selection!=='auto'?selection:reg;
 const overValue=line==='1'&&$('l1OverMode').value==='custom'?$('l1OverCustom').value:customEntry||over;
 const exactSamples=lineAdd(lineDecimal(regularValue),exactCustom);
 const seed=lineWithRate(lineWeight($('packSize').value,unit,$('pc').value),overValue);
 const fill=lineWithRate(seed,chemicalRate);
 const perBag=isPackOnly()?fill:seed;
 const orderEa=lineQuantity($('ea').value);
 const exactEa=isPackOnly()||$('extraPanel').hidden?orderEa:orderEa+lineQuantity($('extra').value);
 const [bagNum,bagDen]=perBag;
 const [rawNum,rawDen]=lineAdd([bagNum*exactEa,bagDen],exactSamples);
 // BigInt truncates toward zero, which is already the ceiling for a negative dividend.
 exactTotal=rawNum<=0n?rawNum/rawDen:(rawNum+rawDen-1n)/rawDen;
 linePackFractions={perBag,fill,samples:exactSamples,orderEa};
}
const totalKg=exactTotal===undefined?Math.ceil(raw):Number(exactTotal),totalLb=totalKg*F;
const totalDisplay=(exactTotal===undefined?fmt(totalKg,0):exactTotal.toLocaleString('en-US'))+' KG';
$('totalKg').textContent=totalDisplay;$('totalLb').textContent=fmt(totalLb,2)+' LB';$('resultContext').textContent=`${calcEa} EA · ${fmt(samples,3)} KG samples included`;
if(isPackOnly()||mode==='pack'){$('bagKg').textContent=fmt(base,3)+' KG';$('bagLb').textContent=fmt(base*F,2)+' LB';$('secondKg').classList.toggle('tare-prompt',tareKg<=0);$('secondKg').textContent=tareKg>0?fmt(scaleBag,3)+' KG':'Enter Bag Tare to calculate';$('secondLb').textContent=tareKg>0?fmt(scaleBag*F,2)+' LB':'';}
if(hasOperationDrafts(line)){
 $('tare').setAttribute('aria-invalid','false');
 $('resultContext').textContent=`${calcEa} EA · ${fmt(samples,3)} KG ${productionText('samples included','de muestras incluidas')}`;
 $('productionFormulaBox').textContent=isPackOnly()
  ?`${fmt(netBag,3)} KG/EA × ${order} EA + ${fmt(samples,3)} KG ${productionText('samples','muestras')} = ${fmt(raw,3)} KG ${productionText('(rounded for display)','(redondeado para mostrar)')}`
  :formulaText(size,unit,pc,base,calcEa,over,samples,F);
 $('fillKg').textContent=fmt(netBag,3)+' KG';$('fillLb').textContent=fmt(netBag*F,2)+' LB';
 renderProductionSecondaryWeights({base,over,netBag,scaleBag,tareKg});
}
 lastResult={invalidSample,line,mode,crop,seed,overMode:line==='1'?$('l1OverMode').value:undefined,condition,packSize:size,packUnit:unit,pc:countPack||sampleUsesPC?pc:null,orderEa:order,extraEa:extra,calculatedEa:calcEa,over,chem,regular:reg,customSampleKg:custom,rawTotalKg:raw,regularSelection:selection,customSamples:sampleRows(),tareKg,netBag,scaleBag,base,seedBase,overKg,totalKg,totalLb,samples,bagKg:netBag,bagLb:netBag*F};if(useSharedDisclosures)renderOperationalBreakdown(lastResult);
 else {
  const breakdown=[['Base KG / EA',fmt(base,3)+' KG / '+fmt(base*F,2)+' LB'],['Order EA',String(order)],['Extra EA',String(extra)],['Calculated EA',String(calcEa)],['Overpack',over+'%'],['Chemical Weight',chem+'%'],['Regular Sample',fmt(reg,3)+' KG'],['Custom Samples',fmt(custom,3)+' KG']];if(isPackOnly()||mode==='pack'){breakdown.push(['Bag Tare',fmt(tareKg,3)+' KG / '+fmt(tareKg*F,3)+' LB'],['Net Seed Weight / EA',fmt(base,3)+' KG / '+fmt(base*F,2)+' LB'],['Fill Weight / EA',fmt(netBag,3)+' KG / '+fmt(netBag*F,2)+' LB'],['Gross Bag Weight / EA',tareKg>0?fmt(scaleBag,3)+' KG / '+fmt(scaleBag*F,2)+' LB':'Enter Bag Tare to calculate']);}else{breakdown.push(['Base requirement',fmt(seedBase,3)+' KG'],['Overpack weight',fmt(overKg,3)+' KG']);if(mode==='pack')breakdown.push(['Finished Bag Target',fmt(netBag,3)+' KG / '+fmt(netBag*F,2)+' LB']);}breakdown.push(['Final rounded total',totalDisplay+' / '+fmt(totalLb,2)+' LB']);$('breakdown').innerHTML=breakdown.map(([label,value])=>calculationDetailRow(label,value)).join('');
 }
 if(line==='1'&&invalidSample){
  // Keep Line 1's preliminary result, but wait for complete inputs before explaining it.
  renderCalculationDisclosureNotice();
 }else if(useSharedDisclosures||line==='standalone'){
  $('standaloneGuide').hidden=false;
  if($('standaloneGuide').open)renderCalculationGuide();
  else if(useSharedDisclosures)$('guideContent').replaceChildren();
 }
 renderLinePackAll();
 renderLine1Extras();
}
function renderProductionSecondaryWeights(weights){
 const packing=mode==='pack'||isPackOnly();
 const showGross=packing&&weights?.tareKg>0;
 $('bagResults').hidden=!weights;
 $('secondBag').hidden=!showGross;
 const label=packing?productionText('Fill Target Weight / EA','Peso objetivo de llenado / EA'):
  productionText('Seed + Overpack / EA','Semilla + sobreempaque / EA');
 $('fillHeading').textContent=label;
 if(!weights)return;
 const write=(kg,lb,weight)=>{
  $(kg).textContent=fmt(weight,3)+' KG';
  $(lb).textContent=fmt(weight*F,2)+' LB';
 };
 write('bagKg','bagLb',weights.base);
 write('fillKg','fillLb',packing?weights.netBag:weights.base*(1+weights.over/100));
 if(showGross)write('secondKg','secondLb',weights.scaleBag);
}
function updateProductionRegularLabel(){
 const field=$('productionRegular');
 if(!field)return;
 const defaultWeight=$('seedType').value==='commercial'?'5':'1.5';
 field.placeholder=defaultWeight;
 $('productionRegularDefault').textContent=productionText('Default: ','Predeterminado: ')+defaultWeight+' KG';
}
function renderProductionRates(crop,seed,over,chem,invalidOver,recommendedChemical,invalidChemical){
 updateProductionRegularLabel();
 if($('productionSeedLabel')){
  for(const button of $('productionSeedLabel').nextElementSibling.querySelectorAll('button')){
   const selected=button.dataset.productionSeed===seed;
   button.classList.toggle('qsOperationActive',selected);
   button.setAttribute('aria-pressed',String(selected));
  }
 }
 for(const [groupId,fieldId,valueId] of [
  ['productionCropChoices','cropField','crop'],
  ['productionConditionChoices','conditionField','condition']
 ]){
  const group=$(groupId);
  if(!group)continue;
  group.hidden=$(fieldId).hidden;
  for(const button of group.querySelectorAll('button')){
   const selected=button.dataset.choice===$(valueId).value;
   button.classList.toggle('qsOperationActive',selected);
   button.setAttribute('aria-pressed',String(selected));
  }
 }
 if(isPackOnly()&&typeof translatePackingInventory==='function')translatePackingInventory();
 for(const button of $('productionPackUnits').children){
  if(!button.dataset.unit)continue;
  const active=button.dataset.unit===$('packUnit').value;
  button.setAttribute('aria-pressed',String(active));
 }
 if(hasCustomOverpack(line)){
  const field=$('productionOverpack'), status=$('productionOverpackStatus');
  const preset=(isPackOnly()?rates(line,crop,seed):configuredRates(line,crop,seed)).over;
  const custom=field.value!==''&&!invalidOver&&over!==preset;
  field.placeholder=String(operationHistory?.crop===crop&&operationHistory.seed===seed?operationHistory.rates.over??preset:preset);
  field.setAttribute('aria-invalid',String(Boolean(invalidOver)));
  status.textContent=invalidOver?'':custom?productionText('Custom Overpack','Sobreempaque personalizado'):
   operationHistory?.crop===crop&&operationHistory.seed===seed&&operationHistory.rates.over!==undefined
    ?productionText('Saved rate','Tasa guardada')+': '+over+'%'
    :productionText('Default','Predeterminado')+': '+preset+'%';
  status.classList.toggle('l1CustomOverpack',custom);
 }
 else {
  $('productionOverpack').value=over;
  $('productionOverpackStatus').textContent=productionText('Formula Settings','Configuración de fórmulas');
  $('productionOverpackStatus').classList.remove('l1CustomOverpack');
 }
 const historical=operationHistory?.crop===crop&&operationHistory.seed===seed;
 const custom=overrides[formulaOverrideKey(line,crop,seed)];
 const modified=!!(custom===undefined?overrides[settingKey(line,crop,seed)]:custom);
 const useFallback=historical&&(operationHistory.rates.over===undefined||
  operationHistory.rates.chem===undefined&&(!isPackOnly()||$('condition').value==='treated'));
 const suffix=historical?(useFallback?productionText('Missing saved rates use current settings','Las tasas guardadas faltantes usan la configuración actual'):productionText('Saved rates','Tasas guardadas')):modified?productionText('Modified Settings','Configuración modificada'):'';
 const showChemical=mode==='pack'||isPackOnly()&&$('condition').value==='treated';
 if($('productionChemicalField')){
  const field=$('productionChemical'), status=$('productionChemicalStatus');
  $('productionChemicalField').hidden=!showChemical;
  field.disabled=!showChemical;
  field.placeholder=String(recommendedChemical);
  field.setAttribute('aria-invalid',String(Boolean(invalidChemical)));
  $('productionChemicalRecommended').textContent=productionText('Recommended: ','Recomendado: ')+recommendedChemical+'%';
  $('productionChemicalExample').textContent=line==='4'
   ?productionText('Examples: 0% untreated','Ejemplos: 0% sin tratar')
   :productionText('Examples: 1% normal corn · 1.2% shrunken corn · 0% untreated','Ejemplos: 1% maíz normal · 1.2% maíz shrunken · 0% sin tratar');
  const custom=showChemical&&!invalidChemical&&field.value!==''&&chem!==recommendedChemical;
  status.hidden=!custom;
  status.textContent=productionText('Custom chemical weight','Peso del químico personalizado');
 }
 renderProductionTare();
 $('rates').textContent=suffix;
 $('rates').classList.toggle('settingmodified',!!suffix);
}
function productionLabel(label){
 if(prefs.language!=='es')return label;
 return ({
  'Overpack':'Sobreempaque','Chemical Weight':'Peso del químico','Weights':'Pesos',
  'Samples and totals':'Muestras y totales','Order Details':'Detalles de la orden',
  'Saved':'Guardado','Line / Mode':'Línea / modo','Base Seed Weight / EA':'Peso base de semilla / EA',
  'Fill Target Weight / EA':'Peso objetivo de llenado / EA','Gross Bag Weight / EA':'Peso bruto de bolsa / EA',
  'Seed Condition':'Condición de semilla','Treated':'Tratada','Untreated':'Sin tratar',
  'Order EA':'Cantidad (EA)','Extra EA':'EA adicionales','Calculated EA':'EA calculadas',
  'Regular Sample':'Muestra regular','Custom Samples':'Muestras adicionales','Bag Tare':'Tara de bolsa',
  'Base requirement':'Requerimiento base','Base Requirement':'Requerimiento base',
  'Overpack weight':'Peso de sobreempaque','Overpack Weight':'Peso de sobreempaque','Final rounded total':'Total redondeado',
  'Total Samples':'Muestras totales','Crop':'Cultivo','Seed Type':'Tipo de semilla',
  'Pack Size':'Tamaño de empaque','PC (Seeds/LB)':'PC (semillas/LB)','None':'Ninguna',
  'Enter Bag Tare to calculate':'Ingresa la tara de la bolsa para calcular',
  'Complete or remove invalid custom sample rows.':'Completa o elimina las muestras adicionales inválidas.',
  'Extra EA must be a whole number of zero or greater.':'Los EA adicionales deben ser un entero igual o mayor que cero.'
 })[label]||label;
}
function productionWeightLabel(label){
 return productionLabel(label==='Base KG / EA'?'Base Seed Weight / EA':label==='Fill Weight / EA'?'Fill Target Weight / EA':label);
}
function renderCalculationDisclosureNotice(){
 const message=prefs.language==='es'?'Ingresa los datos de la orden para calcular.':'Enter order details to calculate.';
 const content=`<p>${message}</p>`;
 $('standaloneGuide').hidden=false;
 $('breakdown').innerHTML=content;
 $('guideContent').innerHTML=content;
}

// Operator-facing explanation uses the same already-computed values as calculate().
// It never changes any production formulas or stored results.
function calculationDetailRow(label,value){
 return `<div class="detailrow"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`;
}
function renderOperationalBreakdown(r){
 const t=productionText, packingLine=isPackingLine(r.line), packing=packingLine||r.mode==='pack';
 const label=(en,es,value)=>[t(en,es),value];
 const weight=value=>fmt(value,3)+' KG / '+fmt(value*F,2)+' LB';
 const perBag=r.base*(1+r.over/100);
 const group=(en,es,rows)=>`<h3>${t(en,es)}</h3>`+rows.map(([name,value])=>calculationDetailRow(name,value)).join('');
 $('breakdown').innerHTML=
  group('Order Details','Detalles de la orden',[
   label('Pack Size','Tamaño de empaque',r.packSize+' '+r.packUnit),
   ...(r.pc!==null?[label('Seed Count (PC)','Conteo de semillas (PC)',r.pc)]:[]),
   label('Quantity (EA)','Cantidad (EA)',r.orderEa+' EA'),
   ...(r.mode==='pack'?[label('Extra EA','EA adicionales',r.extraEa),label('Calculated EA','EA calculados',r.calculatedEa)]:[]),
   ...(packingLine?[label('Seed Condition','Condición de semilla',r.condition==='treated'?t('Treated','Tratada'):t('Untreated','Sin tratar'))]:[]),
   label('Overpack','Sobreempaque',r.over+'%'),
   ...(packing&&(!packingLine||r.condition==='treated')?[label('Chemical Weight','Peso del químico',r.chem+'%')]:[])
  ])+
  group('Per Bag (1 EA)','Por bolsa (1 EA)',[
   label('Net Seed / EA','Semilla neta / EA',weight(r.base)),
   label('Overpack / EA','Sobreempaque / EA',weight(r.base*r.over/100)),
   label('Seed + Overpack / EA','Semilla + sobreempaque / EA',weight(perBag)),
   ...(packing?[label('Fill Target Weight / EA','Peso objetivo de llenado / EA',weight(r.netBag))]:[]),
   ...(packing&&r.tareKg>0?[label('Bag Tare','Tara de bolsa',weight(r.tareKg)),label('Gross Bag Weight / EA','Peso bruto de bolsa / EA',weight(r.scaleBag))]:[])
  ])+
  group('Order Totals','Totales de la orden',[
   label('Total Net Seed','Semilla neta total',weight(r.seedBase)),
   label('Total Overpack','Sobreempaque total',weight(r.overKg)),
   label('Total Seed + Overpack','Semilla + sobreempaque total',weight(r.seedBase+r.overKg)),
   ...(packingLine?[label('Total Fill Weight','Peso de llenado total',weight(r.netBag*r.orderEa))]:[])
  ])+
  group('Seed Required','Semilla requerida',[
   label('Regular Sample','Muestra regular',weight(r.regular)),
   label('Custom Samples','Muestras adicionales',weight(r.customSampleKg)),
   label('Total before rounding','Total antes de redondear',weight(r.rawTotalKg)),
   label('Final rounded total','Total redondeado',fmt(r.totalKg,0)+' KG / '+fmt(r.totalLb,2)+' LB')
  ]);
}
function renderCalculationGuide(){
 if((line==='1'||hasOperationDrafts(line))&&(!lastResult||lastResult.invalidSample))return;
 if(lastResult?.line==='1'||hasOperationDrafts(lastResult?.line)){
  renderOperationalGuide($('guideContent'),lastResult);
  return;
 }
 renderStandaloneGuide();
}
function renderStandaloneGuide(){renderPackOnlyGuide('standalone');}
function renderPackOnlyGuide(expectedLine){
 const r=lastResult, el=$('guideContent');
 if(!r||r.line!==expectedLine){el.replaceChildren();return;}
 const es=prefs.language==='es';
 const text=(en,sp)=>es?sp:en;
 const n=x=>Number(x).toLocaleString('en-US',{maximumFractionDigits:5});
 const w=x=>fmt(x,3), lb=x=>fmt(x,2);
 const pct=x=>n(x);
 const overAdded=r.base*r.over/100;
 const perBagOver=r.base+overAdded;
 const chemAdded=perBagOver*r.chem/100;
 const seedOrder=r.netBag*r.orderEa;
 const raw=r.rawTotalKg;
 const totalLbs=r.totalLb;
 const row=(label,value)=>`<div class="guideRow"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`;
 const block=(num,title,explain,formula,result)=>`<section class="guideStep"><div class="guideStepTitle"><span class="guideNum">${num}</span><strong>${esc(title)}</strong></div><p>${esc(explain)}</p><div class="guideMath">${esc(formula)}</div>${result?`<div class="guideResult">${esc(result)}</div>`:''}</section>`;
 const size=r.packSize, unit=r.packUnit;
 let firstFormula,firstExplain;
 if(unit==='KS'||unit==='MS'){
   const seeds=size*(unit==='KS'?1000:1000000);
   firstFormula=`${n(size)} ${unit} × ${unit==='KS'?'1,000':'1,000,000'} = ${fmt(seeds,0)} ${text('seeds','semillas')}\n${fmt(seeds,0)} ÷ ${n(r.pc)} = ${lb(r.base*F)} LB\n${lb(r.base*F)} LB ÷ ${F} = ${w(r.base)} KG`;
   firstExplain=text(`Each bag needs ${fmt(seeds,0)} seeds. With ${n(r.pc)} seeds in one pound, we find the pounds needed, then change pounds to kilograms (KG).`, `Cada bolsa necesita ${fmt(seeds,0)} semillas. Como hay ${n(r.pc)} semillas en una libra, calculamos las libras y luego las convertimos a kilogramos (KG).`);
 }else if(unit==='LB'){
   firstFormula=`${n(size)} LB ÷ ${F} = ${w(r.base)} KG`;
   firstExplain=text('The pack size is in pounds (LB). We change it to kilograms (KG).','El tamaño de la bolsa está en libras (LB). Lo convertimos a kilogramos (KG).');
 }else if(unit==='G'){
   firstFormula=`${n(size)} G ÷ 1,000 = ${w(r.base)} KG`;
   firstExplain=text('The pack size is in grams. There are 1,000 grams in one kilogram.','El tamaño está en gramos. Un kilogramo tiene 1,000 gramos.');
 }else{
   firstFormula=`${n(size)} KG = ${w(r.base)} KG`;
   firstExplain=text('The pack size is already in kilograms (KG). No conversion is needed.','El tamaño ya está en kilogramos (KG). No necesitamos convertirlo.');
 }
 const customSampleDetails=(r.customSamples||[]).filter(s=>s.qty!==''&&s.weight!=='').map(s=>{
   const qty=Number(s.qty), amount=Number(s.weight);
   const eachKg=unitKg(amount,s.unit,r.pc);
   const totalKg=qty*eachKg;
   const converted=s.unit==='KG'?'':` = ${w(totalKg)} KG`;
   return `${n(qty)} ${text('samples','muestras')} × ${n(amount)} ${s.unit}${converted}${s.unit==='KG'?` = ${w(totalKg)} KG`:''}`;
 }).join('\n');
 const customSampleMath=customSampleDetails?`${customSampleDetails}\n`:'';
 const sampleSummaryMath=`${w(seedOrder)} + ${w(r.regular)} KG ${text('(regular samples)','(muestras regulares)')} + ${w(r.customSampleKg)} KG ${text('(custom samples)','(muestras adicionales)')} = ${w(raw)} KG`;
 const chemExplain=r.chem===0
   ?text('No chemical weight is added for this order.','No se agrega peso de tratamiento químico a esta orden.')
   :text(`The treatment adds ${pct(r.chem)}% to the weight. We calculate that extra weight and add it to the seed weight from Step 2.`,`El tratamiento agrega ${pct(r.chem)}% al peso. Calculamos ese peso adicional y lo sumamos al peso del paso 2.`);
 const tareExplain=r.tareKg>0
   ?text('The tare is the weight of the empty bag. Add it to the net weight to find what the scale should show. The empty bag is not included in the total seed needed.','La tara es el peso de la bolsa vacía. Se suma al peso neto para saber cuánto debe marcar la báscula. La bolsa vacía no se incluye en la semilla total necesaria.')
   :text('Enter the weight of the empty bag (tare) to find the total bag weight for the scale.','Ingresa el peso de la bolsa vacía (tara) para calcular el peso total que debe marcar la báscula.');
 el.innerHTML=`<p class="guideIntro">${esc(expectedLine==='leg'?text('These seven steps explain the current Leg — Pack Only calculation. Full precision is used; displayed examples may show fewer decimals.','Estos siete pasos explican el cálculo actual de Leg — Solo empaque. Se utiliza precisión completa; los ejemplos pueden mostrar menos decimales.'):text('These steps show how your order was calculated. The app keeps the full numbers for accuracy; some numbers below are shortened to make them easier to read.','Estos pasos muestran cómo se calculó tu orden. La app conserva los números completos para mayor precisión; algunos se muestran con menos decimales para facilitar la lectura.'))}</p>
 <div class="guideInput"><strong>${esc(text('Order details','Datos de la orden'))}</strong>
 ${expectedLine==='leg'?row(text('Line / mode','Línea / modo'),text('Leg · Pack Only','Leg · Solo empaque')):''}
 ${row(text('Crop / seed type','Cultivo / tipo de semilla'),`${expectedLine==='leg'?formulaSettingsCropName(r.crop):NAMES[r.crop]} · ${expectedLine==='leg'?formulaSettingsSeedName(r.seed):r.seed==='commercial'?'Commercial':r.seed==='peas'?'Peas / Beans':'Parent / Basic'}`)}
 ${row(text('Condition','Condición'),r.condition==='treated'?text('Treated','Tratada'):text('Untreated','Sin tratar'))}
 ${row(text('Pack size / order','Tamaño / orden'),`${n(size)} ${unit} × ${r.orderEa} EA`)}
 ${r.pc!==null?row(text('Seeds per pound (PC)','Semillas por libra (PC)'),n(r.pc)):''}
 ${row(text('Overpack / Chemical','Sobreempaque / químico'),`${pct(r.over)}% / ${pct(r.chem)}%`)}</div>
 ${block(1,text('Calculate Seed Weight per Bag','Calcular el peso de semilla por bolsa'),firstExplain,firstFormula,`${text('Seed weight before extras','Peso de semilla antes de extras')}: ${w(r.base)} KG / EA`)}
 ${block(2,text('Add Extra Seed (Overpack)','Agregar semilla extra (Sobreempaque)'),text(`We add ${pct(r.over)}% extra seed to each bag to help make sure it has enough. This is the selected overpack percentage.`,`Agregamos ${pct(r.over)}% de semilla extra a cada bolsa para ayudar a asegurar que tenga suficiente. ${expectedLine==='leg'?'Este es el porcentaje aplicado a esta orden.':'Este porcentaje viene de Formula Settings.'}`),`${w(r.base)} KG × ${pct(r.over)}% = ${w(overAdded)} KG ${text('extra','extra')}\n${w(r.base)} + ${w(overAdded)} = ${w(perBagOver)} KG`,`${text('Weight after overpack','Peso con sobreempaque')}: ${w(perBagOver)} KG / EA`)}
 ${block(3,text('Add Chemical Weight','Agregar peso del tratamiento'),chemExplain,`${w(perBagOver)} KG × ${pct(r.chem)}% = ${w(chemAdded)} KG ${text('extra','extra')}\n${w(perBagOver)} + ${w(chemAdded)} = ${w(r.netBag)} KG`,`${text('Weight after treatment','Peso después del tratamiento')}: ${w(r.netBag)} KG / EA`)}
 ${block(4,text('Calculate Net Weight','Calcular el peso neto'),text('Net weight is the weight inside one bag, including extra seed and treatment weight, but without the empty bag.','El peso neto es lo que va dentro de una bolsa, incluyendo la semilla extra y el tratamiento, pero sin la bolsa vacía.'),`${text('Weight from Step 3','Peso del paso 3')}: ${w(r.netBag)} KG`,`${text('NET WEIGHT PER BAG','PESO NETO POR BOLSA')}: ${fmt(r.netBag,3)} KG`)}
 ${block(5,text('Calculate Gross Weight','Calcular el peso bruto'),tareExplain,`${w(r.netBag)} KG + ${w(r.tareKg)} KG ${text('(empty bag)','(bolsa vacía)')} = ${w(r.scaleBag)} KG`,r.tareKg>0?`${text('GROSS WEIGHT PER BAG','PESO BRUTO POR BOLSA')}: ${fmt(r.scaleBag,3)} KG`:text('Enter bag tare to get a scale target','Ingresa la tara para obtener el peso de báscula'))}
 ${block(6,text('Calculate Total Seed Needed','Calcular la semilla total necesaria'),text('Multiply the net weight by the number of bags, then add regular and custom samples. Do not add the weight of the empty bags.','Multiplica el peso neto por la cantidad de bolsas. Después agrega las muestras regulares y las adicionales. No agregues el peso de las bolsas vacías.'),`${w(r.netBag)} KG × ${r.orderEa} EA = ${w(seedOrder)} KG\n${customSampleMath}${sampleSummaryMath}`,`${text('Total before rounding','Total antes de redondear')}: ${w(raw)} KG`)}
 ${block(7,text('Round Up the Total Weight','Redondear el peso total hacia arriba'),text('If the total includes part of a kilogram, use the next whole kilogram so there is enough seed. If it is already a whole number, leave it as it is.','Si el total tiene una fracción de kilogramo, usamos el siguiente kilogramo entero para tener suficiente semilla. Si ya es un número entero, no cambia.'),`${text('Calculated weight','Peso calculado')}: ${w(raw)} KG\n${text('Rounded up','Redondeado hacia arriba')}: ${fmt(r.totalKg,0)} KG\n${fmt(r.totalKg,0)} KG × ${F} = ${fmt(totalLbs,2)} LB`,`${text('TOTAL SEED REQUIRED','SEMILLA TOTAL REQUERIDA')}: ${fmt(r.totalKg,0)} KG`)}
 <div class="guideFinal"><strong>${esc(text('Final results','Resultados finales'))}</strong>
 ${row(text('Net seed / EA','Peso neto / EA'),`${fmt(r.netBag,3)} KG`)}
 ${row(text('Gross bag / EA','Peso bruto / EA'),r.tareKg>0?`${fmt(r.scaleBag,3)} KG`:text('Enter tare','Ingresa tara'))}
 ${row(text('Total seed required','Semilla total requerida'),`${fmt(r.totalKg,0)} KG / ${fmt(r.totalLb,2)} LB`)}</div>
 <p class="guideFoot">${esc(expectedLine==='leg'?text('This guide explains how Leg calculates net and gross bag weights and the total material required for packing, including overpack, treatment weight when applicable, and samples. Empty-bag tare is included only in gross bag weight. The calculation uses the overpack and chemical rates shown for this order. Always follow approved production SOPs.','Esta guía explica cómo Leg calcula los pesos neto y bruto por bolsa y el material total requerido para empacar, incluyendo sobreempaque, peso del tratamiento cuando corresponde y muestras. La tara de la bolsa vacía se incluye únicamente en el peso bruto. Se aplican las tasas de sobreempaque y químico indicadas para esta orden. Sigue siempre los SOP de producción aprobados.'):text('This guide explains the current app calculation. Follow approved production SOPs. Overpack and chemical percentages can be changed in Formula Settings.','Esta guía explica el cálculo actual de la app. Sigue los SOP de producción aprobados. Los porcentajes de sobreempaque y tratamiento se pueden cambiar en Formula Settings.'))}</p>`;
 if(expectedLine!=='leg')$('guideSummary').innerHTML=icon('book-open')+' '+text('How Was This Calculated?','¿Cómo se calculó?');
}
$('standaloneGuide').addEventListener('toggle',()=>{if($('standaloneGuide').open)renderCalculationGuide()});
const calculationInputIds=['crop','seedType','condition','packSize','packUnit','pc','ea','extra','regular','tare','tareUnit','availableKg','l1OverMode','l1OverCustom','l1Regular'];
async function capture(){
 if($('qsSavedConfirm').open)return;
 calculate();
 if(!lastResult||lastResult.invalidSample){
  alert(prefs.language==='es'?'Completa los datos y las muestras antes de guardar.':'Enter a valid calculation before saving.');
  return;
 }
 const record=structuredClone(lastResult);
 record.inputs=Object.fromEntries(calculationInputIds.filter(id=>$(id)).map(id=>[id,$(id).value]));
 record.extraManual=extraManual;
 if(hasOperationDrafts(line)){
  record.inputs.regular=record.regularSelection;
  if($('productionChemical'))record.inputs.productionChemical=$('productionChemical').value;
  record.configuredChem=rates(line,record.crop,record.seed).chem;
  const converted=matchingTareConversion();
  if(converted)record.tareConversion=converted;
 }
 if(hasCustomOverpack(line))record.inputs.productionOverpack=$('productionOverpack').value;
 if(isPackOnly()){
  const storedSettings=rates(line,record.crop,record.seed);
  record.configuredOver=storedSettings.over;
 }
 if((line==='1'||hasOperationDrafts(line)))record.production=globalThis.ProdDetails?.snapshot();
 const key=name=>String(name??'').trim().toLowerCase();
 const requested=$('calcId').value.trim();
 const fallback=(line==='1'||hasOperationDrafts(line))&&prefs.language==='es'?'Cálculo':'Calculation';
 const named=saved.filter(item=>item.line===record.line&&(isPackOnly()||!hasOperationDrafts(line)||item.mode===record.mode));
 let generated=saved.length+1;
 record.label=requested||`${fallback} ${generated}`;
 while(!requested&&named.some(item=>key(item.label)===key(record.label)))record.label=`${fallback} ${++generated}`;
 const existing=requested&&named.find(item=>key(item.label)===key(requested));
 if(existing&&!await qsConfirmSavedAction('replace',existing.label,hasOperationDrafts(record.line)))return;
 record.id=existing?.id||(typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():String(Date.now())+String(Math.random()));
 record.savedAt=new Date().toISOString();
 const updated=[record,...saved.filter(item=>item.id!==record.id)];
 if(persist(SAVED_KEY,updated)){saved=updated;renderSaved();}
}

function row(a,b){return `<div class="detailrow"><span>${esc(a)}</span><strong>${esc(b)}</strong></div>`;}
function savedCard(r){const kind=r.line==='standalone'?'Standalone':r.line==='leg'?'Leg':`Line ${r.line}`,description=(r.line==='standalone'||r.line==='leg')?'Pack Only':r.mode==='pack'?'Treat & Pack':'Treat Only',total=r.totalKg;let fields=[['Saved',new Date(r.savedAt).toLocaleString()],['Line / Mode',kind+' · '+description],['Crop',NAMES[r.crop]||'N/A'],['Seed Type',r.seed==='commercial'?'Commercial':r.seed==='peas'?'Peas / Beans':'Parent / Basic']];if(r.line==='standalone'||r.line==='leg')fields.push(['Seed Condition',r.condition==='treated'?'Treated':'Untreated']);fields.push(['Pack Size',r.packSize+' '+r.packUnit],['Order EA',r.orderEa],['PC (Seeds/LB)',r.pc??'N/A'],['Extra EA',r.extraEa],['Calculated EA',r.calculatedEa],['Overpack',r.over+'%'],['Chemical Weight',r.chem+'%'],['Regular Sample',fmt(r.regular,3)+' KG'],['Custom Samples',r.customSamples.length? r.customSamples.map(s=>`${s.qty} × ${s.weight} ${s.unit}`).join('; '):'None'],['Total Samples',fmt(r.samples,3)+' KG / '+fmt(r.samples*F,2)+' LB']);if(r.line==='standalone'||r.line==='leg'||r.mode==='pack')fields.push(['Bag Tare',fmt(r.tareKg,3)+' KG / '+fmt(r.tareKg*F,3)+' LB'],['Net Seed Weight / EA',fmt(r.netBag,3)+' KG / '+fmt(r.netBag*F,2)+' LB'],['Gross Bag Weight / EA',r.tareKg>0?fmt(r.scaleBag,3)+' KG / '+fmt(r.scaleBag*F,2)+' LB':'Enter Bag Tare to calculate']);else fields.push(['Base KG / EA',fmt(r.base,3)+' KG / '+fmt(r.base*F,2)+' LB'],['Base Requirement',fmt(r.seedBase,3)+' KG'],['Overpack Weight',fmt(r.overKg,3)+' KG']);if(r.mode==='pack'&&r.line!=='standalone'&&r.line!=='leg')fields.push(['Finished Bag Target',fmt(r.bagKg,3)+' KG / '+fmt(r.bagLb,2)+' LB']);fields.push(['Total',fmt(r.totalKg,0)+' KG / '+fmt(r.totalLb,2)+' LB']);return `<article class="savedItem"><div class="savedHead"><div><strong>${esc(r.label)}</strong><div class="muted tiny">${esc(kind)} · ${esc(description)}</div><div class="muted tiny">${esc(NAMES[r.crop]||'')} · ${esc(r.packSize+' '+r.packUnit)} · ${r.orderEa} EA</div></div><div class="right"><strong>${fmt(total,0)} KG</strong><div class="muted tiny">${fmt(r.totalLb,2)} LB</div></div></div><details><summary>View Details</summary>${fields.map(([a,b])=>row(a,b)).join('')}</details><div class="actions"><button class="secondary small load" data-id="${esc(r.id)}">${icon('folder-open')} Load Calculation</button><button class="secondary small danger delete savedDelete" data-id="${esc(r.id)}">${icon('trash-2')} Delete</button></div></article>`;}
const savedDeviceNotice='Saved on this browser/device. Not synchronized between devices.';
function renderLine1Saved(records){
 const es=prefs.language==='es',t=(en,sp)=>es?sp:en;
 $('saved').hidden=true;
 $('savedCount').textContent=records.length+' '+(records.length===1?t('order','orden'):t('orders','órdenes'));
 const list=$('savedList');
 if(!records.length){
  list.innerHTML=`<p class="qsExamples">${t('No saved orders yet.','Todavía no hay órdenes guardadas.')}</p>`;
  return;
 }
 list.innerHTML=records.map(r=>`<div class="qsSavedItem"><div class="qsSavedInfo"><strong>${esc(r.label)}</strong><small>${t('Treating Only','Solo tratamiento')} · ${r.orderEa} EA · ${new Date(r.savedAt).toLocaleDateString(es?'es-US':'en-US')}</small></div><div class="qsSavedActions"><button class="load" data-id="${esc(r.id)}">${icon('folder-open')} ${t('Open','Abrir')}</button><button class="qsDeleteOrder delete" aria-label="${t('Delete order','Eliminar orden')}" data-id="${esc(r.id)}">${icon('trash-2')}</button></div></div>`).join('');
 list.querySelectorAll('.load').forEach(button=>button.onclick=()=>{
  const record=records.find(r=>r.id===button.dataset.id);
  if(record)load(record);
 });
 list.querySelectorAll('.delete').forEach(button=>button.onclick=async()=>{
  const record=records.find(r=>r.id===button.dataset.id);
  if(record&&await qsConfirmSavedAction('delete',record.label)){
   const updated=saved.filter(r=>r.id!==record.id);
   if(persist(SAVED_KEY,updated)){saved=updated;renderSaved();}
  }
 });
}
function renderSaved(){const relevant=saved.filter(r=>r.line===line);if(hasOperationDrafts(line)){renderProductionSaved(relevant);return;}if(line==='1'){renderLine1Saved(relevant);return;}$('saved').querySelector(':scope > p').textContent=savedDeviceNotice;$('saved').hidden=!relevant.length||!line||line==='bulk';$('savedCount').textContent=`${relevant.length} Saved`;$('savedList').innerHTML=relevant.map(savedCard).join('');$('savedList').querySelectorAll('.delete').forEach(b=>b.onclick=async()=>{if(line==='1'?await qsConfirmSavedAction('delete',saved.find(r=>r.id===b.dataset.id)?.label||''):confirm('Delete this saved calculation?')){saved=saved.filter(r=>r.id!==b.dataset.id);persist(SAVED_KEY,saved);renderSaved();}});$('savedList').querySelectorAll('.load').forEach(b=>b.onclick=()=>{const r=saved.find(x=>x.id===b.dataset.id);if(r)load(r);});}
const line3LayoutUndo=[];
function layoutLine3(active){
 const calc=$('calc');
 if(calc.classList.contains('line3Layout')===active)return;
 calc.classList.toggle('line3Layout',active);
 if(active)calc.dataset.layoutOwner=line;
 else delete calc.dataset.layoutOwner;
 if(!active){
  for(const undo of line3LayoutUndo.reverse())undo();
  line3LayoutUndo.length=0;
  return;
 }
 const move=(node,parent,before=null)=>{
  const marker=document.createComment('Line 3 layout');
  node.before(marker);
  line3LayoutUndo.push(()=>marker.replaceWith(node));
  parent.insertBefore(node,before);
 };
 const add=(parent,tag,cls)=>{
  const node=document.createElement(tag);
  node.className=cls;
  parent.append(node);
  line3LayoutUndo.push(()=>node.remove());
  return node;
 };
 const order=$('productionOrderHeading').parentElement;
 const grid=order.querySelector('.grid');
 const results=calc.querySelector('.result');
 const resultHeading=results.querySelector('.sectionhead');
 resultHeading.classList.add('qsResultHeading');
 line3LayoutUndo.push(()=>resultHeading.classList.remove('qsResultHeading'));
 const resultHeadingLabel=add(resultHeading,'h2','');
 resultHeadingLabel.id='productionResultsTitle';
 resultHeading.prepend(resultHeadingLabel);
 const resultCard=add(results,'div','qsTotalCard productionTotalCard');
 resultHeading.after(resultCard);
 move($('resultHeading'),resultCard);
 move(results.querySelector('.resultgrid'),resultCard);
 move($('resultContext'),resultCard);
 move(results.querySelector('.productionFormulaPanel'),resultCard);
 if(!isPackOnly()){
 const operations=add(order,'div','qsOperation');
 grid.before(operations);
 const operationLabel=add(operations,'div','qsUnitTitle');
 operationLabel.id='line3OperationLabel';
 const buttons=add(operations,'div','qsOperationButtons');
 buttons.setAttribute('role','group');
 buttons.setAttribute('aria-labelledby',operationLabel.id);
 for(const button of $('modeScreen').querySelectorAll('[data-mode]')){
  const label=button.innerHTML;
  move(button,buttons);
  line3LayoutUndo.push(()=>{
   button.innerHTML=label;
   button.classList.remove('qsOperationActive');
   button.removeAttribute('aria-pressed');
  });
 }

 }
 const quantity=$('ea').closest('label');
 move($('pcField'),grid,quantity);
 const extra=$('extraPanel');
 const extraControls=extra.querySelector('.extra');
 extraControls.classList.add('sectionhead');
 line3LayoutUndo.push(()=>extraControls.classList.remove('sectionhead'));
 move(extra,results,resultCard.nextSibling);
 const extraHeading=extraControls.querySelector('strong');
 const oldExtraHeading=extraHeading.textContent;
 extraHeading.textContent='Additional EA';
 extraHeading.dataset.l1En='Additional EA';
 extraHeading.dataset.l1Es='EA adicionales';
 line3LayoutUndo.push(()=>{
  extraHeading.textContent=oldExtraHeading;
  delete extraHeading.dataset.l1En;
  delete extraHeading.dataset.l1Es;
 });
 const extraHelp=add(extra,'p','qsExamples');
 extraHelp.dataset.l1En='Leave at zero to calculate the original order. Add EA only as needed.';
 extraHelp.dataset.l1Es='Deja cero para calcular la orden original. Agrega EA según sea necesario.';
 extraHelp.textContent=extraHelp.dataset.l1En;
 extraControls.before(extraHelp);
 move($('rates'),grid,$('tareField'));
 const tare=$('tareField');
 const packingFields=add(grid,'div','productionPackingFields');
 tare.before(packingFields);
 const chemical=add(packingFields,'label','qsField');
 chemical.id='productionChemicalField';
 chemical.innerHTML=`<span id="productionChemicalLabel" class="productionPackingLabel" data-l1-en="Chemical Weight (%)" data-l1-es="Peso del químico (%)">Chemical Weight (%)</span>
  <input id="productionChemical" type="number" min="0" max="100" step="any" inputmode="decimal"
   aria-labelledby="productionChemicalLabel" aria-describedby="productionChemicalRecommended productionChemicalExample productionChemicalStatus">
  <span id="productionChemicalRecommended" class="qsExamples"></span>
  <span id="productionChemicalExample" class="qsExamples"></span>
  <span id="productionChemicalStatus" class="qsExamples productionCustomChemical" aria-live="polite" hidden></span>`;
 $('productionChemical').oninput=calculate;
 const tareControls=add(packingFields,'div','productionTareControls');
 move(tare,tareControls);
 const originalTareLabel=tare.firstChild;
 const tareLabel=document.createElement('span');
 tareLabel.className='productionPackingLabel';
 tareLabel.dataset.l1En='Bag Tare Weight';
 tareLabel.dataset.l1Es='Tara de bolsa';
 tareLabel.textContent=tareLabel.dataset.l1En;
 originalTareLabel.replaceWith(tareLabel);
 line3LayoutUndo.push(()=>tareLabel.replaceWith(originalTareLabel));
 const tareButtons=add(tareControls,'div','qsUnitButtons');
 tareButtons.id='productionTareUnits';
 tareButtons.setAttribute('role','group');
 for(const unit of ['LB','KG']){
  const button=add(tareButtons,'button','qsUnitButton');
  button.type='button';
  button.textContent=unit;
  button.dataset.tareUnit=unit;
  button.onclick=()=>{$('tareUnit').value=unit;changeTareUnit();};
 }
 add(tareControls,'span','qsExamples').id='productionTareExample';
 add(tareControls,'span','qsExamples').id='productionTareConversion';

 const sampleBody=$('samplesBody');
 const seedChoices=add(grid,'div','qsOperation productionSeedChoices');
 seedChoices.innerHTML=`<div class="qsUnitTitle" id="productionSeedLabel" data-l1-en="Seed Type" data-l1-es="Tipo de semilla">Seed Type</div>
  <div class="qsOperationButtons" role="group" aria-labelledby="productionSeedLabel">
   <button type="button" data-production-seed="commercial" data-l1-en="Commercial" data-l1-es="Comercial">Commercial</button>
   <button type="button" data-production-seed="parent" data-l1-en="Basic / Parent" data-l1-es="Básica / Parental">Basic / Parent</button>
  </div>`;
 const addChoices=(fieldId,selectId,id,en,es,options)=>{
  const field=$(fieldId),group=add(grid,'div','qsOperation productionChoiceGroup');
  group.id=id;
  field.after(group);
  const heading=add(group,'div','qsUnitTitle');
  heading.id=id+'Label';
  heading.dataset.l1En=en;
  heading.dataset.l1Es=es;
  heading.textContent=en;
  const buttons=add(group,'div','qsOperationButtons');
  buttons.setAttribute('role','group');
  buttons.setAttribute('aria-labelledby',heading.id);
  for(const [value,label,spanish] of options){
   const button=add(buttons,'button','');
   button.type='button';
   button.dataset.choice=value;
   button.dataset.l1En=label;
   button.dataset.l1Es=spanish;
   button.textContent=label;
   button.onclick=()=>{$(selectId).value=value;calculate();};
  }
 };
 addChoices('cropField','crop','productionCropChoices','Crop Type','Tipo de cultivo',
  CROPS[line].map(crop=>[crop,NAMES[crop],formulaSettingsCropsEs[crop]]));
 if(isPackOnly())addChoices('conditionField','condition','productionConditionChoices','Seed Condition','Condición de semilla',[
  ['treated','Treated','Tratada'],['untreated','Untreated','Sin tratar']
 ]);
 grid.prepend(seedChoices);
 for(const button of seedChoices.querySelectorAll('button')){
  button.onclick=()=>{$('seedType').value=button.dataset.productionSeed;calculate();};
 }
 const packExamples=add(grid,'p','qsExamples productionPackExamples');
 [packExamples.dataset.l1En,packExamples.dataset.l1Es]=orderPackExamples;
 packExamples.textContent=packExamples.dataset.l1En;
 grid.querySelector('.productionPackGroup').after(packExamples);
 for(const [id,en,es] of [
  ['pc','Example: 2500 seeds/lb','Ejemplo: 2500 semillas/lb'],
  ['ea','Example: 100 bags','Ejemplo: 100 bolsas']
 ]){
  const example=add($(id).closest('label'),'span','qsExamples');
  example.dataset.l1En=en;
  example.dataset.l1Es=es;
  example.textContent=en;
 }
 const samples=add(grid,'div','l1Compact productionSampleControls');
 grid.insertBefore(samples,$('rates'));
 const overpack=$('productionOverpackField');
 move(overpack,samples);
 overpack.classList.add('qsField');
 line3LayoutUndo.push(()=>overpack.classList.remove('qsField'));
 const regular=add(samples,'label','qsField');
 regular.innerHTML=`<span data-l1-en="Regular Sample (KG)" data-l1-es="Muestra regular (KG)">Regular Sample (KG)</span>
  <input id="productionRegular" type="number" min="0" step="any" inputmode="decimal">
  <span id="productionRegularDefault" class="qsExamples"></span>`;
 $('productionRegular').oninput=calculate;
 const custom=add(samples,'div','qsField');
 custom.innerHTML='<span data-l1-en="Custom Samples" data-l1-es="Muestras adicionales">Custom Samples</span>';
 move($('samplesToggle'),custom);
 const oldToggleClass=$('samplesToggle').className;
 $('samplesToggle').className='qsReset l1SampleToggle';
 line3LayoutUndo.push(()=>$('samplesToggle').className=oldToggleClass);
 add(custom,'span','qsExamples').id='l1SampleIndicator';

 const body=$('samplesBody'), sampleCard=body.parentElement;
 move(sampleCard,grid,samples.nextSibling);
 sampleCard.classList.add('l1SampleCard');
 line3LayoutUndo.push(()=>sampleCard.classList.remove('l1SampleCard'));
 const sampleHead=add(body,'div','l1SampleHead');
 sampleHead.innerHTML='<strong data-l1-en="Custom Samples" data-l1-es="Muestras adicionales">Custom Samples</strong>';
 body.prepend(sampleHead);
 move($('addSample'),sampleHead);
 const oldAddClass=$('addSample').className;
 $('addSample').className='qsReset';
 line3LayoutUndo.push(()=>$('addSample').className=oldAddClass);
 add(body,'div','l1SampleTotals').id='l1SampleTotals';
 const done=add(body,'button','qsReset l1Done');
 done.type='button';
 done.dataset.l1En='Done';
 done.dataset.l1Es='Listo';
 done.textContent='Done';
 done.onclick=finishCustomSamples;
 move($('bagResults'),results);

 const save=$('save').closest('.card');
 save.classList.add('qsSavedPanel');
 line3LayoutUndo.push(()=>save.classList.remove('qsSavedPanel'));
 const saveRow=$('save').closest('.saveRow');
 saveRow.classList.add('qsSaveRow');
 line3LayoutUndo.push(()=>saveRow.classList.remove('qsSaveRow'));
 const head=add(save,'div','qsSavedHead');
 save.prepend(head);
 const heading=add(head,'h2','');
 heading.id='line3SavedHeading';
 move($('savedCount'),head);
 const label=add(save,'label','line3SaveLabel');
 label.htmlFor='calcId';
 saveRow.before(label);
 const notice=add(save,'p','qsExamples');
 notice.id='line3SaveNotice';
 move($('savedList'),save);
}
const productionDisclosureMoves=[];
function syncProductionLayout(){
 const active=hasOperationDrafts(line);
 const calc=$('calc');
 calc.classList.toggle('productionLayout',active);
 $('saved').classList.toggle('productionSaved',active);
 $('fillBag').hidden=!active;
 $('productionOrderHeading').hidden=!active;
 $('productionOverpackField').hidden=!active;
 $('productionOverpack').readOnly=active&&!hasCustomOverpack(line);
 $('productionPackUnits').hidden=!active;
 if(!active)return;
 if(!productionDisclosureMoves.length){
  for(const disclosure of [calc.querySelector('details:has(#breakdown)'),$('standaloneGuide')]){
   const marker=document.createComment('original Line 3 disclosure position');
   disclosure.before(marker);
   const summary=disclosure.querySelector('summary');
   const reference=$(disclosure.id==='standaloneGuide'?'qsGuideDetails':'qsBreakdownDetails').querySelector('summary');
   productionDisclosureMoves.push([disclosure,marker,summary.innerHTML]);
   summary.innerHTML=reference.innerHTML;
   disclosure.classList.add('qsDisclosure','qsInfoCard');
   $('save').closest('.card').before(disclosure);
  }
 }
 $('quickSummary').classList.add('qsReset');
 for(const button of $('productionPackUnits').querySelectorAll('button')){
  button.onclick=()=>{$('packUnit').value=button.dataset.unit;calculate();};
 }
 if(hasOperationDrafts(line)){
  layoutLine3(true);
  for(const button of calc.querySelectorAll('[data-mode]')){
   const selected=button.dataset.mode===mode;
   button.classList.toggle('qsOperationActive',selected);
   button.setAttribute('aria-pressed',String(selected));
  }
 }
 translateProductionLayout();
}
function restoreSharedLineCopy(){
 for(const [disclosure,marker,summaryHtml] of productionDisclosureMoves){
  disclosure.querySelector('summary').innerHTML=summaryHtml;
  marker.replaceWith(disclosure);
  disclosure.classList.remove('qsDisclosure','qsInfoCard');
 }
 productionDisclosureMoves.length=0;
 $('quickSummary').classList.remove('qsReset');
 const spanish=prefs.language==='es';
 $('calcId').placeholder='Calculation ID (optional)';
 $('calcId').removeAttribute('aria-label');
 $('packAll').querySelector('h2').textContent=spanish?'Empacar todo — Semilla disponible real':'Pack All — Actual Available Seed';
 $('packAll').querySelector('p').textContent='Enter actual available seed before treatment on Lines 3/4. Samples are reserved before calculating complete bags.';
 $('availableKg').closest('label').firstChild.nodeValue=spanish?'Semilla disponible real (KG)':'Actual Available Seed (KG)';
 $('addSample').textContent=spanish?'+ Agregar muestra personalizada':'+ Add Custom Sample';
 $('quickSummary').lastChild.nodeValue=' Calculator';
 $('regular').options[0].textContent='Auto (5 KG Commercial / 1.5 KG Parent/Basic)';
 $('regular').options[1].textContent='None';
 $('tareUnit').removeAttribute('aria-label');
 $('tare').removeAttribute('aria-describedby');
 $('tare').removeAttribute('aria-invalid');
 $('packUnit').setAttribute('aria-label','Pack unit');
 $('availableKg').placeholder='e.g. 2850';
 $('extraMinus').removeAttribute('aria-label');
 $('extraPlus').removeAttribute('aria-label');
 $('extra').setAttribute('aria-label','Extra EA');
 $('metricKilograms').textContent='KILOGRAMS';
 $('metricPounds').textContent='POUNDS';
}
function translateProductionLayout(){
 if(!hasOperationDrafts(line)||!$('calc').classList.contains('productionLayout'))return;
 const t=productionText,es=prefs.language==='es';
 if(hasOperationDrafts(line)){
  for(const button of $('calc').querySelectorAll('[data-mode]')){
   button.textContent=button.dataset.mode==='treat'?t('Treating Only','Solo tratamiento'):t('Treating & Packing','Tratar y empacar');
  }
  if(!isPackOnly())$('line3OperationLabel').textContent=t('Operation Mode','Modo de operación');
  $('line3SavedHeading').textContent=t('Saved Orders','Órdenes guardadas');
  $('line3SaveNotice').textContent=t('Saved on this device only.','Guardadas únicamente en este dispositivo.');
  $('calc').querySelector('.line3SaveLabel').textContent=t('Order name or number (optional)','Nombre o número de orden (opcional)');
 }
 $('calcId').placeholder=t('Calculation ID (optional)','ID de cálculo (opcional)');
 if(hasOperationDrafts(line)){
  $('calcId').placeholder=t('Calculation ID (optional)','Orden (opcional)');
  $('calcId').removeAttribute('aria-label');
 }else $('calcId').setAttribute('aria-label',t('Calculation ID','ID de cálculo'));
 $('productionResultsTitle').textContent=t('Results','Resultados');
 $('resultHeading').textContent=isPackOnly()?t('TOTAL SEED FOR PACKING','SEMILLA TOTAL PARA EMPACAR'):t('TOTAL SEED TO TREAT','SEMILLA TOTAL PARA TRATAR');
 $('bagHeading').textContent=t('Net Seed / EA','Semilla neta / EA');
 $('fillHeading').textContent=mode==='treat'?t('Seed + Overpack / EA','Semilla + sobreempaque / EA'):t('Fill Target Weight / EA','Peso objetivo de llenado / EA');
 $('secondHeading').textContent=t('Gross Bag Weight / EA','Peso bruto de bolsa / EA');
 $('pcField').firstChild.nodeValue=t('Seed Count (PC)','Conteo de semillas (PC)');
 $('ea').closest('label').firstChild.nodeValue=t('Quantity (EA)','Cantidad (EA)');
 $('packAll').querySelector('h2').textContent=t('Pack All Calculator','Calculadora de empaque total');
 if(isPackOnly())translatePackingInventory();
 else{
  $('packAll').querySelector('p').textContent=t('Enter available seed to estimate how many full bags you can pack.','Ingresa la semilla disponible para calcular cuántas bolsas completas puedes empacar.');
  $('availableKg').closest('label').firstChild.nodeValue=mode==='treat'
   ?t('Available Untreated Seed (KG)','Semilla sin tratar disponible (KG)')
   :t('Available Seed (KG) — Before Chemical','Semilla disponible (KG) — Antes del químico');
 }
 $('addSample').innerHTML=icon('plus')+t(' Add Sample',' Agregar muestra');
 $('quickSummary').lastChild.nodeValue=t(' Quick Calculator',' Calculadora rápida');
 $('tareUnit').setAttribute('aria-label',t('Tare unit','Unidad de tara'));
 $('tare').setAttribute('aria-describedby','productionTareExample productionTareConversion error');
 $('productionTareUnits').setAttribute('aria-label',t('Tare unit','Unidad de tara'));
 renderProductionTare();
 $('packUnit').setAttribute('aria-label',t('Pack unit','Unidad de empaque'));
 $('productionPackUnits').setAttribute('aria-label',t('Pack unit','Unidad de empaque'));
 $('extraMinus').setAttribute('aria-label',t('Decrease Extra EA','Reducir EA adicionales'));
 $('extraPlus').setAttribute('aria-label',t('Increase Extra EA','Aumentar EA adicionales'));
 $('extra').setAttribute('aria-label',t('Extra EA','EA adicionales'));
 $('metricKilograms').textContent=t('KILOGRAMS','KILOGRAMOS');
 $('metricPounds').textContent=t('POUNDS','LIBRAS');
 $('availableKg').placeholder=lastResult?.line===line?t('Example: ','Ejemplo: ')+fmt(lastResult.totalKg,0)+' KG':t('Example: 2,850 KG','Ejemplo: 2,850 KG');
 for(const option of $('crop').options)option.textContent=es?formulaSettingsCropsEs[option.value]:NAMES[option.value];
 for(const option of $('seedType').options)if(!option.hidden)option.textContent=formulaSettingsSeedName(option.value);
 for(const button of $('sampleRows').querySelectorAll('.removeSample'))button.setAttribute('aria-label',t('Remove sample','Eliminar muestra'));
 updateProductionRegularLabel();
 for(const [disclosure] of productionDisclosureMoves){
  const guide=disclosure.id==='standaloneGuide';
  disclosure.querySelector('.qsInfoHeading strong').textContent=guide?t('How Was This Calculated?','¿Cómo se calculó?'):t('Calculation Breakdown','Desglose del cálculo');
  disclosure.querySelector('.qsInfoHeading small').textContent=guide?t('Step-by-step formulas and explanations','Fórmulas y explicaciones paso a paso'):t('Detailed seed and weight calculations','Cálculos detallados de semilla y peso');
 }
}
function translatePackingInventory(){
 const t=productionText,treated=$('condition').value==='treated';
 $('packAll').querySelector('p').textContent=t('Enter available seed in the selected condition to estimate how many full bags you can pack.','Ingresa la semilla disponible en la condición seleccionada para calcular cuántas bolsas completas puedes empacar.');
 $('availableKg').closest('label').firstChild.nodeValue=treated
  ?t('Available Treated Seed (KG)','Semilla tratada disponible (KG)')
  :t('Available Untreated Seed (KG)','Semilla sin tratar disponible (KG)');
}
function renderProductionSaved(records){
 const t=productionText,es=prefs.language==='es';
 const line3=hasOperationDrafts(line);
 $('saved').hidden=line3||$('calc').hidden||!records.length;
 $('saved').querySelector(':scope > p').textContent=quickT(savedDeviceNotice);
 const count=line3?(records.length===1?t('order','orden'):t('orders','órdenes')):t('Saved',records.length===1?'guardado':'guardados');
 $('savedCount').textContent=`${records.length} ${count}`;
 if(line3&&!records.length){
  $('savedList').innerHTML=`<p class="qsExamples">${t('No saved orders yet.','Todavía no hay órdenes guardadas.')}</p>`;
  return;
 }
 $('savedList').innerHTML=records.map(r=>{
  const weight=value=>Number.isFinite(value)?fmt(value,3)+' KG / '+fmt(value*F,2)+' LB':'—';
  const fields=[
   ['Saved',new Date(r.savedAt).toLocaleString(es?'es-US':'en-US')],
   ['Crop',formulaSettingsCropName(r.crop)||'—'],['Seed Type',formulaSettingsSeedName(r.seed)],
   ['Pack Size',r.packSize+' '+r.packUnit],['Order EA',r.orderEa],['PC (Seeds/LB)',r.pc??'—'],
   ['Overpack',r.over==null?'—':r.over+'%'],['Chemical Weight',r.chem==null?'—':r.chem+'%'],
   ['Regular Sample',fmt(r.regular,3)+' KG'],
   ['Custom Samples',r.customSamples?.map(sample=>`${sample.qty} × ${sample.weight} ${sample.unit}`).join('; ')||productionLabel('None')],
   ['Total Samples',weight(r.samples)],['Base KG / EA',weight(r.base)]
  ];
  if(isPackingLine(r.line))fields.splice(3,0,['Seed Condition',productionLabel((r.condition||'treated')==='treated'?'Treated':'Untreated')]);
  if(r.mode==='pack')fields.push(
   ['Extra EA',r.extraEa??0],['Calculated EA',r.calculatedEa??r.orderEa]
  );
  if(isPackingLine(r.line)||r.mode==='pack')fields.push(
   ['Fill Weight / EA',weight(r.netBag??r.bagKg)],['Bag Tare',weight(r.tareKg??0)],
   ['Gross Bag Weight / EA',r.tareKg>0?weight(r.scaleBag):productionLabel('Enter Bag Tare to calculate')]
  );
  const orderDetails=line3?fields.filter(([label])=>{
   if(label==='PC (Seeds/LB)')return r.pc!=null;
   if(r.line==='standalone'&&r.condition==='untreated'&&label==='Chemical Weight')return false;
   return isPackingLine(r.line)||r.mode==='pack'||!['Crop','Chemical Weight'].includes(label);
  }):fields;
  const operation=isPackingLine(r.line)
   ?t('Pack Only','Solo empaque')+' · '+productionLabel((r.condition||'treated')==='treated'?'Treated':'Untreated')
   :r.mode==='pack'?t('Treat & Pack','Tratar y empacar'):t('Treat Only','Solo tratamiento');
  return `<article class="savedItem qsSavedItem"><div class="savedHead"><div class="qsSavedInfo"><strong>${esc(r.label)}</strong><small>${operation} · ${r.orderEa} EA</small></div><div class="right"><strong>${fmt(r.totalKg,0)} KG</strong><div class="muted tiny">${fmt(r.totalLb,2)} LB</div></div></div>
   <details><summary>${t('View Details','Ver detalles')}</summary>${orderDetails.map(([label,value])=>row(productionWeightLabel(label),value)).join('')}</details>
   <div class="qsSavedActions"><button class="secondary load" data-id="${esc(r.id)}">${icon('folder-open')} ${t('Open','Abrir')}</button><button class="qsDeleteOrder delete" data-id="${esc(r.id)}" aria-label="${t('Delete calculation','Eliminar cálculo')}">${icon('trash-2')}</button></div></article>`;
 }).join('');
 $('savedList').querySelectorAll('.load').forEach(button=>button.onclick=()=>{
  const record=saved.find(r=>r.id===button.dataset.id);
  if(record)load(record);
 });
 $('savedList').querySelectorAll('.delete').forEach(button=>button.onclick=async()=>{
  const record=saved.find(r=>r.id===button.dataset.id);
  if(record&&await qsConfirmSavedAction('delete',record.label,true)){
   const updated=saved.filter(r=>r.id!==record.id);
   if(persist(SAVED_KEY,updated)){saved=updated;renderSaved();}
  }
 });
}
function load(r){
 line=r.line;
 openCalc(r.mode,{savedRecord:hasOperationDrafts(r.line)});
 $('crop').value=r.crop;
 $('seedType').value=r.seed;
 $('condition').value=r.condition||'treated';
 $('packSize').value=r.packSize;
 $('packUnit').value=r.packUnit;
 $('pc').value=r.pc??'';
 $('ea').value=r.orderEa;
 $('availableKg').value=r.availableKg??'';
 if(r.line==='1'){
  $('l1OverMode').value='custom';
  $('l1OverCustom').value=r.over;
  $('l1Regular').value=r.regular;
 }
 $('regular').value=r.regularSelection||String(r.regular);
 if(isPackOnly()||r.mode==='pack'){
  const savedTare=fmt(r.tareKg??0,3).replace(/,/g,'');
  $('tare').value=hasOperationDrafts(r.line)&&Number(savedTare)!==Number(r.tareKg??0)?String(r.tareKg):savedTare;
  $('tareUnit').value='KG';
 }
 if(r.mode==='pack'&&(r.line==='3'||r.line==='4')){
  $('extra').value=r.extraEa??0;
  extraManual=true;
 }
 if(r.inputs){
  for(const id of calculationInputIds){
   if($(id)&&typeof r.inputs[id]==='string')$(id).value=r.inputs[id];
  }
  extraManual=r.extraManual===true;
  const tare=$('tare');
  if(!hasOperationDrafts(r.line)&&/^(?:\d+(?:\.\d{0,3})?|\.\d{1,3})$/.test(tare.value))tare.value=Number(tare.value).toFixed(3);
 }
 $('tareUnit').dataset.previous=$('tareUnit').value;
 $('calcId').value=r.label;
 $('sampleRows').innerHTML='';
 (r.customSamples||[]).forEach(sample=>addSample(sample,false));
 if(hasCustomOverpack(r.line))$('productionOverpack').value=r.inputs?.productionOverpack??r.inputs?.uscOverpack??'';
 if(hasOperationDrafts(r.line)){
  tareConversion=r.tareConversion||null;
  if($('productionChemical'))$('productionChemical').value=r.inputs?.productionChemical??'';
  restoreProductionRegular(r.inputs?.regular||r.regularSelection||String(r.regular??'auto'));
  const rateValid=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=100;
  const rates={};
  if(rateValid(r.over))rates.over=r.over;
  if(isPackingLine(r.line)){
   if(rateValid(r.configuredOver))rates.over=r.configuredOver;
   // Build 61 and earlier stored only effective chemical weight. An untreated
   // record's zero cannot establish its historical treated rate.
   if(rateValid(r.configuredChem))rates.chem=r.configuredChem;
   else if((r.condition||'treated')==='treated'&&rateValid(r.chem))rates.chem=r.chem;
  }else if(r.mode==='treat')rates.chem=0;
  else if(rateValid(r.configuredChem))rates.chem=r.configuredChem;
  else if(rateValid(r.chem))rates.chem=r.chem;
  operationHistory={crop:r.crop,seed:r.seed,rates};
 }
 if((r.line==='1'||hasOperationDrafts(r.line)))globalThis.ProdDetails?.restore(r.production);
 calculate();
 if((line==='1'||hasOperationDrafts(line))&&typeof translateUI==='function')translateUI();
 window.scrollTo({top:0,behavior:'smooth'});
}

const formulaSettingsCropsEs={
 normalCorn:'Maíz normal',shrunkenCorn:'Maíz shrunken',peas:'Chícharos',
 beans:'Frijoles',spinach:'Espinaca',other:'Otro'
};
function formulaSettingsCropName(crop){
 return prefs.language==='es'?formulaSettingsCropsEs[crop]:NAMES[crop];
}
function formulaSettingsSeedName(seed){
 if(seed==='commercial')return prefs.language==='es'?'Comercial':'Commercial';
 return prefs.language==='es'?'Básica / Parental':'Parent / Basic';
}
function formulaSettingsLineName(){
 return prefs.language==='es'&&/^\d+$/.test(line)?`Línea ${line}`:lineName(line);
}
function translateFormulaSettings(){
 const spanish=prefs.language==='es',cropSelect=$('settingCrop'),seedSelect=$('settingSeed');
 const c=cropSelect.value,s=seedSelect.value;
 cropSelect.parentElement.firstChild.nodeValue=spanish?'Cultivo':'Crop';
 $('settingChem').parentElement.firstChild.nodeValue=spanish?'Peso del químico (%)':'Chemical Weight %';
 for(const option of cropSelect.options)option.textContent=formulaSettingsCropName(option.value);
 for(const option of seedSelect.options)option.textContent=formulaSettingsSeedName(option.value);
 $('formulaSettingsNotice').textContent=spanish
  ?'La configuración se guarda únicamente en este dispositivo. Los cambios no afectan los cálculos guardados anteriormente.'
  :'Settings are saved on this device only. Changing them will not alter past saved calculations.';
 if(hasOperationDrafts(line)&&!$('settings').hidden){
  $('settingOver').parentElement.firstChild.nodeValue=spanish?'Sobreempaque (%)':'Overpack %';
  $('formulaSettingsNotice').textContent=line==='3'
   ?productionText('Settings apply to this operation on this device. Saved calculations keep their saved rates.','La configuración se aplica a esta operación en este dispositivo. Los cálculos guardados mantienen sus tasas.')
   :line==='4'
    ?productionText('Settings supply the default rates for both USC operations. Saved calculations keep their recorded rates.','La configuración proporciona las tasas predeterminadas de ambas operaciones USC. Los cálculos guardados conservan sus tasas registradas.')
    :line==='standalone'
     ?productionText('Settings supply the default packing rates. Saved calculations keep their recorded rates.','La configuración proporciona las tasas predeterminadas de empaque. Los cálculos guardados conservan sus tasas registradas.')
     :productionText('Settings supply Leg’s default packing rates. Saved calculations keep their recorded rates.','La configuración proporciona las tasas predeterminadas de empaque de Leg. Los cálculos guardados conservan sus tasas registradas.');
 }
 if(!c)return;
 const editing=spanish?'Editando':'Editing';
 const modified=spanish?'Configuración modificada':'Modified Settings';
 $('settingNote').textContent=`${editing} ${formulaSettingsCropName(c)} · ${formulaSettingsSeedName(s)}${(line==='3'?(overrides[formulaOverrideKey(line,c,s)]===undefined?overrides[settingKey(line,c,s)]:overrides[formulaOverrideKey(line,c,s)]):overrides[settingKey(line,c,s)])?' · '+modified:''}`;
}
function settingsFor(){
 const c=$('settingCrop').value,s=$('settingSeed').value,r=configuredRates(line,c,s);
 $('settingOver').value=r.over;
 $('settingChem').value=r.chem;
 $('settingOver').parentElement.firstChild.nodeValue=line==='1'&&prefs.language==='es'?'Sobreempaque (%)':'Overpack %';
 translateFormulaSettings();
}
function openSettings(){settingReturn='calc';show('settings');title('Formula Settings',formulaSettingsLineName());cropOptions($('settingCrop'),CROPS[line]);$('settingCrop').value=mode==='treat'&&hasOperationDrafts(line)?(operationHistory?.crop||CROPS[line][0]):$('crop').value;$('settingSeed').value=$('seedType').value;settingsFor();}
function confirmFormulaSettings(buttonId,message,accept){
 const dialog=$('formulaSettingsConfirm');
 const action=$(buttonId).textContent;
 $('formulaSettingsConfirmTitle').textContent=action;
 $('formulaSettingsConfirmText').textContent=message;
 $('formulaSettingsConfirmCancel').textContent=prefs.language==='es'?'Cancelar':'Cancel';
 $('formulaSettingsConfirmAccept').textContent=action;
 $('formulaSettingsConfirmCancel').onclick=()=>dialog.close();
 $('formulaSettingsConfirmAccept').onclick=()=>{
  dialog.close();
  accept();
 };
 dialog.showModal();
}
function saveSettings(){
 const over=Number($('settingOver').value),chem=Number($('settingChem').value),spanish=prefs.language==='es';
 if($('settingOver').value===''||$('settingChem').value===''||![over,chem].every(v=>Number.isFinite(v)&&v>=0&&v<=100)){
  alert(spanish?'Ingresa porcentajes válidos entre 0 y 100.':'Enter valid percentages between 0 and 100.');
  return;
 }
 const crop=$('settingCrop').value,seed=$('settingSeed').value;
 const target=`${formulaSettingsCropName(crop)} (${spanish||hasOperationDrafts(line)?formulaSettingsSeedName(seed):seed})`;
 const message=spanish
  ?`¿Aplicar ${over}% de sobreempaque y ${chem}% de peso del químico a ${target} en ${formulaSettingsLineName()}?`
  :`Apply Overpack ${over}% and Chemical Weight ${chem}% to ${target} on ${lineName(line)}?`;
 const key=formulaOverrideKey(line,crop,seed);
 confirmFormulaSettings('applySettings',message,()=>{
  overrides[key]={over,chem};
  if(persist(SETTINGS_KEY,overrides))returnFromFormulaSettings();
 });
}
function restoreSettings(){
 const key=formulaOverrideKey(line,$('settingCrop').value,$('settingSeed').value);
 const message=prefs.language==='es'
  ?'¿Restaurar los porcentajes predeterminados para este cultivo y tipo de semilla?'
  :'Restore default percentages for this crop and seed type?';
 confirmFormulaSettings('restoreSettings',message,()=>{
  if(line==='3'&&overrides[settingKey(line,$('settingCrop').value,$('settingSeed').value)])overrides[key]=null;
  else delete overrides[key];
  persist(SETTINGS_KEY,overrides);settingsFor();calculate();
 });
}
function returnFromFormulaSettings(){
 show('calc');
 title(lineName(line),isPackOnly()?'Pack Only':hasOperationDrafts(line)?(mode==='pack'?'Treat & Pack':'Treat Only'):line==='1'?'Treat Only':'Calculator');
 calculate();
}
// Keep the original entered weight when only the displayed unit changes.
function matchingTareConversion(unit=$('tareUnit').value){
 return tareConversion&&tareConversion.displayUnit===unit&&tareConversion.displayValue===$('tare').value&&
  ['LB','KG'].includes(tareConversion.unit)&&validPositive(Number(tareConversion.value))?tareConversion:null;
}
function tareWeightKg(pc){
 const original=hasOperationDrafts(line)?matchingTareConversion():null;
 return original?unitKg(Number(original.value),original.unit,pc):
  unitKg(Number($('tare').value),$('tareUnit').value,pc);
}
function renderProductionTare(){
 const group=$('productionTareUnits');
 if(!group)return;
 const unit=$('tareUnit').value;
 for(const button of group.querySelectorAll('button')){
  const selected=button.dataset.tareUnit===unit;
  button.classList.toggle('qsUnitActive',selected);
  button.setAttribute('aria-pressed',String(selected));
 }
 $('productionTareExample').textContent=unit==='LB'?productionText('Example: 0.250 LB','Ejemplo: 0.250 LB'):
  productionText('Example: 0.100 KG','Ejemplo: 0.100 KG');
 $('productionTareConversion').textContent=matchingTareConversion()
  ?productionText('(rounded for display)','(redondeado para mostrar)'):'';
}
function changeTareUnit(){
 const input=$('tare'),field=$('tareUnit'),prev=field.dataset.previous||'KG',next=field.value;
 const value=Number(input.value);
 if(prev!==next){
  if(hasOperationDrafts(line)){
   const original=matchingTareConversion(prev)||{value:input.value,unit:prev};
   tareConversion=null;
   if(input.value!==''&&validPositive(value)){
    if(original.unit===next)input.value=original.value;
    else{
     const converted=Number(original.value)*(next==='LB'?F:1/F);
     input.value=Number(converted.toFixed(3))>0?converted.toFixed(3):String(Number(converted.toPrecision(4)));
     tareConversion={value:original.value,unit:original.unit,displayValue:input.value,displayUnit:next};
    }
   }
  }else if(Number.isFinite(value)){
   input.value=(prev==='KG'?value*F:value/F).toFixed(3);
  }
 }
 field.dataset.previous=next;
 calculate();
}
function updateRegular(){if($('regular').value==='auto')return;calculate();}

// v2.3 preferences, translation, quick calculator and Pack All
const PREF_KEY='production-calculator-v23-preferences', HISTORY_KEY='production-calculator-v23-history';
const prefDefaults={language:'en',theme:'dark',color:'blue'};
let prefs={...prefDefaults,...read(PREF_KEY,{})},prefReturn='home',quickReturn='home',qValue='0',qFirst=null,qOp=null,qFresh=true,qExpression='',qConverter=false,qHistory=read(HISTORY_KEY,[]),qMiniValue='0',qMiniUnit='LB',qActive='right',qUndo=[];
if(!Array.isArray(qHistory))qHistory=[];
const colorCodes={blue:'#2563eb',red:'#dc2626',green:'#15803d',yellow:'#facc15',pink:'#be185d',gray:'#64748b',black:'#000000'};
function syncPrefChoices(){document.querySelectorAll('[data-theme-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.themeChoice===prefs.theme)));document.querySelectorAll('[data-color-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.colorChoice===prefs.color)));}
document.querySelectorAll('[data-theme-choice]').forEach(b=>b.addEventListener('click',()=>{$('prefTheme').value=b.dataset.themeChoice;$('prefTheme').dispatchEvent(new Event('change'));}));
document.querySelectorAll('[data-color-choice]').forEach(b=>b.addEventListener('click',()=>{$('prefColor').value=b.dataset.colorChoice;$('prefColor').dispatchEvent(new Event('change'));}));
function applyPrefs(){if(prefs.theme==='oled')prefs.theme='dark';if($('standaloneGuide')?.open&&['standalone','1','3','4'].includes(lastResult?.line))renderCalculationGuide();syncPrefChoices();document.documentElement.dataset.theme=prefs.theme;document.documentElement.dataset.quickAccent=prefs.color;document.documentElement.style.setProperty('--accent',colorCodes[prefs.color]||colorCodes.blue);document.documentElement.lang=prefs.language;['Language','Theme','Color'].forEach(k=>{const e=$('pref'+k);if(e)e.value=prefs[k.toLowerCase()]});translateUI();if((line==='1'&&$('l1Regular'))||hasOperationDrafts(line)){calculate();if(!$('calc').hidden)renderSaved();}if($('quickSeed')&&!$('quickSeed').hidden)renderQuickSeed();if($('qsSavedOrders')){qsRenderOrders();const m=$('qsSaveMessage');if(m.dataset.messageEn!==undefined)m.textContent=prefs.language==='es'?m.dataset.messageEs:m.dataset.messageEn;}if($('boxSplit')&&!$('boxSplit').hidden)splitRender();}
const translations={'Custom':'Personalizado','Saved Orders':'Órdenes guardadas','Select Unit':'Seleccionar unidad','Seed + Overpack / EA':'Semilla + sobreempaque / EA','Net Seed / EA':'Semilla neta / EA',
'Production Calculator':'Production Calculator','Choose a production line.':'Selecciona una línea de producción.','Select a Production Line':'Seleccionar línea de producción','Line 1':'Line 1','Line 3':'Línea 3','Line 4':'Línea 4','Treat Only':'Solo tratamiento','Treat / Treat & Pack':'Tratar / Tratar y empacar','Leg':'Leg','Standalone':'Standalone','Pack Only':'Solo empaque','Bulk Line':'Bulk Line','Coming Soon 🚧':'Próximamente 🚧','Choose a mode':'Selecciona un modo','Treat & Pack':'Tratar y empacar','Seed to Treat':'Semilla por tratar','Seed to Treat + Bag Target':'Semilla por tratar + peso por bolsa','Crop Type':'Tipo de cultivo','Seed Type':'Tipo de semilla','Seed Condition':'Condición de semilla','Commercial':'Comercial','Parent / Basic':'Padre / Básica','Treated':'Tratada','Untreated':'Sin tratar','Pack Size':'Tamaño de empaque','Order EA':'EA de orden','Bag Tare Weight':'Tara de bolsa','Samples':'Muestras','Regular Sample':'Muestra regular','Edit ▾':'Editar ▾','Hide ▴':'Ocultar ▴','+ Add Custom Sample':'+ Agregar muestra personalizada','Extra EA':'EA adicionales','Net Seed Weight / EA':'Peso neto de semilla / EA','Gross Bag Weight / EA':'Peso bruto de bolsa / EA','Enter Bag Tare to calculate':'Ingresa la tara de la bolsa para calcular','Finished Bag Target':'Peso final por bolsa','Calculated EA':'EA calculados','Total Seed Required':'Semilla total requerida','Calculation Breakdown':'Desglose del cálculo','KILOGRAMS':'KILOGRAMOS','POUNDS':'LIBRAS','Save':'Guardar','Reset Inputs':'Restablecer datos','Saved Calculations':'Cálculos guardados','Settings':'Configuración','Formula Settings':'Configuración de fórmulas','Quick Calculator':'Calculadora rápida','Quick Seed Calculator':'Calculadora rápida de semillas','Manual seed and bag weight calculation':'Cálculo manual de semilla y peso por bolsa','Pack Size / Unit':'Tamaño / Unidad','Seed Count (PC)':'Conteo de semillas (PC)','Quantity (EA)':'Cantidad (EA)','Overpack %':'Overpack %','Chemical Weight %':'Peso químico %','Samples (KG)':'Muestras (KG)','Enter Order Details':'Ingresar detalles de orden','Select Unit':'Seleccionar unidad','Results':'Resultados','TOTAL SEED REQUIRED':'SEMILLA TOTAL REQUERIDA','Chemical (%)':'Químico (%)','Bag Tare':'Tara de bolsa','Normal Corn':'Maíz normal','Shrunken Corn':'Maíz shrunken','Other / Untreated':'Otro / Sin tratar','Net Seed Weight':'Peso neto de semilla','Fill Weight':'Peso de llenado','Gross Bag Weight':'Peso bruto de bolsa','Seed to Treat (rounded KG)':'Semilla para tratar (KG redondeados)','Calculator + Unit Converter':'Calculadora + conversor de unidades','Converter ON':'Conversor activado','Converter OFF':'Conversor desactivado','Recent History':'Historial reciente','Clear':'Borrar','Close':'Cerrar','Apply Changes':'Aplicar cambios','Restore Defaults':'Restaurar valores','Pack All — Actual Available Seed':'Empacar todo — Semilla disponible real','Actual Available Seed (KG)':'Semilla disponible real (KG)','Calculation Summary':'Resumen del cálculo','Back to Home':'Volver al inicio','No recent calculations.':'Sin cálculos recientes.','Complete Bags':'Bolsas completas','Remaining Seed':'Semilla restante','PO Estimated EA':'EA estimados en PO','Actual EA Difference':'Diferencia de EA reales','Formula Settings':'Configuración de fórmulas',"✦ What's New · v2.5 TEST · Build 1":'✦ Novedades · v2.5 TEST · Build 1'};
Object.assign(translations,{"PO Weight Calculator":"Calculadora de peso del PO","PO Required (KG)":"Peso requerido del PO (KG)","Box Weights (KG)":"Pesos de cajas (KG)","Gross":"Bruto","Tare":"Tara","Net":"Neto","Last Box Allocation":"Distribución de la última caja","+ Add Box":"+ Agregar caja","Gross − Tare = Net":"Bruto − Tara = Neto","Reset this calculation?":"¿Restablecer este cálculo?","All entered box weights and the required PO NET will be cleared.":"Se borrarán los pesos ingresados y el Neto requerido del PO.","Enter the required PO NET and each box Gross / Tare. The last box is split between the PO and Return.":"Ingresa el Neto requerido del PO y los pesos bruto y tara de cada caja. La última caja se divide entre el PO y la devolución.","Gross / Tare · Last Box":"Bruto / Tara · Última caja","Enter the required NET and box weights to see the split.":"Ingresa el peso neto requerido y los pesos de las cajas para ver la distribución.","Reset":"Restablecer","Enter required NET":"Ingresa el peso neto requerido"});
Object.assign(translations,{"Appearance":"Apariencia","Choose how the app looks.":"Elige cómo se ve la aplicación.","Accent Color":"Color de acento","Choose the color of buttons and highlighted panels.":"Elige el color de los botones y paneles destacados."});
Object.assign(translations,{"Enter Order Details":"Ingresar detalles de la orden","Operation Mode":"Modo de operación","Treating Only":"Solo tratamiento","Treating & Packing":"Tratamiento y empaque","Packing Only":"Solo empaque","Select Unit":"Seleccionar unidad","Seed Count (PC)":"Conteo de semillas (PC)","Quantity (EA)":"Cantidad (EA)","Overpack (%)":"Sobreempaque (%)","Chemical (%)":"Químico (%)","Samples (KG)":"Muestras (KG)","Bag Tare (KG)":"Tara de bolsa (KG)","Optional":"Opcional","Results":"Resultados","TOTAL SEED REQUIRED":"SEMILLA TOTAL REQUERIDA","Net Seed / EA":"Semilla neta / EA","Fill Weight / EA":"Peso de llenado / EA","Gross Bag Weight / EA (with tare)":"Peso bruto por bolsa / EA (con tara)","Pack All Calculator":"Calculadora de empaque total","Available Seed (KG) — Before Chemical":"Semilla disponible (KG) — Antes del químico","FULL BAGS POSSIBLE":"BOLSAS COMPLETAS POSIBLES","PO Estimated EA":"EA estimadas del PO","Actual EA Difference":"Diferencia real de EA","Remaining Seed":"Semilla restante","Seed Used for Bags":"Semilla utilizada en bolsas","Total Fill Weight":"Peso total de llenado","Calculation Breakdown":"Desglose del cálculo","📖 How Was This Calculated?":"📖 ¿Cómo se calculó?","Reset this calculation?":"¿Restablecer este cálculo?","All order details and current results will be cleared.":"Se borrarán los detalles de la orden y los resultados actuales.","All order details and current results will be cleared. This action cannot be undone.":"Se borrarán todos los datos de la orden y los resultados actuales. Esta acción no se puede deshacer.","Cancel":"Cancelar","Examples: 2500 seeds/lb":"Ejemplo: 2500 semillas/lb","Examples: 100 bags":"Ejemplo: 100 bolsas","Examples: 1% Commercial · 0.5% Parent":"Ejemplos: 1% comercial · 0.5% parental","Examples: 5 KG, 3 KG, or 0 KG of seed for samples":"Ejemplos: 5 KG, 3 KG o 0 KG de semilla para muestras","Examples: 0.100 KG":"Ejemplo: 0.100 KG","Examples: 100KS, 80KS, 50KS, 25KS, 20KS, 10KS, 500KS - 1MS, 5MS - 25KG, 20KG, 10KG, 1KG - 50LB":"Ejemplos: 100KS, 80KS, 50KS, 25KS, 20KS, 10KS, 500KS - 1MS, 5MS - 25KG, 20KG, 10KG, 1KG - 50LB","Total seed required for the order, including overpack and samples. Excludes chemical weight and bag tare.":"Semilla total de la orden, incluido sobreempaque y muestras. Excluye químico y tara.","Actual seed weight per bag, before overpack and chemical weight.":"Peso real de semilla por bolsa, antes del sobreempaque y químico.","Target fill weight per bag, including overpack and chemical weight. Excludes bag tare.":"Peso objetivo de llenado por bolsa, incluido sobreempaque y químico. Excluye la tara.","Fill weight plus bag tare. Shown only when tare is entered.":"Peso de llenado más tara. Se muestra solo cuando se ingresa la tara.","Samples (KG) are reserved first. Chemical changes finished fill weight, not available seed required.":"Primero se reservan las muestras (KG). El químico modifica el peso final de llenado, no la semilla disponible necesaria.","After samples and full bags":"Después de muestras y bolsas completas","Excludes reserved samples and chemical":"Excluye muestras reservadas y químico","Includes chemical when Chemical (%) is above 0":"Incluye químico cuando Químico (%) es mayor que 0","Treating • Treating & Packing • Packing":"Tratamiento • Tratamiento y empaque • Empaque","Seed to Treat + Fill Weight":"Semilla para tratar + peso de llenado","Manual seed and bag weight calculation":"Cálculo manual de semilla y peso de bolsa","Quick Seed Calculator":"Calculadora rápida de semillas","TOTAL SEED TO TREAT":"SEMILLA TOTAL PARA TRATAR","TOTAL SEED FOR PACKING":"SEMILLA TOTAL PARA EMPACAR","Pack Size":"Tamaño de empaque"});
const originalText=new WeakMap();
Object.assign(translations,{"Home":"Inicio","Reset":"Restablecer","Back":"Volver","History":"Historial","Converter ON":"Conversor activado","Converter OFF":"Conversor desactivado","Unit Converter":"Conversor de unidades","Percent Calculator":"Calculadora de porcentajes","Last Calculation":"Último cálculo","Undo":"Deshacer","CALCULATOR":"CALCULADORA","QUICK CONVERTER":"CONVERSOR RÁPIDO","✓ ACTIVE":"✓ ACTIVA","INPUT":"ENTRADA","RESULT":"RESULTADO","Use →":"Usar →","No calculations yet.":"Aún no hay cálculos.","Tap a result to use it again. Calculations and conversions are saved on this device.":"Toca un resultado para volver a utilizarlo. Los cálculos y conversiones se guardan en este dispositivo.","Standard Units":"Unidades estándar","Category":"Categoría","Length":"Longitud","Weight":"Peso","Volume":"Volumen","Temperature":"Temperatura","Pressure":"Presión","Value":"Valor","From":"De","To":"A","Copy Result":"Copiar resultado","Original Quick Calculator Conversions":"Conversiones originales de la calculadora rápida","Keep the original conversion options available with the main calculator.":"Conserva las opciones originales de conversión en la calculadora principal.","Conversion":"Conversión","Calculation Type":"Tipo de cálculo","Add %":"Agregar %","Subtract %":"Restar %","Find % of Amount":"Calcular % de una cantidad","What %?":"¿Qué porcentaje?","% Change":"Cambio porcentual","Reverse %":"Porcentaje inverso","Amount":"Cantidad","Percentage (%)":"Porcentaje (%)","Part":"Parte","Total":"Total","Original Amount":"Cantidad original","New Amount":"Cantidad nueva","Final Amount":"Cantidad final","Added Percentage (%)":"Porcentaje agregado (%)","Add a percentage of the amount.":"Agrega un porcentaje a la cantidad.","Subtract a percentage of the amount.":"Resta un porcentaje de la cantidad.","Find the percentage of an amount.":"Calcula el porcentaje de una cantidad.","What percentage is the part of the total?":"¿Qué porcentaje del total representa la parte?","Find the percentage change from original to new.":"Calcula el cambio porcentual entre la cantidad original y la nueva.","Find the original amount before the percentage was added.":"Calcula la cantidad original antes de agregar el porcentaje.","Percentage result":"Resultado porcentual","Amount result · same unit as input":"Resultado en la misma unidad de entrada","Enter valid values (denominator must not be zero).":"Ingresa valores válidos (el denominador no puede ser cero).","Use Result →":"Usar resultado →","Amount results use the same unit as your input. Percent results are numeric percentages.":"Los resultados de cantidad conservan la unidad de entrada. Los resultados porcentuales se expresan en porcentajes.","Detailed seed and weight calculations":"Cálculos detallados de semillas y pesos","How Was This Calculated?":"¿Cómo se calculó?","Step-by-step formulas and explanations":"Fórmulas y explicaciones paso a paso","Saved Orders":"Órdenes guardadas","Save this order with a name or order number. Saved on this device only.":"Guarda esta orden con un nombre o número de orden. Solo se guarda en este dispositivo.","Order name or number":"Nombre o número de orden","Save Order":"Guardar orden","No saved orders yet.":"No hay órdenes guardadas."});
function quickT(v){return prefs.language==='es'?(translations[v]||v):v;}
Object.assign(translations,{
 'Line 4 · Treat Only':'Línea 4 · Solo tratamiento','Line 4 · Treat & Pack':'Línea 4 · Tratar y empacar',
 'Line 3 · Treat Only':'Línea 3 · Solo tratamiento','Line 3 · Treat & Pack':'Línea 3 · Tratar y empacar',
 'Choose a calculation mode.':'Selecciona un modo de cálculo.','Weight':'Peso','Add Sample':'Agregar muestra',
 'Bulk Line · Pack Only':'Bulk Line · Solo empaque','Leg · Pack Only':'Leg · Solo empaque','Standalone · Pack Only':'Standalone · Solo empaque','Calculation Formula':'Fórmula de cálculo','Pack unit':'Unidad de empaque'
});
Object.assign(translations,{'Home':'Inicio','Reset':'Restablecer','Line 1 · Treat Only':'Línea 1 · Solo tratamiento','Saved on this browser/device. Not synchronized between devices.':'Guardado únicamente en este dispositivo.'});
function translateReleaseShortcuts(spanish){
 for(const id of ['whatsNewPrefs','whatsNewOpen']){
  $(id).lastChild.nodeValue=spanish?' Novedades · v2.6 TEST · Build 73':" What's New · v2.6 TEST · Build 73";
 }
}
function translateLine1Inputs(spanish){
 $('calcId').placeholder=spanish?'Orden (opcional)':'Calculation ID (optional)';
 $('l1OverCustom').setAttribute('aria-label',spanish?'Sobreempaque (%)':'Custom overpack percentage');
 $('settingOver').parentElement.firstChild.nodeValue=spanish?'Sobreempaque (%)':'Overpack %';
 $('sampleRows').querySelectorAll('.removeSample').forEach(button=>{
  button.setAttribute('aria-label',spanish?'Eliminar muestra':'Remove sample');
 });
}
function translateUI(){globalThis.ProdDetails?.localize(prefs.language);globalThis.QuickNotes?.localize(prefs.language);const spanish=prefs.language==='es';translateReleaseShortcuts(spanish);document.querySelector('#quick [data-key="⌫"]').setAttribute('aria-label',spanish?'Borrar último dígito':'Backspace');$('globalNav').setAttribute('aria-label',spanish?'Navegación':'Navigation');$('brainSecretTrigger').setAttribute('aria-label',spanish?'Versión de la calculadora de producción':'Production Calculator version');if(line==='1'&&$('l1Regular'))translateLine1Inputs(spanish);document.querySelectorAll('[data-l1-en]').forEach(e=>e.textContent=spanish?e.dataset.l1Es:e.dataset.l1En);document.querySelectorAll('button, label, h1, h2, strong, summary, .eyebrow, .pill, small, #preferences .prefVisualGroup h3, #preferences .prefVisualGroup p, #boxSplit .splitHead span, #boxSplit .boxSplitPanel > p, #boxSplit .splitColumns strong').forEach(el=>{if(el.closest('#quickHistory,#packAllOutput,#savedList,#breakdown,[data-l1-en]'))return;for(const node of el.childNodes){if(node.nodeType!==3)continue;if(!originalText.has(node))originalText.set(node,node.nodeValue);const base=originalText.get(node);const trimmed=base.trim();if(!trimmed)continue;const clean=trimmed.replace(/^[←▦⚙️💾]+\s*/u,'');const t=translations[clean];if(t)node.nodeValue=spanish?base.replace(clean,t):base;}});const qs=$('quickSeed');if(qs){qs.querySelectorAll('*').forEach(el=>{if(el.closest('#qsBreakdown,#qsGuide')||el.matches('#qsOperationHelp,#qsChemHelp,#qsTotalHeading,#qsPackAllStatus,#qsPackAllDifferenceMessage,#qsError,#qsPackAllError,#qsTotalCard .qsMeaning'))return;for(const node of el.childNodes){if(node.nodeType!==3)continue;if(!originalText.has(node))originalText.set(node,node.nodeValue);const base=originalText.get(node),trimmed=base.trim();const translated=translations[trimmed];if(translated)node.nodeValue=spanish?base.replace(trimmed,translated):base;}});}document.querySelectorAll('#quick .toolLabel,#quick .quickPanelTitle,#quick .quickActiveMark,#quick .quickFieldLabel,#quick .quickMiniUseLabel,#quick .quickOverlay p:not([id]),#quick .unitAnswer > span:not([id]),#quick button,#quick h2,#quick label,#quick summary,#quickSeed button,#quickSeed h2,#quickSeed h3,#quickSeed summary,#quickSeed .qsExamples,#quickSeed summary *').forEach(el=>{for(const n of el.childNodes){if(n.nodeType!==3)continue;const raw=n.nodeValue,trim=raw.trim();const en=Object.keys(translations).find(k=>k===trim)||Object.keys(translations).find(k=>translations[k]===trim);if(en){n.nodeValue=raw.replace(trim,spanish?translations[en]:en);continue;}const clean=trim.replace(/^[←⌂↶↻↺⟲⚖🌱💾▦]+\s*/u,'');if(translations[clean])n.nodeValue=spanish?raw.replace(clean,translations[clean]):raw;else if(!spanish){const k=Object.keys(translations).find(k=>translations[k]===clean);if(k)n.nodeValue=raw.replace(clean,k);}}});if($('qsOrderName')){$('qsOrderName').placeholder='PO 123456';$('qsSaveLabel').textContent=spanish?'Nombre o número de orden':'Order name or number';$('qsSaveOrder').innerHTML=icon('save')+(spanish?' Guardar':' Save');$('qsSaveLocal').textContent=spanish?'Guardadas únicamente en este dispositivo.':'Saved on this device only.';}const pageTitle=$('title'),pageSubtitle=$('subtitle');for(const el of [pageTitle,pageSubtitle]){if(!el)continue;const current=el.textContent;const english=Object.entries(translations).find(([en,sp])=>sp===current)?.[0]||current;const translated=translations[english];if(translated)el.textContent=spanish?translated:english;}const splitTarget=$('splitTarget');if(splitTarget)splitTarget.placeholder=spanish?'Ingresa el peso neto requerido':'Enter required NET';const splitAdd=$('splitAdd');if(splitAdd)splitAdd.innerHTML=icon('plus')+(spanish?' Agregar caja':' Add Box');document.querySelectorAll('option').forEach(el=>{if(!el.dataset.originalLabel)el.dataset.originalLabel=el.textContent;const t=translations[el.dataset.originalLabel];el.textContent=spanish&&t?t:el.dataset.originalLabel;});translateFormulaSettings();translateProductionLayout();updateSampleToggle();if(!$('bulkCalc').hidden){bulkUpdate();bulkRenderSaved();}}
let quickFloatOrigin=null,quickFloatFocus=null,prefsQuickFloat=null;
function openPrefs(){
 if(!$('preferences').hidden)return;
 $('formulaSettings').hidden=line==='bulk';
 prefsQuickFloat=quickFloatOrigin?{origin:quickFloatOrigin,focus:quickFloatFocus,minimized:$('quickFloatDialog').classList.contains('quickMinimized')}:null;
 prefReturn=quickFloatOrigin||(document.querySelector('#quick:not([hidden])')?'quick':document.querySelector('#quickSeed:not([hidden])')?'quickSeed':document.querySelector('#boxSplit:not([hidden])')?'boxSplit':document.querySelector('#calc:not([hidden])')?'calc':!$('bulkCalc').hidden?'bulkCalc':document.querySelector('#settings:not([hidden])')?'settings':hasOperationDrafts(line)&&!$('modeScreen').hidden?'modeScreen':'home');
 show('preferences');title('Settings','Language, theme and button color');applyPrefs();
}
function closePrefs(){
 show(prefReturn);
 if(prefReturn==='home')home();
 else if(prefReturn==='bulkCalc'){title('Bulk Line','Pack Only');bulkUpdate();}
 else if(prefReturn==='quick')title('Quick Calculator','Calculator + Unit Converter');
 else if(prefReturn==='quickSeed'){title('Quick Seed Calculator','Manual seed and bag weight calculation');renderQuickSeed();}
 else if(prefReturn==='boxSplit'){title(splitT('PO Weight Calculator','Calculadora de peso del PO'),splitT('Gross / Tare / Net','Bruto / Tara / Neto'));splitRender();}
 else if(prefReturn==='modeScreen')title(lineName(line),'Choose a calculation mode.');
 else if(prefReturn==='settings')title('Formula Settings',formulaSettingsLineName());
 else if(line==='1'||hasOperationDrafts(line)){
  title(lineName(line),isPackOnly()?'Pack Only':hasOperationDrafts(line)&&mode==='pack'?'Treat & Pack':'Treat Only');renderSaved();
 }else title(lineName(line),'Calculator');
 if(prefsQuickFloat){
  mountQuickFloat(prefsQuickFloat.origin,prefsQuickFloat.focus);
  if(prefsQuickFloat.minimized)$('quickMinimize').click();
  prefsQuickFloat=null;
 }
}
function mountQuickFloat(from,focus){
 quickFloatOrigin=from;quickFloatFocus=focus;
 const quick=$('quick'),dialog=$('quickFloatDialog');
 dialog.append(quick);quick.hidden=false;
 $('quickMinimize').hidden=false;
 $('quickExit').innerHTML=icon('x');
 $('quickExit').setAttribute('aria-label',productionText('Close calculator','Cerrar calculadora'));
 dialog.show();clampQuickFloat((innerWidth-dialog.offsetWidth)/2,(innerHeight-dialog.offsetHeight-($('globalNav').offsetHeight||0))/2);
}
function openQuick(from){
 $('quickFloatDialog').classList.remove('quickMinimized');$('quickMinimize').hidden=from==='home';$('quickMinimize').innerHTML=icon('minus');$('quickMinimize').setAttribute('aria-expanded','true');$('quickMinimize').setAttribute('aria-label',prefs.language==='es'?'Minimizar':'Minimize');
 qActive='right';qConverter=false;$('percentPanel').hidden=true;quickReturn=from;
 $('quickHistoryPanel').hidden=true;$('unitPanel').hidden=true;$('seedPanel').hidden=true;
 if(from==='home'){show('quick');title('Quick Calculator','Calculator + Unit Converter');}
 else mountQuickFloat(from,document.activeElement);
 renderQuick();translateUI();
 $('quickExit').innerHTML=from==='home'?icon('arrow-left')+(prefs.language==='es'?' Volver':' Back'):icon('x');
 $('quickExit').setAttribute('aria-label',from==='home'?(prefs.language==='es'?'Atrás':'Back'):(prefs.language==='es'?'Cerrar calculadora':'Close calculator'));
 $('quickHomeButton').hidden=from!=='home';
 if(from!=='home')$('quickExit').focus();
}
function closeQuickFloat(){
 $('quickFloatDialog').classList.remove('quickMinimized');$('quickMinimize').hidden=true;
 if(!quickFloatOrigin)return;
 const quick=$('quick'),dialog=$('quickFloatDialog');
 quick.hidden=true;dialog.close();dialog.before(quick);
 quickFloatOrigin=null;$('quickHomeButton').hidden=false;
 if(quickFloatFocus?.isConnected)quickFloatFocus.focus();
}
function backQuick(){if(closeQuickTool())return;if(quickFloatOrigin){closeQuickFloat();return;}if(quickReturn==='home')home();else if(quickReturn==='quickSeed')openQuickSeed();else{show('calc');title(lineName(line),line==='1'?'Treat Only':'Calculator');calculate();}}
$('quickFloatDialog').addEventListener('cancel',e=>{e.preventDefault();closeQuickFloat()});
$('quickMinimize').onclick=()=>{const d=$('quickFloatDialog'),m=d.classList.toggle('quickMinimized'),b=$('quickMinimize');b.innerHTML=icon(m?'layout-grid':'minus');b.setAttribute('aria-expanded',String(!m));b.setAttribute('aria-label',m?(prefs.language==='es'?'Expandir':'Expand'):(prefs.language==='es'?'Minimizar':'Minimize'));const r=d.getBoundingClientRect();clampQuickFloat(r.left,r.top);};
const quickDragHeader=$('quick').querySelector('.quickToolbar');
let quickDrag=null;
function clampQuickFloat(x,y){const d=$('quickFloatDialog');d.style.left=Math.max(0,Math.min(x,innerWidth-d.offsetWidth))+'px';d.style.top=Math.max(0,Math.min(y,innerHeight-d.offsetHeight-($('globalNav').offsetHeight||0)))+'px';}
quickDragHeader.addEventListener('pointerdown',e=>{if(!quickFloatOrigin||e.target.closest('button')||e.button!==0)return;const d=$('quickFloatDialog'),r=d.getBoundingClientRect();quickDrag={id:e.pointerId,x:e.clientX-r.left,y:e.clientY-r.top};quickDragHeader.setPointerCapture(e.pointerId);e.preventDefault()});
quickDragHeader.addEventListener('pointermove',e=>{if(quickDrag?.id===e.pointerId)clampQuickFloat(e.clientX-quickDrag.x,e.clientY-quickDrag.y)});
for(const event of ['pointerup','pointercancel','lostpointercapture'])quickDragHeader.addEventListener(event,()=>{quickDrag=null});
window.addEventListener('resize',()=>{if(quickFloatOrigin){const r=$('quickFloatDialog').getBoundingClientRect();clampQuickFloat(r.left,r.top)}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&quickFloatOrigin){closeQuickFloat();e.preventDefault()}});

const KG_TO_LB=2.2046226218487757;
const convPairs={'kg-lb':['KG','LB',KG_TO_LB],'lb-kg':['LB','KG',1/KG_TO_LB],'g-oz':['g','oz',1/28.349523125],'oz-g':['oz','g',28.349523125],'ml-foz':['mL','fl oz',1/29.5735295625],'foz-ml':['fl oz','mL',29.5735295625],'l-gal':['L','gal',1/3.785411784],'gal-l':['gal','L',3.785411784]};
function quickFmt(x){return Number.isFinite(x)?Number(x.toPrecision(14)).toLocaleString('en-US',{maximumFractionDigits:8}):'Error';}
function quickTwo(x){return Number.isFinite(x)?x.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):'Error';}
function quickInputFmt(s){if(s==='Error')return 'Error';const parts=String(s).split('.');const a=Number(parts[0]||0).toLocaleString('en-US',{maximumFractionDigits:0});return parts.length>1?a+'.'+parts[1]:a;}
function quickMiniConverted(){return Number(qMiniValue)*(qMiniUnit==='LB'?1/KG_TO_LB:KG_TO_LB);}
function quickSnapshot(){return {qValue,qFirst,qOp,qFresh,qExpression,qConverter,qMiniValue,qMiniUnit,qActive,pair:$('converterPair').value,history:JSON.parse(JSON.stringify(qHistory))};}
function quickSaveUndo(){qUndo.push(quickSnapshot());if(qUndo.length>80)qUndo.shift();}
function quickUndoAction(){if(!qUndo.length)return;const s=qUndo.pop();({qValue,qFirst,qOp,qFresh,qExpression,qConverter,qMiniValue,qMiniUnit,qActive}=s);$('converterPair').value=s.pair;qHistory=s.history;persist(HISTORY_KEY,qHistory);renderQuick();}
function quickHistoryAdd(type,expression,value){qHistory.unshift({type,expression,value});qHistory=qHistory.slice(0,200);persist(HISTORY_KEY,qHistory);}
function quickResizeNumbers(){
  // Measure the rendered text, not an estimated Arial width. iOS uses system fonts,
  // and a canvas approximation can leave trailing digits clipped.
  const fit=(id,max,min)=>{
    const el=$(id);
    if(!el||!el.getClientRects().length)return;
    let available=el.clientWidth-6;
    if(id==='quickMiniInput'||id==='quickMiniOutput'){
      const holder=el.parentElement,unit=holder.lastElementChild;
      const gap=parseFloat(getComputedStyle(holder).columnGap)||4;
      available=holder.clientWidth-unit.getBoundingClientRect().width-gap-6;
    }
    if(available<=0)return;
    const range=document.createRange();
    range.selectNodeContents(el);
    const fits=size=>{
      el.style.fontSize=size+'px';
      return range.getBoundingClientRect().width<=available;
    };
    if(fits(max))return;
    if(!fits(min)){el.style.fontSize=min+'px';return;}
    let low=min,high=max;
    for(let i=0;i<11;i++){
      const mid=(low+high)/2;
      if(fits(mid))low=mid;else high=mid;
    }
    el.style.fontSize=(Math.floor(low*10)/10)+'px';
  };
  // Fit the number into the display space left by the expression and conversion.
  const number=$('quickNumber'), panel=$('quickCalcPanel');
  if(number.getClientRects().length){
    const style=getComputedStyle(panel);
    number.style.fontSize='0px';
    const reserved=panel.querySelector('.quickPanelTitle').offsetHeight+number.parentElement.offsetHeight;
    const height=panel.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom)-reserved;
    fit('quickNumber',Math.max(12,Math.min(qConverter?68:92,Math.floor(height/1.05))),12);
  }
  fit('quickMiniInput',24,10);
  fit('quickMiniOutput',24,10);
}

function renderQuick(){
  const pair=convPairs[$('converterPair').value],on=qConverter;
  if(!on)qActive='right';
  $('quickMini').hidden=!on;
  $('quickSecondary').hidden=!on;
  $('quickMini').classList.toggle('quickSelected',on&&qActive==='left');
  $('quickMini').setAttribute('aria-pressed',String(on&&qActive==='left'));
  const spanish=prefs.language==='es';
  $('quickMini').setAttribute('aria-label',spanish?'Seleccionar conversor rápido':'Select Quick Converter');
  $('quickMiniSwap').setAttribute('aria-label',spanish?'Invertir unidades del conversor rápido':'Reverse Quick Converter units');
  $('quickCalcPanel').setAttribute('aria-label',spanish?'Seleccionar calculadora principal':'Select main calculator');
  $('quickFloatDialog').setAttribute('aria-label',quickT('Quick Calculator'));
  $('quickCalcPanel').setAttribute('aria-pressed',String(qActive==='right'));
  $('quickCalcPanel').classList.toggle('quickSelected',qActive==='right');
  $('quickMiniInput').textContent=quickInputFmt(qMiniValue);
  $('quickMiniInputUnit').textContent=qMiniUnit;
  $('quickMiniOutput').textContent=quickTwo(quickMiniConverted());
  $('quickMiniOutputUnit').textContent=qMiniUnit==='LB'?'KG':'LB';
  $('quickNumber').textContent=qExpression.endsWith('=')&&qOp===null&&qFresh&&qValue!=='Error'?quickTwo(Number(qValue)):quickInputFmt(qValue);
  $('quickExpression').textContent=qExpression;
  const live=$('quickLiveResult'),b=Number(qValue);
  const liveValue=qOp&&qFirst!==null&&!qFresh&&qValue!=='Error'?(qOp==='+'?qFirst+b:qOp==='−'?qFirst-b:qOp==='×'?qFirst*b:b===0?NaN:qFirst/b):null;
  live.hidden=liveValue===null||!Number.isFinite(liveValue);live.textContent=live.hidden?'':`= ${quickTwo(liveValue)}`;
  $('converterToggle').querySelector('.toolLabel').textContent=quickT(on?'Converter ON':'Converter OFF');
  $('converterToggle').setAttribute('aria-pressed',String(on));
  $('quickMainSwap').innerHTML=`${pair[0]} → ${pair[1]} ${icon('arrow-left-right')}`;
  $('quickConverted').textContent=on&&qValue!=='Error'?`${quickTwo(Number(qValue)*pair[2])} ${pair[1]}`:'';
  $('quickUndo').disabled=!qUndo.length;
  if(!$('quickHistoryPanel').hidden){
    $('quickHistory').innerHTML=qHistory.length?qHistory.map((x,i)=>`<button type="button" class="historyItem" data-history="${i}"><small>${x.type==='conversion'?(prefs.language==='es'?'CONVERSIÓN':'CONVERSION'):(prefs.language==='es'?'CÁLCULO':'CALCULATION')} · ${esc(x.expression)}</small><strong>${esc(x.type==='conversion'?quickTwo(Number(x.value))+' '+(x.target||''):quickTwo(Number(x.value)))}</strong></button>`).join(''):quickT('No recent calculations.');
    $('quickHistory').querySelectorAll('[data-history]').forEach(btn=>btn.onclick=()=>{const x=qHistory[Number(btn.dataset.history)];quickSaveUndo();qValue=String(x.value);qExpression='';qOp=null;qFirst=null;qFresh=true;qActive='right';if(x.type==='conversion'&&x.target){$('converterPair').value=x.target==='KG'?'kg-lb':'lb-kg'}$('quickHistoryPanel').hidden=true;renderQuick();});
  }
  requestAnimationFrame(quickResizeNumbers);
}
function quickSelect(side){if(side==='left'&&!qConverter)return;qActive=side;renderQuick();}
function quickKey(k){
  const mini=qActive==='left'&&qConverter;
  if(mini){
    if(['+','−','×','÷','='].includes(k))return;
    quickSaveUndo();
    if(k==='AC')qMiniValue='0';
    else if(k==='⌫')qMiniValue=qMiniValue.length<2?'0':qMiniValue.slice(0,-1);
    else if(k==='±')qMiniValue=String(-Number(qMiniValue));
    else if(k==='%')qMiniValue=String(Number(qMiniValue)/100);
    else if(k==='.'){if(!qMiniValue.includes('.'))qMiniValue+='.';}
    else if(/^\d$/.test(k)){qMiniValue=qMiniValue==='0'?k:qMiniValue.replace(/\D/g,'').length<14?qMiniValue+k:qMiniValue;}
    renderQuick();return;
  }
  if(k==='='){if(qOp===null||qFirst===null||qFresh)return;}
  quickSaveUndo();
  if(k==='AC'){qValue='0';qFirst=null;qOp=null;qFresh=true;qExpression='';}
  else if(k==='⌫'){qValue=qValue.length<2||qValue==='Error'?'0':qValue.slice(0,-1);qFresh=false;}
  else if(k==='±'){qValue=String(-Number(qValue));qFresh=false;}
  else if(k==='%'){const value=Number(qValue);qValue=String(qFirst!==null&&['+','−'].includes(qOp)?qFirst*value/100:value/100);qFresh=false;}
  else if(['+','−','×','÷'].includes(k)){
    if(qOp!==null&&qFirst!==null&&!qFresh){quickCalculate(false);}
    qFirst=Number(qValue);qOp=k;qFresh=true;qExpression=`${quickFmt(qFirst)} ${k}`;
  }
  else if(k==='=')quickCalculate(true);
  else if(k==='.'){if(qFresh){qValue='0.';qFresh=false;}else if(!qValue.includes('.'))qValue+='.';}
  else if(/^\d$/.test(k)){qValue=qFresh||qValue==='0'||qValue==='Error'?k:qValue.replace(/\D/g,'').length<14?qValue+k:qValue;qFresh=false;}
  renderQuick();
}
function quickCalculate(record){
  if(qOp===null||qFirst===null||qFresh)return;
  const a=qFirst,b=Number(qValue),op=qOp;
  const r=op==='+'?a+b:op==='−'?a-b:op==='×'?a*b:b===0?NaN:a/b;
  qExpression=`${quickFmt(a)} ${op} ${quickFmt(b)} =`;
  qValue=Number.isFinite(r)?String(Number(r.toPrecision(15))):'Error';
  if(record&&Number.isFinite(r))quickHistoryAdd('calculation',qExpression,Number(qValue));
  qOp=null;qFirst=null;qFresh=true;
}
function quickUseMini(){
  if(!qConverter)return;
  const converted=quickMiniConverted();if(!Number.isFinite(converted))return;
  quickSaveUndo();
  const target=qMiniUnit==='LB'?'KG':'LB';
  quickHistoryAdd('conversion',`${quickInputFmt(qMiniValue)} ${qMiniUnit} →`,converted);
  qHistory[0].target=target;persist(HISTORY_KEY,qHistory);
  qValue=String(Number(converted.toPrecision(15)));
  if(qOp===null)qExpression='';
  qFresh=false;qActive='right';
  $('converterPair').value=target==='KG'?'kg-lb':'lb-kg';
  renderQuick();
}
// Bulk scale targets share the exact weight and sample conversion helpers.
function bulkWeight(value,unit,pc){
 const [num,den]=lineWeight(value,unit==='TL'?'LB':unit,pc);
 return unit==='TL'?[num*1000n,den]:[num,den];
}
function bulkScale([num,den]){
 return (num+den-1n)/den;
}
function bulkPlan({basis,unit,size,pc,poWeight,poUnit,ea,over,chem,samples,distribution}){
 if(basis==='equal'){
  if(distribution===''||!Number.isFinite(Number(distribution))||Number(distribution)<0)return null;
  const inventory=lineDecimal(distribution);
  const usable=lineAdd(inventory,[-samples[0],samples[1]]);
  const [num,den]=usable;
  if(num<=0n)return {inventory,usable,options:[]};
  const max=num*2n/den;
  const center=num/(700n*den);
  const option=count=>{
   const halfKg=num*2n/(den*count);
   return {count,halfKg,remaining:lineAdd(usable,[-count*halfKg,2n])};
  };
  if(max===0n)return {inventory,usable,options:[]};
  const lower=option(center<1n?1n:center);
  const upper=option(center+1n<=max?center+1n:max);
  const distance=value=>value<1400n?1400n-value:value-1400n;
  const recommended=distance(lower.halfKg)<=distance(upper.halfKg)?lower:upper;
  const options=[];
  for(let count=recommended.count-2n;count<=recommended.count+2n;count++){
   if(count>0n&&count<=max)options.push(option(count));
  }
  return {inventory,usable,recommended,options};
 }
 if(!validPositive(Number(size))||(['KS','MS'].includes(unit)&&!validPositive(Number(pc))))return null;
 const net=bulkWeight(size,unit,pc);
 const fill=lineWithRate(lineWithRate(net,over),chem);
 if(fill[0]<=0n)return null;

 let full,partial=[0n,1n];
 if(basis==='total'){
  if(!validPositive(Number(poWeight)))return null;
  const [num,den]=bulkWeight(poWeight,poUnit);
  full=(num*net[1])/(den*net[0]);
  partial=lineAdd([num,den],[-full*net[0],net[1]]);
 }else{
  const count=Number(ea);
  if(!Number.isSafeInteger(count)||count<1)return null;
  full=BigInt(count);
 }
 const partialFill=lineWithRate(lineWithRate(partial,over),chem);
 const totalFill=lineAdd([full*fill[0],fill[1]],partialFill);
 const required=lineAdd(totalFill,samples);
 return {net,fill,full,partial,partialFill,totalFill,required,requiredKg:bulkScale(required)};
}

const BULK_DRAFT_KEY='production-calculator-bulk-draft-v1';
const bulkFields=['bulkPoWeight','bulkDistributionWeight','bulkPc','bulkEa','bulkOver','bulkChem','bulkSamples','bulkAvailable','bulkOrderName'];
const bulkInitial={crop:'peas',type:'export',basis:'total',seed:'commercial',condition:'treated',poUnit:'KG'};
const bulkGroupLabels={
 crop:['Crop Type','Tipo de cultivo'],type:['Order Type','Tipo de orden'],basis:['Order Basis','Base de la orden'],
 seed:['Seed Type','Tipo de semilla'],condition:['Seed Condition','Condición de semilla'],
 unit:['Select Unit','Seleccionar unidad'],poUnit:['Select Unit','Seleccionar unidad'],
 preset:['Standard NET per Tote','Neto estándar por contenedor']
};
const bulkUnits=['KG','LB','TL'];
let bulkChoices={...bulkInitial},bulkTotes={},bulkSelected='',bulkResult=null;

const bulkCorn=()=>['normalCorn','shrunkenCorn'].includes(bulkChoices.crop);
const bulkLegume=()=>['peas','beans'].includes(bulkChoices.crop);
const bulkTreated=()=>bulkChoices.type!=='export'&&bulkChoices.condition==='treated';
const bulkOverPreset=()=>bulkChoices.type==='export'?0:bulkChoices.seed==='parent'?0.5:1;
const bulkToteKey=()=>[bulkChoices.crop,bulkChoices.type,bulkChoices.basis].join('|');
function bulkDefaultsForTote(){
 if(bulkLegume())return bulkChoices.type==='export'?{size:'1000',unit:'KG'}:{size:'2000',unit:'LB'};
 if(bulkChoices.basis==='per'&&(bulkCorn()||bulkChoices.crop==='spinach'))return {size:bulkCorn()?'5':'',unit:'MS'};
 return {size:'',unit:'KG'};
}
function bulkTote(){
 return bulkTotes[bulkToteKey()]||bulkDefaultsForTote();
}
function bulkMountProduction(active){
 const panel=$('productionDetails');
 const anchor=active?$('bulkPackAll'):$('packAll');
 if(panel.nextElementSibling!==anchor)anchor.before(panel);
}
function bulkReadRows(){
 return readSampleRows($('bulkSampleRows'));
}
function bulkSnapshot(){
 return {fields:Object.fromEntries(bulkFields.map(id=>[id,$(id).value])),
  choices:bulkChoices,totes:bulkTotes,selected:bulkSelected,samples:bulkReadRows(),
  production:globalThis.ProdDetails?.snapshot()};
}
function bulkSaveDraft(){
 if($('bulkCalc').hidden)return;
 try{localStorage.setItem(BULK_DRAFT_KEY,JSON.stringify(bulkSnapshot()));}catch{}
}
function bulkAddRow(row={qty:'1',weight:'',unit:'KG'}){
 if($('bulkSampleRows').children.length>=20)return;
 const element=makeSampleRow(row,true,['KG','G','LB','KS','MS']);
 element.querySelector('.removeSample').setAttribute('aria-label',productionText('Remove sample','Eliminar muestra'));
 element.querySelector('.removeSample').onclick=()=>{element.remove();bulkUpdate();};
 element.querySelectorAll('input,select').forEach(control=>control.addEventListener('input',bulkUpdate));
 $('bulkSampleRows').append(element);
}
function bulkRestore(state={}){
 bulkChoices={...bulkInitial,...state.choices};
 bulkTotes=state.totes||{};
 bulkSelected=state.selected||'';
 bulkFields.forEach(id=>{$(id).value=state.fields?.[id]??'';});
 $('bulkSampleRows').replaceChildren();
 $('bulkSamplesBody').hidden=true;
 (state.samples||[]).forEach(bulkAddRow);
 $('bulkSaveMessage').textContent='';
 globalThis.ProdDetails?.restore(state.production);
 bulkUpdate();
 bulkRenderSaved();
}
function openBulk(){
 show('bulkCalc');
 title('Bulk Line','Pack Only');
 globalThis.ProdDetails?.setOperation('packing');
 bulkRestore(read(BULK_DRAFT_KEY,{}));
}
function bulkChoicesUI(){
 const t=productionText, b=bulkChoices;
 const massUnits=bulkUnits.map(unit=>[unit,unit]);
 const choices={
  crop:CROPS.standalone.map(crop=>[crop,formulaSettingsCropName(crop)]),
  type:[['export',t('Export','Exportación')],['domestic',t('Domestic','Nacional')]],
  basis:[['total',t('Total PO weight','Peso total del PO')],['per',t('Specific EA','Cantidad en EA')],
   ...(bulkCorn()?[['equal',t('Equal-weight totes','Contenedores de igual peso')]]:[])],
  seed:[['commercial',formulaSettingsSeedName('commercial')],['parent',formulaSettingsSeedName('parent')]],
  condition:[['treated',t('Treated','Tratada')],['untreated',t('Untreated','Sin tratar')]],
  poUnit:massUnits,unit:massUnits.concat(b.basis==='per'?[['KS','KS'],['MS','MS']]:[]),
  preset:b.type==='export'?[['1000','1,000 KG']]:[['2000','2,000 LB'],['2500','2,500 LB']]
 };
 const tote=bulkTote();
 const presetUnit=b.type==='export'?'KG':'LB';
 const selection={...b,unit:tote.unit,preset:tote.unit===presetUnit?tote.size:''};
 for(const [key,options] of Object.entries(choices)){
  const id='bulkChoice-'+key;
  let group=$(id);
  if(!group){
   group=document.createElement('div');
   group.id=id;
   group.className=['unit','poUnit'].includes(key)?'bulkUnitChoice':'qsOperation bulkChoice';
   ($(key==='unit'?'bulkUnitChoices':key==='poUnit'?'bulkPoUnitChoices':key==='preset'?'bulkPresetChoices':'bulkChoices')).append(group);
  }
  group.hidden=key==='condition'&&b.type==='export'||key==='preset'&&!bulkLegume();
  const label=t(...bulkGroupLabels[key]);
  const units=['unit','poUnit'].includes(key);
  const markup=`<div class="qsUnitTitle" id="${id}-label">${label}</div><div class="${units?'qsUnitButtons':'qsOperationButtons'}" role="group" aria-labelledby="${id}-label">${options.map(([value,caption])=>`<button type="button" class="${units?'qsUnitButton':''}" data-bulk-choice="${key}" data-choice="${value}">${esc(caption)}</button>`).join('')}</div>`;
  if(group.dataset.options!==markup){group.innerHTML=markup;group.dataset.options=markup;}
  for(const button of group.querySelectorAll('button')){
   const selected=selection[key]===button.dataset.choice;
   button.classList.toggle(units?'qsUnitActive':'qsOperationActive',selected);
   button.setAttribute('aria-pressed',String(selected));
  }
 }
 if($('bulkSize').value!==tote.size)$('bulkSize').value=tote.size;
 $('bulkPoFields').hidden=b.basis!=='total';
 $('bulkToteFields').hidden=b.basis==='equal';
 $('bulkDistributionField').hidden=b.basis!=='equal';
 $('bulkEaField').hidden=b.basis!=='per';
 // Equal distribution divides existing physical inventory; allowances are already in that inventory.
 $('bulkOverField').hidden=b.basis==='equal';
 $('bulkChemField').hidden=b.basis==='equal'||!bulkTreated();
 $('bulkPackAll').hidden=b.basis==='equal';
 $('bulkAvailableLabel').textContent=bulkTreated()?t('Available Treated Seed (KG)','Semilla tratada disponible (KG)'):t('Available Untreated Seed (KG)','Semilla sin tratar disponible (KG)');
 const preset=String(bulkOverPreset());
 $('bulkOver').placeholder=preset;
 $('bulkOverHelp').textContent=t('Default: ','Predeterminado: ')+preset+'%'+
  (b.type==='domestic'&&b.seed==='parent'?t(' (provisional)',' (provisional)'):'');
}
const bulkCompact=formatted=>formatted.replace(/(\.\d*?[1-9])0+$|\.0+$/, '$1');
const bulkKg=([num,den])=>bulkCompact(qsFormatRemainingKg(num,den).slice(0,-3))+' KG';
const bulkLb=([num,den])=>bulkCompact(fmt(Number(num)/Number(den)*F,3))+' LB';
function bulkRenderSamples(rows,regular,custom,pc){
 const t=productionText;
 const editor=$('bulkSamplesBody'),toggle=$('bulkSamplesToggle');
 setSampleToggle(toggle,editor,rows);
 const elements=$('bulkSampleRows').children;
 for(const [index,row] of rows.entries()){
  const kg=Number(row.qty)*unitKg(Number(row.weight),row.unit,Number(pc));
  elements[index].querySelector('.l1RowTotal strong').textContent=row.weight!==''&&validPositive(kg)?fmt(kg,3)+' KG':'—';
  elements[index].querySelector('.removeSample').setAttribute('aria-label',t('Remove sample','Eliminar muestra'));
 }
 $('bulkAddSample').disabled=rows.length>=20;
 const total=lineAdd(regular,custom);
 $('bulkSamplesStatus').textContent=custom[0]>0n?bulkKg(custom):t('Optional','Opcional');
 $('bulkSampleTotals').innerHTML=[
  [t('Regular Sample','Muestra regular'),bulkKg(regular)],[t('Additional Samples','Muestras adicionales'),bulkKg(custom)],
  [t('Total Samples','Total de muestras'),bulkKg(total)]
 ].map(([label,value])=>calculationDetailRow(label,value)).join('');
}
function bulkSampleWeights(rows,pc){
 let custom=[0n,1n];
 let invalid=false;
 for(const {weight,qty,unit} of rows){
  if(weight===''&&['','1'].includes(qty))continue;
  if(!validPositive(Number(weight))||!Number.isSafeInteger(Number(qty))||Number(qty)<1||
      (['KS','MS'].includes(unit)&&!validPositive(Number(pc)))){
   invalid=true;
   continue;
  }
  const [num,den]=lineWeight(weight,unit,pc);
  custom=lineAdd(custom,[num*lineQuantity(qty),den]);
 }
 return {custom,invalid};
}
function bulkUpdate(){
 if($('bulkCalc').hidden)return;
 bulkChoicesUI();
 const t=productionText,b=bulkChoices,tote=bulkTote(),rows=bulkReadRows(),pc=$('bulkPc').value;
 const basis=b.basis,equal=basis==='equal';
 const usesPc=basis==='per'&&['KS','MS'].includes(tote.unit)||
  rows.some(row=>row.weight!==''&&['KS','MS'].includes(row.unit));
 $('bulkPcField').hidden=!usesPc;
 const regularRaw=$('bulkSamples').value||'5';
 const validRegular=!$('bulkSamples').validity.badInput&&Number.isFinite(Number(regularRaw))&&Number(regularRaw)>=0;
 const regular=validRegular?lineDecimal(regularRaw):[0n,1n];
 const {custom,invalid}=bulkSampleWeights(rows,pc);
 const samples=lineAdd(regular,custom);
 bulkRenderSamples(rows,regular,custom,pc);
 const over=!equal?$('bulkOver').value||String(bulkOverPreset()):'0';
 const chem=!equal&&bulkTreated()?$('bulkChem').value||'0':'0';
 const invalidRates=!equal&&($('bulkOver').validity.badInput||(bulkTreated()&&$('bulkChem').validity.badInput)||
  ![over,chem].every(value=>Number(value)>=0&&Number(value)<=100));
 const message=t('Enter the order details to calculate.','Ingresa los datos de la orden para calcular.');
 const plan=validRegular&&!invalid&&!invalidRates?bulkPlan({basis,...tote,pc,poWeight:$('bulkPoWeight').value,poUnit:b.poUnit,
  ea:$('bulkEa').value,over,chem,samples,distribution:$('bulkDistributionWeight').value}):null;
 bulkResult=null;
 $('bulkError').hidden=validRegular&&!invalid&&!invalidRates;
 $('bulkError').textContent=$('bulkError').hidden?'':t(
  'Check the sample inputs, PC for KS/MS and percentages from 0 to 100.',
  'Verifica las muestras, el PC para KS/MS y los porcentajes de 0 a 100.');
 $('bulkOutput').innerHTML=`<p class="qsExamples">${message}</p>`;
 $('bulkBreakdown').innerHTML=$('bulkGuide').innerHTML=`<p>${message}</p>`;
 $('bulkAllOutput').replaceChildren();
 if(plan){
  const rendered=equal?bulkRenderDistribution(plan,samples):bulkRenderOrder(plan,{over,chem,regular,custom,samples});
  if(rendered)bulkResult=rendered;
 }
 $('bulkSave').disabled=!bulkResult;
 bulkSaveDraft();
}
function bulkCard(title,weight,poundsFirst=false){
 return `<div class="qsSmallCard"><span>${title}</span><div class="qsSmallNumber">${poundsFirst?bulkLb(weight):bulkKg(weight)}</div><div class="qsLb">${poundsFirst?bulkKg(weight):bulkLb(weight)} ${productionText("(rounded for display)","(redondeado para mostrar)")}</div></div>`;
}
function bulkGuideSteps(steps){
 $('bulkGuide').innerHTML=steps.map(([title,help,math],index)=>
  `<section class="guideStep"><div class="guideStepTitle"><span class="guideNum">${index+1}</span><strong>${esc(title)}</strong></div><p>${esc(help)}</p><div class="guideMath">${esc(math)}</div></section>`).join('');
}
function bulkRenderDistribution(plan,samples){
 const t=productionText;
 if(!plan.options.length){
  $('bulkOutput').innerHTML=`<p class="qsExamples">${t('There is not enough seed for one tote after reserving samples.','No hay suficiente semilla para un contenedor después de reservar las muestras.')}</p>`;
  return null;
 }
 const recommended=plan.recommended;
 const selected=plan.options.find(option=>String(option.count)===bulkSelected)||recommended;
 const {count,halfKg,remaining}=selected;
 const loaded=bulkKg([count*halfKg,2n]);
 const label=t('Equal-weight tote plan','Plan de contenedores de igual peso');
 const summary=`${count} EA × ${bulkKg([halfKg,2n])}`;
 $('bulkOutput').innerHTML=`<div class="qsTotalCard"><strong>${label}</strong><div class="qsTotalNumber">${summary}</div><div class="qsLb">${t('Total Fill Weight','Peso total de llenado')}: ${loaded} · ${t('Remaining Seed','Semilla restante')}: ${bulkKg(remaining)}</div></div>
  <div class="bulkOptions" role="group" aria-label="${t('Tote count alternatives','Alternativas de cantidad de contenedores')}">${plan.options.map(option=>`<button type="button" class="qsReset bulkOption" data-bulk-option="${option.count}" aria-pressed="${option.count===selected.count}"><strong>${option.count} EA × ${bulkKg([option.halfKg,2n])}</strong><span>${t('Total','Total')}: ${bulkKg([option.count*option.halfKg,2n])} · ${t('Remaining Seed','Semilla restante')}: ${bulkKg(option.remaining)}${option.count===recommended.count?' · '+t('Recommended','Recomendada'):''}</span></button>`).join('')}</div>`;
 if(plan.options.length<5)$('bulkOutput').insertAdjacentHTML('beforeend',`<p class="qsExamples">${t('Only feasible counts around the recommendation are shown.','Se muestran las cantidades factibles alrededor de la recomendación.')}</p>`);
 const details=[
  [t('Available Seed','Semilla disponible'),bulkKg(plan.inventory)],[t('Samples Reserved','Muestras reservadas'),bulkKg(samples)],
  [t('Usable Seed','Semilla utilizable'),bulkKg(plan.usable)],[t('Totes and fill weight','Contenedores y peso de llenado'),summary],
  [t('Remaining Seed','Semilla restante'),bulkKg(remaining)]
 ];
 $('bulkBreakdown').innerHTML=details.map(([label,value])=>calculationDetailRow(label,value)).join('');
 bulkGuideSteps([
  [t('Reserve samples','Reservar muestras'),t('Subtract the sample reserve from available inventory.','Resta la reserva de muestras del inventario disponible.'),`${bulkKg(plan.inventory)} − ${bulkKg(samples)} = ${bulkKg(plan.usable)}`],
  [t('Calculate equal fill per tote','Calcular el llenado uniforme por contenedor'),t('Round each fill down to the nearest 0.5 KG. The recommended plan is closest to 700 KG.','Redondea cada llenado hacia abajo al múltiplo de 0.5 KG. El plan recomendado es el más cercano a 700 KG.'),`${bulkKg(plan.usable)} ÷ ${count} → ${bulkKg([halfKg,2n])}`],
  [t('Calculate remaining seed','Calcular la semilla restante'),t('Subtract the weight used for all selected totes.','Resta el peso utilizado en todos los contenedores seleccionados.'),`${bulkKg(plan.usable)} − ${bulkKg([halfKg*count,2n])} = ${bulkKg(remaining)}`]
 ]);
 return {summary,orderEa:String(count)};
}
function bulkRenderOrder(plan,rates){
 const t=productionText;
 const {net,fill,full,partial,partialFill,totalFill,required,requiredKg}=plan;
 const {over,chem,regular,custom,samples}=rates;
 const hasPartial=partial[0]>0n,orderEa=full+(hasPartial?1n:0n),requiredText=bulkKg([requiredKg,1n]);
 const exactText=bulkKg(required), poundsFirst=['LB','TL'].includes(bulkTote().unit);
 const netLabel=t('Net Seed Weight / Tote','Peso neto de semilla / contenedor');
 const fillLabel=t('Target Fill Weight / Tote','Peso objetivo de llenado / contenedor');
 const fullLabel=t('Full Totes','Contenedores completos');
 const partialLabel=t('Partial Tote','Contenedor parcial');
 const totalLabel=t('Total Seed Required','Semilla total requerida');
 const partialWeight=weight=>poundsFirst?bulkLb(weight)+' ('+bulkKg(weight)+' '+t('rounded for display','redondeado para mostrar')+')':bulkKg(weight);
 $('bulkOutput').innerHTML=`<div class="qsTotalCard"><strong>${totalLabel}</strong><div class="qsTotalNumber">${requiredText}</div><div class="qsLb">${bulkLb([requiredKg,1n])} · ${orderEa} EA · ${bulkKg(samples)} ${t('samples included','de muestras incluidas')}</div></div>
  ${full>0n?`<div class="qsSmallCards">${bulkCard(netLabel,net,poundsFirst)}${bulkCard(fillLabel,fill,poundsFirst)}</div>`:''}
  ${calculationDetailRow(fullLabel,full+' EA')}${hasPartial?calculationDetailRow(partialLabel,partialWeight(partial)+' '+t('NET','neto')+' · '+partialWeight(partialFill)+' '+t('fill','llenado')):''}`;
 const details=[
  [t('Overpack','Sobreempaque'),over+'%'],...(bulkTreated()?[[t('Chemical Weight','Peso del químico'),chem+'%']]:[]),
  [fullLabel,full+' EA'],...(full>0n?[[netLabel,bulkKg(net)],[fillLabel,bulkKg(fill)]]:[]),
  ...(hasPartial?[[partialLabel,partialWeight(partial)+' '+t('NET','neto')+' → '+partialWeight(partialFill)+' '+t('fill','llenado')]]:[]),
  [t('Total Fill Weight','Peso total de llenado'),bulkKg(totalFill)],
  [t('Regular Sample','Muestra regular'),bulkKg(regular)],[t('Additional Samples','Muestras adicionales'),bulkKg(custom)],
  [t('Exact requirement before final rounding','Requerimiento exacto antes del redondeo final'),exactText],
  [totalLabel,requiredText]
 ];
 $('bulkBreakdown').innerHTML=details.map(([label,value])=>calculationDetailRow(label,value)).join('');
 const allowances=bulkTreated()?` × (1 + ${chem}%)`:'';
 const fillMath=(base,unrounded)=>`${bulkKg(base)} × (1 + ${over}%)${allowances} = ${bulkKg(unrounded)}`;
 const tote=bulkTote(),pc=$('bulkPc').value;
 const toKg=(amount,unit)=>{
  if(unit==='KG')return amount+' KG';
  if(unit==='TL')return `${amount} TL × 1,000 ÷ ${F} = ${bulkKg(bulkWeight(amount,unit,pc))}`;
  if(unit==='KS'||unit==='MS')return `${amount} ${unit} × ${unit==='KS'?'1,000':'1,000,000'} ÷ ${pc} PC ÷ ${F} = ${bulkKg(bulkWeight(amount,unit,pc))}`;
  return `${amount} LB ÷ ${F} = ${bulkKg(bulkWeight(amount,unit,pc))}`;
 };
 const orderBasis=bulkChoices.basis==='total'
  ?`${toKg($('bulkPoWeight').value,bulkChoices.poUnit)} · ${full} EA ${t('full','completos')}${hasPartial?' + '+bulkKg(partial)+' '+t('partial','parcial'):''}`
  :`${tote.size} ${tote.unit} × ${orderEa} EA = ${bulkCompact(fmt(Number(tote.size)*Number(orderEa),3))} ${tote.unit}`;
 bulkGuideSteps([
  [t('Convert the net tote weight','Convertir el peso neto por contenedor'),t('Use kilograms for the scale target.','Usa kilogramos para el objetivo de la báscula.'),toKg(tote.size,tote.unit)+' / EA'],
  [t('Determine the order quantities','Determinar las cantidades de la orden'),t('Use the entered EA or calculate full and partial totes from the total PO weight.','Usa la cantidad en EA ingresada o calcula los contenedores completos y parciales a partir del peso total del PO.'),orderBasis],
  [t('Calculate fill targets','Calcular los objetivos de llenado'),t('Apply the order rates at full precision (displayed weights may be rounded).','Aplica los porcentajes de la orden con precisión completa (los pesos mostrados pueden estar redondeados).'),
   [full>0n?fillMath(net,fill):'',hasPartial?fillMath(partial,partialFill):''].filter(Boolean).join('\n')],
  [t('Add the sample reserve','Agregar la reserva de muestras'),t('Add samples once, then round up the final requirement to whole KG.','Suma las muestras una sola vez y redondea hacia arriba el requerimiento final a KG enteros.'),`${bulkKg(totalFill)} + ${bulkKg(samples)} = ${exactText} → ${requiredText}`]
 ]);
 bulkRenderPackAll(plan,samples,poundsFirst);
 return {summary:requiredText,orderEa:String(orderEa)};
}
function bulkRenderPackAll(plan,samples,poundsFirst){
 const raw=$('bulkAvailable').value;
 if(raw==='')return;
 const t=productionText,out=$('bulkAllOutput');
 if(!Number.isFinite(Number(raw))||Number(raw)<0){
  out.textContent=t('Enter a valid available weight.','Ingresa un peso disponible válido.');return;
 }
 const {fill,full,partialFill,required}=plan;
 const inventory=lineDecimal(raw),usable=lineAdd(inventory,[-samples[0],samples[1]]);
 const hasPartial=partialFill[0]>0n;
 const quotient=usable[0]>0n?[usable[0]*fill[1],usable[1]*fill[0]]:[0n,1n];
 const count=quotient[0]/quotient[1],used=[count*fill[0],fill[1]];
 const remaining=usable[0]>0n?lineAdd(usable,[-used[0],used[1]]):[0n,1n];
 const balance=lineAdd(inventory,[-required[0],required[1]]);
 const afterPoFull=lineAdd(usable,[-full*fill[0],fill[1]]);
 const allocated=count<full||afterPoFull[0]<=0n?[0n,1n]:
  lineAdd(afterPoFull,[-partialFill[0],partialFill[1]])[0]>=0n?partialFill:afterPoFull;
 const formula=usable[0]>=0n?packFormula({available:inventory,reserve:samples,usable,perBag:fill,quotient},count,t,{fullLabel:t('Full totes','Contenedores completos'),compact:true}):'';
 const row=calculationDetailRow;
 const reported=usable[0]<0n?[0n,1n]:usable;
 const completed=count<full?count:full;
 out.innerHTML=`<div class="qsPackAllHero"><strong>${t('FULL TOTES POSSIBLE','CONTENEDORES COMPLETOS POSIBLES')}</strong><div class="qsPackAllEa">${count} EA</div>${formula}</div>
 ${row(t('Inventory condition','Condición del inventario'),bulkTreated()?t('Treated','Tratada'):t('Untreated','Sin tratar'))}
 ${row(t('Available inventory','Inventario disponible'),bulkKg(inventory))}
 ${row(t('Samples reserved','Muestras reservadas'),bulkKg(samples))}
 ${row(t('Usable inventory','Inventario utilizable'),bulkKg(reported))}
 <div class="qsSmallCards">${bulkCard(t('Target fill per tote','Llenado objetivo por contenedor'),fill,poundsFirst)}${bulkCard(t('Total fill for full totes','Llenado de contenedores completos'),used)}</div>
 ${row(t('Seed remaining after possible full totes','Semilla restante tras los completos posibles'),bulkKg(remaining))}
 ${row(t('PO full totes required','Contenedores completos requeridos por el PO'),full+' EA')}
 ${row(t('PO full totes that can be completed','Contenedores completos del PO que pueden llenarse'),completed+' EA')}
 ${row(t('Full-tote capacity difference','Diferencia de capacidad en completos'),(count-full>0n?'+':'')+(count-full)+' EA')}
 ${hasPartial?row(t('Required PO partial fill','Llenado parcial requerido por el PO'),poundsFirst?bulkLb(partialFill):bulkKg(partialFill))+
 row(t('Allocated to the required PO partial','Asignado al parcial requerido del PO'),bulkKg(allocated)+' / '+bulkKg(partialFill)):''}
 ${remaining[0]>0n&&allocated[0]===0n?row(t('Possible partial (information only)','Posible parcial (solo informativo)'),bulkKg(remaining)):''}
 ${row(balance[0]<0n?t('Inventory shortfall for the PO','Faltante de inventario para el PO'):t('Seed left after completing the PO','Semilla sobrante al completar el PO'),bulkKg([balance[0]<0n?-balance[0]:balance[0],balance[1]]))}
 <p class="qsExamples">${usable[0]<0n?t('Available seed is less than the sample reserve.','La semilla disponible es menor que la reserva de muestras.'):balance[0]<0n?t('Insufficient stock for this order.','No hay suficiente semilla para esta orden.'):t('Enough stock for this order.','Hay suficiente semilla para esta orden.')}</p>`;
}
function bulkRenderSaved(){
 const t=productionText,records=saved.filter(item=>item.line==='bulk');
 $('bulkSavedCount').textContent=records.length+' '+(records.length===1?t('order','orden'):t('orders','órdenes'));
 $('bulkSavedOrders').innerHTML=records.length?records.map(item=>`<article class="qsSavedItem">
  <div class="qsSavedInfo"><strong>${esc(item.label)}</strong><small>${esc(item.summary??(item.totalKg==null?'':fmt(item.totalKg,3)+' KG'))}</small></div>
  <div class="qsSavedActions"><button type="button" class="secondary" data-bulk-open="${esc(item.id)}">${icon('folder-open')} ${t('Open','Abrir')}</button>
  <button type="button" class="qsDeleteOrder" data-bulk-delete="${esc(item.id)}" aria-label="${t('Delete order','Eliminar orden')}">${icon('trash-2')}</button></div></article>`).join('')
  :`<p class="qsExamples">${t('No saved orders yet.','Todavía no hay órdenes guardadas.')}</p>`;
}
async function bulkSaveOrder(){
 if(!bulkResult)return;
 const t=productionText,requested=$('bulkOrderName').value.trim();
 const records=saved.filter(item=>item.line==='bulk');
 const names=new Set(records.map(item=>item.label.toLowerCase()));
 let sequence=records.length+1,name=requested||t('Order ','Orden ')+sequence;
 while(!requested&&names.has(name.toLowerCase()))name=t('Order ','Orden ')+ ++sequence;
 const existing=records.find(item=>item.label.toLowerCase()===name.toLowerCase());
 if(existing&&!await qsConfirmSavedAction('replace',existing.label))return;
 const record={id:existing?.id||crypto.randomUUID(),line:'bulk',label:name,savedAt:new Date().toISOString(),...bulkResult,bulk:bulkSnapshot()};
 const updated=[record,...saved.filter(item=>item.id!==record.id)];
 if(persist(SAVED_KEY,updated)){
  saved=updated;
  $('bulkOrderName').value=name;
  $('bulkSaveMessage').textContent=t('Order saved on this device.','Orden guardada en este dispositivo.');
  bulkSaveDraft();
  bulkRenderSaved();
 }
}
function bulkOpenSaved(record){
 if(record.bulk){bulkRestore(record.bulk);return;}
 // Earlier builds had no Bulk save panel. Keep any imported production-style records readable.
 const basis=record.inputs?.bulkBasis||'per';
 const type=record.inputs?.bulkOrderType||'domestic';
 const crop=record.crop||bulkInitial.crop;
 const totes={[[crop,type,basis].join('|')]:{size:String(record.packSize??''),unit:record.packUnit||'KG'}};
 bulkRestore({choices:{crop,type,basis,condition:record.condition||'untreated',seed:record.seed||'commercial'},
  fields:{bulkPc:record.pc,bulkEa:record.orderEa,bulkOver:record.over,bulkChem:record.chem,bulkSamples:record.regular,
   bulkAvailable:record.availableKg,bulkOrderName:record.label},totes,samples:record.customSamples,production:record.production});
}
function bulkCloseSamples(){
 const rows=bulkReadRows();
 [...$('bulkSampleRows').children].forEach((element,index)=>{
  if(rows[index].weight===''&&['','1'].includes(rows[index].qty))element.remove();
 });
 $('bulkSamplesBody').hidden=true;bulkUpdate();
}
$('bulkCalc').addEventListener('click',async event=>{
 const button=event.target.closest('button');
 if(!button)return;
 const {bulkChoice:key,choice:value,bulkOption,bulkOpen,bulkDelete}=button.dataset;
 if(key){
  if(key==='unit'||key==='preset'){
   const update=key==='unit'?{unit:value}:{size:value,unit:bulkChoices.type==='export'?'KG':'LB'};
   bulkTotes[bulkToteKey()]={...bulkTote(),...update};
  }else{
   bulkChoices[key]=value;
   if(bulkChoices.basis==='equal'&&!bulkCorn())bulkChoices.basis='total';
  }
  bulkSelected='';bulkUpdate();
 }else if(bulkOption){
  bulkSelected=bulkOption;bulkUpdate();
  $('bulkOutput').querySelector(`[data-bulk-option="${bulkOption}"]`)?.focus();
 }else if(bulkOpen){
  const record=saved.find(item=>item.id===bulkOpen&&item.line==='bulk');
  if(record){bulkOpenSaved(record);$('bulkOrderName').value=record.label;bulkSaveDraft();window.scrollTo(0,0);}
 }else if(bulkDelete){
  const record=saved.find(item=>item.id===bulkDelete&&item.line==='bulk');
  if(record&&await qsConfirmSavedAction('delete',record.label)){
   const updated=saved.filter(item=>item.id!==bulkDelete);
   if(persist(SAVED_KEY,updated)){saved=updated;bulkRenderSaved();}
  }
 }
});
$('bulkSize').addEventListener('input',()=>{bulkTotes[bulkToteKey()]={...bulkTote(),size:$('bulkSize').value};bulkUpdate();});
bulkFields.filter(id=>id!=='bulkOrderName').forEach(id=>$(id).addEventListener('input',bulkUpdate));
$('bulkOrderName').addEventListener('input',bulkSaveDraft);
$('bulkSamplesToggle').onclick=()=>{
 if(!$('bulkSamplesBody').hidden){bulkCloseSamples();return;}
 $('bulkSamplesBody').hidden=false;
 if(!$('bulkSampleRows').children.length)bulkAddRow();
 bulkUpdate();translateUI();
};
$('bulkAddSample').onclick=()=>{bulkAddRow();bulkUpdate();translateUI();};
$('bulkSamplesDone').onclick=bulkCloseSamples;
$('bulkReset').onclick=()=>openResetConfirmation('bulk');
$('bulkSave').onclick=bulkSaveOrder;
function packFormula({available,reserve,usable,perBag,quotient},count,t,{fullLabel=t('Full bags','Bolsas completas'),compact=false}={}){
 const [numerator,denominator]=quotient,full=BigInt(count),next=full+1n;
 const weights=[available,reserve,usable,perBag];
 const grams=weights.map(weight=>packFormulaRound(weight,1000n));
 const hundredths=packFormulaRound(quotient,100n);
 const displayedFloor=grams[3]===0n?null:grams[2]/grams[3];
 const crossesBoundary=numerator<next*denominator&&
  (hundredths===next*100n||(displayedFloor!==null&&displayedFloor>full));
 const needsPrecision=crossesBoundary||displayedFloor!==full||grams[0]-grams[1]!==grams[2];
 const weightText=(value,places)=>compact?bulkCompact(packFormulaDecimal(value,places)):packFormulaDecimal(value,places);
 const [availableKg,reserveKg,usableKg,bagKg]=weights.map((weight,i)=>
  needsPrecision?packFormulaExactWeight(weight):weightText(grams[i],3));
 const precisionNote=!needsPrecision&&weights.some(([num,den],i)=>num*1000n!==grams[i]*den)
  ?`<div>${t('(weights rounded for display)','(pesos redondeados para mostrar)')}</div>`:'';
 const subtraction=`<div>${availableKg} KG − ${reserveKg} KG ${t('Samples','Muestras')} = ${usableKg} KG</div>`;
 const bags=full.toLocaleString('en-US')+' EA';
 const explanation=crossesBoundary
  ?`<div>${usableKg} KG ÷ ${bagKg} KG</div><div>${t('Less than','Menos de')} ${next.toLocaleString('en-US')} EA</div><div>${fullLabel}: ${bags}</div>`
  :`<div>${usableKg} KG ÷ ${bagKg} KG/EA = ${weightText(hundredths,2)} EA${hundredths*denominator===numerator*100n?'':' '+t('(rounded for display)','(redondeado para mostrar)')}</div><div>${t('Round down','Redondear hacia abajo')} = ${bags}</div>`;
 return `<div class="l1FormulaBox packFormula"><strong>${t('Calculation Formula','Fórmula de cálculo')}</strong>${subtraction}${explanation}${precisionNote}</div>`;
}
function packAllDifferenceText(difference,t){
 const count=Number(difference);
 if(count===1)return t('Extra bag possible','Bolsa adicional posible');
 if(count===-1)return t('Bag short of order','Bolsa faltante de la orden');
 if(count>0)return t('Extra bags possible','Bolsas adicionales posibles');
 if(count<0)return t('Bags short of order','Bolsas faltantes de la orden');
 return t('Exact order quantity','Cantidad exacta de la orden');
}
function packFormulaRound([numerator,denominator],scale){
 return (numerator*scale*2n+denominator)/(denominator*2n);
}
function packFormulaDecimal(scaled,places){
 const scale=10n**BigInt(places);
 return (scaled/scale).toLocaleString('en-US')+'.'+String(scaled%scale).padStart(places,'0');
}
function packFormulaExactWeight([numerator,denominator]){
 if(numerator*1000n%denominator===0n)return packFormulaDecimal(numerator*1000n/denominator,3);
 const digits=String(denominator);
 // The bit length bounds the decimal places needed when the reduced denominator is a product of twos and fives.
 const places=/^10*$/.test(digits)?digits.length-1:denominator.toString(2).length;
 const scale=10n**BigInt(places);
 const scaled=numerator*scale;
 if(scaled%denominator===0n){
  const value=scaled/denominator;
  const decimal=(value/scale).toLocaleString('en-US');
  const fraction=String(value%scale).padStart(places,'0').replace(/0+$/,'').padEnd(3,'0');
  return decimal+'.'+fraction;
 }
 // A repeating decimal is shown as an exact fraction so the displayed division stays consistent.
 let a=numerator,b=denominator;
 while(b!==0n)[a,b]=[b,a%b];
 return `(${(numerator/a).toLocaleString('en-US')} / ${(denominator/a).toLocaleString('en-US')})`;
}
function renderLinePackAll(){const es=(line==='1'||hasOperationDrafts(line))&&prefs.language==='es',t=(en,sp)=>es?sp:en;const supported=line==='1'||hasOperationDrafts(line)||isPackOnly();$('packAll').hidden=!supported;if(!supported||!lastResult){$('packAll').hidden=line!=='1';return;}if(line==='1'||hasOperationDrafts(line))$('availableKg').placeholder=t('Example: ','Ejemplo: ')+fmt(lastResult.totalKg,0)+' KG';if(line==='1')saveLineDraft();const raw=$('availableKg').value,out=$('packAllOutput');if(raw===''){out.textContent=line==='1'||hasOperationDrafts(line)?'':t('Enter available KG to calculate EA equivalents.','Ingresa los KG disponibles para calcular EA equivalentes.');return;}const available=Number(raw),r=lastResult;if(!Number.isFinite(available)||available<0){out.textContent=t('Enter a valid KG amount.','Ingresa una cantidad válida en KG.');return;}const reserve=r.samples;
if(!linePackFractions){out.textContent=t('Complete the order inputs first.','Completa los detalles de la orden para calcular el empaque total.');return;}
const [bagNum,bagDen]=linePackFractions.perBag;
const [availableNum,availableDen]=lineDecimal(raw);
const [sampleNum,sampleDen]=linePackFractions.samples;
const [usableNum,usableDen]=lineAdd([availableNum,availableDen],[-sampleNum,sampleDen]);
if(usableNum<0n){out.innerHTML=`<p class="error">${t('Not enough available seed for samples','Semilla insuficiente para muestras')}: ${fmt(available,3)} KG ${t('available','disponibles')}, ${fmt(reserve,3)} KG ${t('reserved','reservados')}.</p>`;return;}if(bagNum<=0n){out.textContent=t('Complete the order inputs first.','Completa los detalles de la orden para calcular el empaque total.');return;}
const quotientNum=usableNum*bagDen,quotientDen=usableDen*bagNum;
const ea=quotientNum/quotientDen;
const remaining=qsFormatRemainingKg(quotientNum%quotientDen,usableDen*bagDen);
const difference=ea-linePackFractions.orderEa;
if(line==='1'||hasOperationDrafts(line)){
 const packing=mode==='pack'||isPackOnly();
 const used=qsFormatRemainingKg(ea*bagNum,bagDen);
 // Packing-only orders count inventory on the selected fill basis. Treat & Pack starts with pre-treatment inventory.
 const [fillNum,fillDen]=linePackFractions.fill;
 const fill=qsFormatRemainingKg(ea*fillNum,fillDen);
 const mini=(label,value,note='')=>`<div class="qsPackAllMini"><span>${label}</span><strong>${value}</strong>${note?`<small>${note}</small>`:''}</div>`;
 const status=r.line==='standalone'
  ?r.condition==='treated'?t('Treated seed','Semilla tratada'):t('Untreated seed','Semilla sin tratar')
  :r.line==='leg'&&r.condition==='treated'?t('Treated seed','Semilla tratada'):t('Seed before chemical','Semilla antes del químico');
 const formula=packFormula({
  available:[availableNum,availableDen],reserve:[sampleNum,sampleDen],
  usable:[usableNum,usableDen],perBag:[bagNum,bagDen],quotient:[quotientNum,quotientDen]
 },ea,t);
 out.innerHTML=`
  <p class="qsPackAllIntro">${t('Samples are reserved first.','Las muestras se reservan primero.')}</p>
  <div class="qsPackAllOutputs">
   <div class="qsPackAllHero"><span>${t('FULL BAGS POSSIBLE','BOLSAS COMPLETAS POSIBLES')}</span><div class="qsPackAllEa">${ea.toLocaleString('en-US')} EA</div><span class="qsPackAllStatus">${status}</span>${formula}</div>
   ${mini(t('PO Estimated EA','EA estimadas del PO'),linePackFractions.orderEa.toLocaleString('en-US')+' EA')}
   ${mini(t('Actual EA Difference','Diferencia real de EA'),(difference>0?'+':'')+difference.toLocaleString('en-US')+' EA',packAllDifferenceText(difference,t))}
   ${mini(t('Remaining Seed','Semilla restante'),remaining,t('After samples and full bags','Después de muestras y bolsas completas'))}
   ${!packing||used!==fill?mini(t('Seed Used for Bags','Semilla utilizada en bolsas'),used,t('Excludes reserved samples','Excluye las muestras reservadas')):''}
   ${packing?mini(t('Total Fill Weight','Peso total de llenado'),fill,t('Excludes samples and bag tare','No incluye muestras ni tara')):''}
   ${mini(t('Reserved Samples','Muestras reservadas'),fmt(reserve,3)+' KG')}
  </div>`;
 return;}const unitLabel=r.line==='1'?t('EA equivalents','EA equivalentes'):t('Complete Bags','Bolsas completas');out.innerHTML=`<div class="detailrow"><span>${t(hasOperationDrafts(line)?'Order EA':'PO Estimated EA',hasOperationDrafts(line)?'Cantidad (EA)':'EA estimados de PO')}</span><strong>${linePackFractions.orderEa}</strong></div><div class="detailrow"><span>${t('Samples Reserved','Muestras reservadas')}</span><strong>${fmt(reserve,3)} KG</strong></div><div class="detailrow"><span>${unitLabel}</span><strong>${ea} EA</strong></div><div class="detailrow"><span>${t('Remaining Seed','Semilla restante')}</span><strong>${remaining}</strong></div><div class="detailrow"><span>${t('Actual EA Difference','Diferencia de EA')}</span><strong>${difference>0?'+':''}${difference} EA</strong></div>`;

}
$('quickHome').onclick=()=>openQuick('home');$('quickSummary').onclick=()=>openQuick('calc');$('bulkQuickShortcut').onclick=()=>openQuick('bulkCalc');
$('converterToggle').onclick=()=>{quickSaveUndo();qConverter=!qConverter;if(!qConverter)qActive='right';renderQuick()};
$('converterPair').onchange=renderQuick;
$('quickUndo').onclick=quickUndoAction;
$('quickMiniUse').onclick=quickUseMini;
$('quickMiniSwap').onclick=()=>{quickSaveUndo();qMiniUnit=qMiniUnit==='LB'?'KG':'LB';qActive='left';renderQuick()};
$('quickMainSwap').onclick=()=>{quickSaveUndo();$('converterPair').value=$('converterPair').value==='kg-lb'?'lb-kg':'kg-lb';qActive='right';renderQuick()};
for(const [id,side] of [['quickMini','left'],['quickCalcPanel','right']]){
  $(id).addEventListener('click',event=>{if(!event.target.closest('button'))quickSelect(side)});
  $(id).addEventListener('keydown',event=>{if((event.key==='Enter'||event.key===' ')&&event.target===$(id)){event.preventDefault();quickSelect(side)}});
}
window.addEventListener('resize',()=>requestAnimationFrame(quickResizeNumbers));
if('ResizeObserver' in window){const quickSizeObserver=new ResizeObserver(()=>{if(!$('quick').hidden)requestAnimationFrame(quickResizeNumbers)});quickSizeObserver.observe($('quickCalcPanel'));quickSizeObserver.observe($('quickMini'));}
// Handle touch on contact, avoiding Safari double-tap zoom and delayed synthesized clicks.
// Keep normal click for mouse, trackpad, and keyboard accessibility.
document.querySelectorAll('#quick .quickKeys [data-key]').forEach(b=>{
  let lastTouch=0;
  b.addEventListener('touchstart',event=>{
    if(event.touches.length!==1)return;
    event.preventDefault();
    lastTouch=Date.now();
    quickKey(b.dataset.key);
  },{passive:false});
  b.addEventListener('click',event=>{
    if(Date.now()-lastTouch<750){event.preventDefault();return;}
    quickKey(b.dataset.key);
  });
});$('clearHistory').onclick=()=>{if(!confirm(prefs.language==='es'?'¿Borrar todo el historial de la calculadora?':'Clear all calculator history?'))return;quickSaveUndo();qHistory=[];persist(HISTORY_KEY,qHistory);renderQuick()};$('availableKg').addEventListener('input',()=>{saveLineDraft();saveOperationDraft();renderLinePackAll()});$('settingsBtn').onclick=openPrefs;$('prefsBack').onclick=closePrefs;$('formulaSettings').onclick=()=>{if(!line||(hasOperationDrafts(line)&&prefReturn==='modeScreen')){alert(prefs.language==='es'?'Abre una línea para editar sus fórmulas.':'Open a line to edit its formulas.');return;}openSettings();};['Language','Theme','Color'].forEach(k=>$('pref'+k).addEventListener('change',()=>{prefs[k.toLowerCase()]=$('pref'+k).value;persist(PREF_KEY,prefs);applyPrefs()}));applyPrefs();

// Full-screen calculator tools, persistent history, and additional unit conversions.
const unitGroups={
 length:{units:['in','cm','mm','ft','m'],factors:{in:0.0254,cm:0.01,mm:0.001,ft:0.3048,m:1}},
 weight:{units:['lb','kg','oz','g'],factors:{lb:0.45359237,kg:1,oz:0.028349523125,g:0.001}},
 volume:{units:['fl oz (US)','mL','L','gal (US)'],factors:{'fl oz (US)':0.0295735295625,mL:0.001,L:1,'gal (US)':3.785411784}},
 temperature:{units:['°F','°C']},pressure:{units:['psi','bar','kPa'],factors:{psi:6.894757293168,bar:100,kPa:1}}
};
function unitSetup(){const group=unitGroups[$('unitCategory').value];for(const id of ['unitFrom','unitTo'])$(id).innerHTML=group.units.map(u=>`<option value="${esc(u)}">${esc(u)}</option>`).join('');$('unitTo').selectedIndex=1;unitCalculate();}
function unitCalculate(){const g=unitGroups[$('unitCategory').value],raw=$('unitAmount').value,from=$('unitFrom').value,to=$('unitTo').value,n=Number(raw);let v=NaN;if(raw!==''&&Number.isFinite(n)){if(g===unitGroups.temperature){v=from===to?n:from==='°F'?(n-32)*5/9:n*9/5+32;}else v=n*g.factors[from]/g.factors[to];}const output=Number.isFinite(v)?`${Number(v.toPrecision(12)).toLocaleString('en-US',{maximumFractionDigits:7})} ${to}`:'—';$('unitResult').textContent=output;return output;}
$('quickExit').onclick=()=>quickFloatOrigin?closeQuickFloat():backQuick();$('quickHomeButton').onclick=home;
$('quickHistoryOpen').onclick=()=>{$('quickHistoryPanel').hidden=false;$('seedPanel').hidden=true;renderQuick()};$('quickHistoryClose').onclick=()=>$('quickHistoryPanel').hidden=true;
$('unitOpen').onclick=()=>{$('unitPanel').hidden=false;$('seedPanel').hidden=true;$('percentPanel').hidden=true;unitCalculate()};$('unitClose').onclick=()=>$('unitPanel').hidden=true;
$('unitCategory').onchange=unitSetup;['unitFrom','unitTo','unitAmount'].forEach(id=>$(id).addEventListener('input',unitCalculate));$('unitSwap').onclick=()=>{const f=$('unitFrom').value;$('unitFrom').value=$('unitTo').value;$('unitTo').value=f;unitCalculate()};
$('unitCopy').onclick=async()=>{const result=unitCalculate();if(result==='—')return;const txt=`${$('unitAmount').value} ${$('unitFrom').value} = ${result}`;try{await navigator.clipboard.writeText(txt)}catch{window.prompt(prefs.language==='es'?'Copiar resultado:':'Copy result:',txt)}};
unitSetup();
// Seed Converter: KG / LB / KS, based on seeds per pound (PC).
const seedCopyText={
 en:{title:'Seed Converter',intro:'Convert seed quantities between kilograms, pounds and thousands of seeds (KS).',from:'Enter unit',amount:'Amount',pc:'PC — Seeds per pound',note:'1 KS = 1,000 seeds. PC is required to calculate KS.',copy:'Copy Results',invalid:'Enter a nonnegative amount and a PC greater than zero.',back:'Back'},
 es:{title:'Conversor de semillas',intro:'Convierte cantidades de semillas entre kilogramos, libras y miles de semillas (KS).',from:'Unidad de entrada',amount:'Cantidad',pc:'PC — Semillas por libra',note:'1 KS = 1,000 semillas. Necesitas PC para calcular KS.',copy:'Copiar resultados',invalid:'Ingresa una cantidad no negativa y un PC mayor que cero.',back:'Volver'}
};
function renderSeedConverter(){
 const t=seedCopyText[prefs.language==='es'?'es':'en'];
 $('seedTitle').innerHTML=icon('sprout')+' '+t.title;$('seedIntro').textContent=t.intro;$('seedFromLabel').textContent=t.from;$('seedAmountLabel').textContent=t.amount;$('seedPcLabel').textContent=t.pc;$('seedNote').textContent=t.note;$('seedCopy').textContent=t.copy;$('seedClose').innerHTML=icon('arrow-left')+' '+t.back;
 $('seedOpen').innerHTML=icon('sprout')+' '+t.title;
 const raw=$('seedAmount').value,rawPc=$('seedPc').value,amount=Number(raw),pc=Number(rawPc),unit=$('seedFrom').value;
 const valid=raw.trim()!==''&&rawPc.trim()!==''&&Number.isFinite(amount)&&amount>=0&&Number.isFinite(pc)&&pc>0;
 const lb=unit==='KG'?amount*F:unit==='LB'?amount:amount*1000/pc;
 const kg=lb/F,ks=lb*pc/1000;
 const format=v=>v.toLocaleString('en-US',{maximumFractionDigits:4});
 $('seedKg').textContent=valid?format(kg):'—';$('seedLb').textContent=valid?format(lb):'—';$('seedKs').textContent=valid?format(ks):'—';
 $('seedError').textContent=valid?'':t.invalid;$('seedCopy').disabled=!valid;
 return valid?`KG: ${format(kg)}\nLB: ${format(lb)}\nKS: ${format(ks)}\nPC: ${format(pc)}`:null;
}
$('seedOpen').addEventListener('click',()=>{$('seedPanel').hidden=false;$('unitPanel').hidden=true;$('quickHistoryPanel').hidden=true;renderSeedConverter()});
function closeQuickTool(){
 const panel=['seedPanel','unitPanel','percentPanel','quickHistoryPanel'].map($).find(el=>!el.hidden);
 if(!panel)return false;
 panel.hidden=true;
 renderQuick();
 return true;
}
$('seedClose').addEventListener('click',closeQuickTool);
$('unitStandard').addEventListener('click',()=>{$('seedPanel').hidden=true;$('unitPanel').hidden=false;unitCalculate()});
['seedFrom','seedAmount','seedPc'].forEach(id=>$(id).addEventListener('input',renderSeedConverter));
$('seedCopy').addEventListener('click',async()=>{const output=renderSeedConverter();if(!output)return;try{await navigator.clipboard.writeText(output)}catch{const input=document.createElement('textarea');input.value=output;document.body.appendChild(input);input.select();document.execCommand('copy');input.remove()}});
$('prefLanguage').addEventListener('change',renderSeedConverter);
renderSeedConverter();

/* Build 9 percent modes. Input results are unit-neutral and retain full precision. */
const percentModes={
 add:{a:'Amount',b:'Percentage (%)',help:'Add a percentage of the amount.',compute:(a,b)=>a*(1+b/100)},
 subtract:{a:'Amount',b:'Percentage (%)',help:'Subtract a percentage of the amount.',compute:(a,b)=>a*(1-b/100)},
 of:{a:'Amount',b:'Percentage (%)',help:'Find the percentage of an amount.',compute:(a,b)=>a*b/100},
 ratio:{a:'Part',b:'Total',help:'What percentage is the part of the total?',compute:(a,b)=>b===0?NaN:a/b*100,percent:true},
 change:{a:'Original Amount',b:'New Amount',help:'Find the percentage change from original to new.',compute:(a,b)=>a===0?NaN:(b-a)/Math.abs(a)*100,percent:true},
 reverse:{a:'Final Amount',b:'Added Percentage (%)',help:'Find the original amount before the percentage was added.',compute:(a,b)=>b===-100?NaN:a/(1+b/100)}
};
const percentDefaults={add:[1400,1],subtract:[1400,1],of:[1400,1],ratio:[14,1400],change:[1400,1470],reverse:[1414,1]};
let percentComputed=NaN;
function renderPercent(){
 const mode=percentModes[$('percentMode').value],rawA=$('percentAmount').value,rawB=$('percentRate').value;
 $('percentAmountLabel').textContent=quickT(mode.a);$('percentRateLabel').textContent=quickT(mode.b);$('percentHelp').textContent=quickT(mode.help);
 percentComputed=rawA.trim()===''||rawB.trim()===''?NaN:mode.compute(Number(rawA),Number(rawB));
 const valid=Number.isFinite(percentComputed);
 $('percentResult').textContent=valid?quickTwo(percentComputed)+(mode.percent?'%':''):'—';
 $('percentExplanation').textContent=quickT(valid?(mode.percent?'Percentage result':'Amount result · same unit as input'):'Enter valid values (denominator must not be zero).');
 $('percentUse').disabled=!valid;
}
$('percentOpen').onclick=()=>{$('percentPanel').hidden=false;$('unitPanel').hidden=true;$('seedPanel').hidden=true;$('quickHistoryPanel').hidden=true;renderPercent()};
$('percentClose').onclick=()=>{$('percentPanel').hidden=true;renderQuick()};
$('percentMode').onchange=()=>{const [a,b]=percentDefaults[$('percentMode').value];$('percentAmount').value=a;$('percentRate').value=b;renderPercent()};
['percentAmount','percentRate'].forEach(id=>$(id).addEventListener('input',renderPercent));
$('percentUse').onclick=()=>{renderPercent();if(!Number.isFinite(percentComputed))return;quickSaveUndo();const mode=$('percentMode').value;const expression=mode+'('+ $('percentAmount').value+', '+$('percentRate').value+')';quickHistoryAdd('calculation',expression+' =',percentComputed);qValue=String(Number(percentComputed.toPrecision(15)));qFresh=false;qActive='right';if(qOp===null)qExpression='';$('percentPanel').hidden=true;renderQuick()};
renderPercent();

// Five taps on the footer version label unlock the secret arcade (Home only).
let secretTaps=0,secretLast=0;
function secretTap(){if($('home').hidden)return;const now=Date.now();secretTaps=now-secretLast<1100?secretTaps+1:1;secretLast=now;if(secretTaps>=5){secretTaps=0;show('brain');if(typeof window.startBrainBreak==='function')window.startBrainBreak();}}
$('brainSecretTrigger').addEventListener('click',secretTap);
$('brainSecretTrigger').addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();secretTap();}});
window.returnBrainHome=home;

// Quick Seed Calculator — approved demo layout and calculation rules.
// Net Seed / EA = base seed only. Fill = (base + overpack) × (1 + chemical %).
// Seed to Treat = ceil((base + overpack) × EA + sample KG).
// Chemical and bag tare NEVER increase Seed to Treat.
const QS_DRAFT_KEY='production-calculator-quick-seed-draft-v1';
const qsDraftFields=['qsSize','qsEa','qsPc','qsOver','qsChem','qsSamples','qsTare','qsAvailable'];
let qsOperation='both',qsTareUnit='LB',qsTareBasis=null;
const qsValidDecimal=value=>/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value.trim())&&Number.isFinite(Number(value));
function qsState(){
 return {fields:Object.fromEntries(qsDraftFields.map(id=>[id,$(id).value])),unit:$('qsUnit').value,
  operation:qsOperation,tareUnit:qsTareUnit,tareBasis:qsTareBasis||undefined};
}
function qsRestoreState(state){
 qsDraftFields.forEach(id=>{$(id).value=typeof state.fields?.[id]==='string'?state.fields[id]:'';});
 $('qsUnit').value=['KS','MS','KG','LB'].includes(state.unit)?state.unit:'KS';
 qsOperation=['treat','both','pack'].includes(state.operation)?state.operation:'both';
 // Older drafts and orders stored the tare input in KG with no unit metadata.
 qsTareUnit=['LB','KG'].includes(state.tareUnit)?state.tareUnit:$('qsTare').value.trim()?'KG':'LB';
 const basis=state.tareBasis;
 qsTareBasis=basis&&['LB','KG'].includes(basis.unit)&&typeof basis.value==='string'&&qsValidDecimal(basis.value)?basis:null;
}
function saveQuickSeedDraft(){try{localStorage.setItem(QS_DRAFT_KEY,JSON.stringify(qsState()));}catch(e){console.warn('Quick Seed draft could not be saved',e);}}
function restoreQuickSeedDraft(){try{const draft=JSON.parse(localStorage.getItem(QS_DRAFT_KEY));if(draft?.fields)qsRestoreState(draft);}catch(e){console.warn('Quick Seed draft could not be restored',e);}}
function qsChooseTareUnit(unit){
 if(qsTareUnit===unit)return;
 const input=$('qsTare');
 if(qsValidDecimal(input.value)&&Number(input.value)>0){
  const basis=qsTareBasis||{value:input.value,unit:qsTareUnit};
  if(basis.unit===unit){input.value=basis.value;qsTareBasis=null;}
  else{
   const amount=Number(basis.value)*(unit==='LB'?F:1/F);
   if(!Number.isFinite(amount))return;
   const rounded=amount.toLocaleString('en-US',{useGrouping:false,minimumFractionDigits:3,maximumFractionDigits:3});
   input.value=Number(rounded)>0?rounded:amount.toLocaleString('en-US',{useGrouping:false,maximumSignificantDigits:4});
   qsTareBasis=basis;
  }
 }
 qsTareUnit=unit;
 renderQuickSeed();
}
function syncQsOperation(){
 const es=prefs.language==='es',t=(en,sp)=>es?sp:en;
 const treatingOnly=qsOperation==='treat';
 for(const [field,input] of [['qsChemField','qsChem'],['qsTareField','qsTare']]){
  $(field).hidden=treatingOnly;
  $(input).disabled=treatingOnly;
 }
 // Quick Seed has no crop or seed condition selection. Its recommendations are guidance only.
 const recommendedChemical=qsOperation==='pack'?0:1,chemical=$('qsChem');
 const validChemical=qsValidDecimal(chemical.value)&&Number(chemical.value)<=100;
 chemical.placeholder=String(recommendedChemical);
 chemical.setAttribute('aria-invalid',String(!treatingOnly&&chemical.value!==''&&!validChemical));
 $('qsChemRecommended').textContent=qsOperation==='pack'
  ?t('Recommended: 0% for untreated seed','Recomendado: 0% para semilla sin tratar')
  :t('Recommended: 1% for normal corn','Recomendado: 1% para maíz normal');
 $('qsChemHelp').textContent=t('Examples: 1% Normal Corn · 1.2% Shrunken Corn · 0% Untreated','Ejemplos: 1% maíz normal · 1.2% maíz shrunken · 0% sin tratar');
 $('qsChemStatus').hidden=treatingOnly||!validChemical||Number(chemical.value)===recommendedChemical;
 $('qsChemStatus').textContent=t('Custom chemical weight','Peso del químico personalizado');
 const tareExample=qsTareUnit==='LB'?'0.250':'0.100';
 $('qsTare').placeholder=tareExample;
 $('qsTareHelp').textContent=t('Example: ','Ejemplo: ')+tareExample+' '+qsTareUnit;
 $('qsTareRounding').textContent=t('(rounded for display)','(redondeado para mostrar)');
 $('qsTareRounding').hidden=!qsTareBasis;
 $('qsTareUnits').setAttribute('aria-label',t('Bag tare unit','Unidad de tara de bolsa'));
 document.querySelectorAll('[data-qs-tare-unit]').forEach(button=>{
  const active=button.dataset.qsTareUnit===qsTareUnit;
  button.classList.toggle('qsUnitActive',active);
  button.setAttribute('aria-pressed',String(active));
 });
 $('qsFillCard').hidden=treatingOnly;
 $('qsSeedWithOverCard').hidden=!treatingOnly;
 $('qsPackAllFillCard').hidden=treatingOnly;
 $('qsPackAllUsedCard').hidden=false;
 $('qsPackAllIntro').textContent=t('Samples are reserved first.','Las muestras se reservan primero.');
 if(!treatingOnly)$('qsPackAllIntro').textContent+=' '+t('Chemical weight changes the fill weight, but the available seed is measured before chemical.','El peso del químico cambia el peso de llenado, pero la semilla disponible se mide antes del químico.');
 document.querySelectorAll('[data-qs-operation]').forEach(b=>{
  const active=b.dataset.qsOperation===qsOperation;
  b.classList.toggle('qsOperationActive',active);
  b.setAttribute('aria-pressed',String(active));
 });
 const headings={
  treat:t('TOTAL SEED TO TREAT','SEMILLA TOTAL PARA TRATAR'),
  both:t('TOTAL SEED TO TREAT','SEMILLA TOTAL PARA TRATAR'),
  pack:t('TOTAL SEED FOR PACKING','SEMILLA TOTAL PARA EMPACAR')
 };
 $('qsTotalHeading').textContent=headings[qsOperation];
 const messages={
  treat:t('Calculate seed needed for treatment. No packing weights.','Calcula la semilla necesaria para tratamiento, sin pesos de empaque.'),
  both:t('Calculate seed needed for treatment and target bag weights.','Calcula la semilla para tratamiento y los pesos objetivo por bolsa.'),
  pack:t('Calculate seed needed for packing and target bag weights.','Calcula la semilla para empaque y los pesos objetivo por bolsa.')
 };
 const help=$('qsOperationHelp');
 help.textContent=messages[qsOperation];
 help.dataset.align=treatingOnly?'left':qsOperation==='pack'?'right':'center';
}
const QS_ORDERS_KEY='production-calculator-quick-seed-saved-orders-v1';
function qsReadOrders(){try{const v=JSON.parse(localStorage.getItem(QS_ORDERS_KEY)||'[]');return Array.isArray(v)?v:[]}catch{return []}}
function qsWriteOrders(v){try{localStorage.setItem(QS_ORDERS_KEY,JSON.stringify(v));return true}catch{return false}}
function qsSavedMessage(en,es){const el=$('qsSaveMessage');el.dataset.messageEn=en;el.dataset.messageEs=es;el.textContent=prefs.language==='es'?es:en}
function qsConfirmSavedAction(kind,name,isCalculation=false){
 const es=prefs.language==='es',del=kind==='delete',dialog=$('qsSavedConfirm'),previous=document.activeElement;
 $('qsSavedConfirmTitle').textContent=del?(es?'¿Eliminar orden guardada?':'Delete saved order?'):(es?'¿Reemplazar orden guardada?':'Replace saved order?');
 $('qsSavedConfirmName').textContent=name;
 $('qsSavedConfirmText').textContent=del?(es?'Esta orden se eliminará permanentemente. Esta acción no se puede deshacer.':'This order will be permanently deleted. This action cannot be undone.'):(es?'Ya existe una orden con este nombre. Se reemplazará el cálculo guardado.':'An order with this name already exists. The saved calculation will be overwritten.');
 $('qsSavedConfirmCancel').textContent=es?'Cancelar':'Cancel';
 $('qsSavedConfirmAccept').textContent=del?(es?'Eliminar orden':'Delete Order'):(es?'Reemplazar orden':'Replace Order');
 if(isCalculation){
  $('qsSavedConfirmTitle').textContent=del?(es?'¿Eliminar cálculo guardado?':'Delete saved calculation?'):(es?'¿Reemplazar cálculo guardado?':'Replace saved calculation?');
  $('qsSavedConfirmText').textContent=del
   ?(es?'El cálculo se eliminará permanentemente. Esta acción no se puede deshacer.':'This calculation will be permanently deleted. This action cannot be undone.')
   :(es?'Ya existe un cálculo con este ID en esta operación.':'A calculation with this ID already exists in this operation.');
  $('qsSavedConfirmAccept').textContent=del?(es?'Eliminar cálculo':'Delete Calculation'):(es?'Reemplazar cálculo':'Replace Calculation');
 }
 dialog.dataset.action=kind;
 return new Promise(resolve=>{
  let finished=false;
  const finish=value=>{if(finished)return;finished=true;dialog.removeEventListener('cancel',cancel);dialog.removeEventListener('close',closed);dialog.close();if(previous?.isConnected)previous.focus();resolve(value);};
  const cancel=e=>{e.preventDefault();finish(false)};
  const closed=()=>finish(false);
  $('qsSavedConfirmCancel').onclick=()=>finish(false);
  $('qsSavedConfirmAccept').onclick=()=>finish(true);
  dialog.addEventListener('cancel',cancel);dialog.addEventListener('close',closed);
  dialog.showModal();$('qsSavedConfirmCancel').focus();
 });
}
function qsRenderOrders(){
 const es=prefs.language==='es',target=$('qsSavedOrders');target.replaceChildren();
 const orders=qsReadOrders();
 $('qsSavedCount').textContent=orders.length+' '+(es?(orders.length===1?'orden':'órdenes'):(orders.length===1?'order':'orders'));
 if(!orders.length){const p=document.createElement('p');p.className='qsExamples';p.textContent=es?'Todavía no hay órdenes guardadas.':'No saved orders yet.';target.append(p);return}
 orders.forEach(order=>{
  const row=document.createElement('div');row.className='qsSavedItem';
  const info=document.createElement('div');info.className='qsSavedInfo';
  const name=document.createElement('strong');name.textContent=order.name;
  const detail=document.createElement('small');detail.textContent=[order.operation==='treat'?(es?'Solo tratamiento':'Treating Only'):order.operation==='pack'?(es?'Solo empaque':'Packing Only'):(es?'Tratamiento y empaque':'Treating & Packing'),order.fields?.qsEa?order.fields.qsEa+' EA':'',order.date?new Date(order.date).toLocaleDateString(es?'es-US':'en-US'):''].filter(Boolean).join(' · ');
  info.append(name,detail);
  const actions=document.createElement('div');actions.className='qsSavedActions';
  const load=document.createElement('button');load.type='button';load.innerHTML=icon('folder-open');load.append(document.createTextNode(es?'Abrir':'Open'));load.onclick=()=>{
   qsRestoreState(order);
   $('qsOrderName').value=order.name;renderQuickSeed();qsSavedMessage('Order loaded.','Orden cargada.');window.scrollTo({top:0,behavior:'smooth'});
  };
  const del=document.createElement('button');del.type='button';del.className='qsDeleteOrder';del.setAttribute('aria-label',es?'Eliminar orden':'Delete order');del.title=es?'Eliminar orden':'Delete order';del.innerHTML=icon('trash-2');del.onclick=async()=>{
   if(!await qsConfirmSavedAction('delete',order.name))return;
   if(qsWriteOrders(qsReadOrders().filter(x=>x.id!==order.id))){qsRenderOrders();qsSavedMessage('Saved order deleted.','Orden guardada eliminada.')}else qsSavedMessage('Could not delete the order.','No se pudo eliminar la orden.');
  };
  actions.append(load,del);row.append(info,actions);target.append(row);
 });
}
$('qsSaveOrder').onclick=async()=>{
 const name=$('qsOrderName').value.trim();const es=prefs.language==='es';
 if(!name){qsSavedMessage('Enter an order name or number first.','Primero ingresa un nombre o número de orden.');$('qsOrderName').focus();return}
 if($('qsTotalKg').textContent==='—'){qsSavedMessage('Complete a valid calculation before saving.','Completa un cálculo válido antes de guardar.');return}
 const orders=qsReadOrders();
 if(orders.some(x=>x.name.toLowerCase()===name.toLowerCase())&&!await qsConfirmSavedAction('replace',name))return;
 const record={id:String(Date.now())+'-'+Math.random().toString(36).slice(2),name,date:new Date().toISOString(),...qsState()};
 const updated=[record,...qsReadOrders().filter(x=>x.name.toLowerCase()!==name.toLowerCase())];
 if(qsWriteOrders(updated)){qsRenderOrders();qsSavedMessage('Order saved on this device.','Orden guardada en este dispositivo.')}else qsSavedMessage('Could not save. Check device storage.','No se pudo guardar. Revisa el almacenamiento.');
};
$('qsQuickShortcut').onclick=()=>openQuick('quickSeed');
restoreQuickSeedDraft();
function openQuickSeed(){
 show('quickSeed');title('Quick Seed Calculator','Manual seed and bag weight calculation');
 renderQuickSeed();translateUI();qsRenderOrders();window.scrollTo({top:0,behavior:'smooth'});
}
// Use the validated decimal text for decisions at whole-KG and whole-bag boundaries.
function qsDecimalFraction(value){
 const [whole, decimals='']=value.trim().split('.');
 let end=decimals.length;
 while(end>0&&decimals[end-1]==='0')end--;
 const digits=whole+decimals.slice(0,end);
 return [BigInt(digits||'0'),10n**BigInt(end)];
}
function qsSeedFraction(unit,factor){
 let [numerator,denominator]=qsDecimalFraction($('qsSize').value);
 if(unit==='KS'||unit==='MS'){
  const [pcNumerator,pcDenominator]=qsDecimalFraction($('qsPc').value);
  numerator*=(unit==='KS'?1000n:1000000n)*pcDenominator;
  denominator*=pcNumerator;
 }
 if(unit==='KS'||unit==='MS'||unit==='LB'){
  const [factorNumerator,factorDenominator]=qsDecimalFraction(String(factor));
  numerator*=factorDenominator;
  denominator*=factorNumerator;
 }
 const [overNumerator,overDenominator]=qsDecimalFraction($('qsOver').value);
 const hundred=100n*overDenominator;
 return [numerator*(hundred+overNumerator),denominator*hundred];
}
function qsFormatRemainingKg(numerator,denominator){
 // Round the nonnegative rational to the same three decimals as fmt(x,3).
 const scaled=numerator*1000n;
 const thousandths=scaled/denominator+(scaled%denominator*2n>=denominator?1n:0n);
 const whole=(thousandths/1000n).toLocaleString('en-US');
 return whole+'.'+String(thousandths%1000n).padStart(3,'0')+' KG';
}
// Pack All works from available seed BEFORE chemical treatment.
// Samples are reserved first; only full EA can be packed. The remainder is seed,
// not chemical or empty-bag tare. All math uses unrounded per-bag weights.
function renderOperationalGuide(element,r){
 const t=productionText;
 const qs=r.line==='quickSeed', packingLine=isPackingLine(r.line);
 const packing=packingLine||r.mode==='pack'||r.mode==='both';
 const isPackingOnly=packingLine||(qs&&r.mode==='pack');
 const n=value=>Number(value).toLocaleString('en-US',{maximumFractionDigits:5});
 const kg=value=>fmt(value,3)+' KG';
 const approx=t('(rounded for display)','(redondeado para mostrar)');
 const shown=(value,places,unit)=>fmt(value,places)+' '+unit+
  (Number(fmt(value,places).replace(/,/g,''))===value?'':' '+approx);
 const row=(label,value)=>`<div class="guideRow"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`;
 const group=(cls,title,rows)=>`<div class="${cls}"><strong>${esc(title)}</strong>${rows.join('')}</div>`;
 const steps=[];
 const step=(title,explain,math)=>{
  steps.push(`<section class="guideStep"><div class="guideStepTitle"><span class="guideNum">${steps.length+1}</span><strong>${esc(title)}</strong></div><p>${esc(explain)}</p><div class="guideMath">${esc(math)}</div></section>`);
 };
 const screen=qs?'Quick Seed':packingLine?(r.line==='standalone'?'Standalone':'Leg'):t('Line ','Línea ')+r.line;
 const operation=isPackingOnly?t('Pack Only','Solo empaque'):packing?t('Treat & Pack','Tratar y empacar'):t('Treat Only','Solo tratamiento');
 const totalLabel=isPackingOnly?t('Seed for packing','Semilla para empacar'):qs&&packing?t('Seed required','Semilla requerida'):t('Seed to treat','Semilla para tratar');
 const basePerBag=r.base*(1+r.over/100);
 const orderBasis=packingLine?r.netBag:r.base;
 const beforeSamples=packingLine?r.netBag*r.orderEa:r.seedBase+r.overKg;
 const packCount=r.calculatedEa+' EA';
 const convert=['KS','MS'].includes(r.packUnit);
 const unitsPerPack=r.packUnit==='KS'?1000:1000000;
 const seeds=r.packSize*unitsPerPack;
 const seedUnit=seeds===1?t('seed','semilla'):t('seeds','semillas');
 const base=r.base;
 const baseMath=convert
  ?`${n(r.packSize)} ${r.packUnit} × ${fmt(unitsPerPack,0)} = ${n(seeds)} ${seedUnit}\n${n(seeds)} ÷ ${n(r.pc)} PC = ${shown(base*F,2,'LB')}\n${fmt(base*F,2)} LB ÷ ${F} = ${shown(base,3,'KG')}`
  :r.packUnit==='LB'
   ?`${n(r.packSize)} LB ÷ ${F} = ${shown(base,3,'KG')}`
   :r.packUnit==='G'? `${n(r.packSize)} G ÷ 1,000 = ${shown(base,3,'KG')}`
   :`${n(r.packSize)} KG / EA`;
 step(t('Calculate seed weight per pack','Calcular el peso de semilla por paquete'),
  convert?t('Use PC to convert seeds to pounds, then convert to kilograms.','Usa el PC para convertir las semillas a libras y luego a kilogramos.')
   :r.packUnit==='LB'?t('Convert pounds to kilograms.','Convierte las libras a kilogramos.')
   :r.packUnit==='G'?t('Convert grams to kilograms.','Convierte los gramos a kilogramos.')
   :t('The pack size is already in kilograms.','El tamaño del paquete ya está en kilogramos.'),baseMath);

 const addOverpack=(weight,extra,total)=>{
  step(t('Add extra seed (overpack)','Agregar semilla extra (sobreempaque)'),
   t('Apply the overpack rate for this order.','Aplica el porcentaje de sobreempaque de esta orden.'),
   `${kg(weight)} × ${n(r.over)}% = ${kg(extra)}\n${kg(weight)} + ${kg(extra)} = ${shown(total,3,'KG')}`);
 };
 const addFill=()=>{
  step(t('Calculate fill target weight','Calcular el peso objetivo de llenado'),
   t('Add the applicable chemical weight to the seed with overpack per bag.','Suma el peso del químico aplicable a la semilla con sobreempaque por bolsa.'),
   `${kg(basePerBag)} + (${kg(basePerBag)} × ${n(r.chem)}%) = ${shown(r.netBag,3,'KG / EA')}`);
 };
 if(packingLine){
  addOverpack(r.base,r.base*r.over/100,basePerBag);
  if(r.condition==='treated')addFill();
 }
 const eaExpression=r.extraEa>0?`(${r.orderEa} EA + ${r.extraEa} ${t('extra EA','EA adicionales')})`:packCount;
 step(t('Calculate the order weight','Calcular el peso de la orden'),
  packingLine?t('Multiply the fill weight by the order quantity.','Multiplica el peso de llenado por la cantidad de la orden.')
   :t('Multiply the seed weight per pack by the quantity used for the order.','Multiplica el peso de semilla por paquete por la cantidad usada para la orden.'),
  `${kg(orderBasis)} × ${eaExpression} = ${shown(packingLine?beforeSamples:r.seedBase,3,'KG')}`);
 if(!packingLine)addOverpack(r.seedBase,r.overKg,beforeSamples);
 const sampleLines=[];
 if(!qs){
  const customRows=(r.customSamples||[]).filter(sample=>sample.qty!==''&&sample.weight!=='');
  const groupWeights=customRows.map((sample,index)=>{
   const {qty,weight,unit}=sample;
   const sampleLabel=Number(qty)===1?t('sample','muestra'):t('samples','muestras');
   const total=Number(qty)*Number(weight);
   const groupKg=Number(qty)*unitKg(Number(weight),unit,r.pc);
   sampleLines.push(t('Sample group','Grupo de muestras')+' '+(index+1));
   if(unit==='KS'||unit==='MS'){
    const multiplier=unit==='KS'?1000:1000000;
    const seedsPerSample=Number(weight)*multiplier;
    const groupSeeds=seedsPerSample*Number(qty);
    const pounds=groupSeeds/r.pc;
    const perSampleLabel=seedsPerSample===1?t('seed','semilla'):t('seeds','semillas');
    const groupSeedLabel=groupSeeds===1?t('seed','semilla'):t('seeds','semillas');
    sampleLines.push(
     `${weight} ${unit} × ${fmt(multiplier,0)} = ${shown(seedsPerSample,3,perSampleLabel)}`,
     `${fmt(seedsPerSample,3)} ${perSampleLabel} × ${qty} ${sampleLabel} = ${shown(groupSeeds,3,groupSeedLabel)}`,
     `${fmt(groupSeeds,3)} ${groupSeedLabel} ÷ ${r.pc} PC = ${shown(pounds,2,'LB')}`,
     `${fmt(pounds,2)} LB ÷ ${F} = ${shown(groupKg,3,'KG')}`);
   }else{
    sampleLines.push(`${weight} ${unit} × ${qty} ${sampleLabel} = ${shown(total,3,unit)}`);
    if(unit==='LB'||unit==='G'){
     const divisor=unit==='LB'?F:'1,000';
     sampleLines.push(`${fmt(total,3)} ${unit} ÷ ${divisor} = ${shown(groupKg,3,'KG')}`);
    }
   }
   sampleLines.push('');
   return groupKg;
  });
  sampleLines.push(`${t('Regular sample','Muestra regular')}: ${shown(r.regular,3,'KG')}`);
  if(groupWeights.length){
   const customWeight=shown(r.customSampleKg,3,'KG');
   const sum=groupWeights.length>1?groupWeights.map(kg).join(' + ')+' = ':'';
   sampleLines.push(`${t('Custom samples','Muestras adicionales')}: ${sum}${customWeight}`);
   sampleLines.push(`${t('Total samples','Total de muestras')}: ${kg(r.regular)} + ${kg(r.customSampleKg)} = ${shown(r.samples,3,'KG')}`);
  }
  sampleLines.push('');
 }
 const sampleLabel=qs?t('(samples)','(muestras)'):t('(sample weight)','(peso de muestras)');
 sampleLines.push(`${kg(beforeSamples)} + ${kg(r.samples)} ${sampleLabel} = ${shown(r.rawTotalKg,3,'KG')}`);
 step(t('Add samples','Agregar muestras'),
  t('Add the samples to the order weight.','Suma las muestras al peso de la orden.'),
  sampleLines.join('\n'));
 step(t('Round up the total weight','Redondear el peso total hacia arriba'),
  t('If there is a fraction of a kilogram, round up to the next whole kilogram.','Si hay una fracción de kilogramo, redondea hacia arriba al siguiente kilogramo entero.'),
  `${shown(r.rawTotalKg,3,'KG')} → ${fmt(r.totalKg,0)} KG\n${fmt(r.totalKg,0)} KG × ${F} = ${shown(r.totalLb,2,'LB')}`);
 if(packing&&!packingLine)addFill();
 if(packing&&r.tareKg>0){
  step(t('Calculate gross bag weight','Calcular el peso bruto de la bolsa'),
   t('Add the empty bag weight to the fill weight.','Suma el peso de la bolsa vacía al peso de llenado.'),
   `${kg(r.netBag)} + ${kg(r.tareKg)} = ${shown(r.scaleBag,3,'KG / EA')}`);
 }
 element.innerHTML=`<p class="guideIntro">${esc(t('Calculations use the full values (some numbers below are rounded for display).','Los cálculos usan los valores completos (algunos números se muestran redondeados).'))}</p>`+
  group('guideInput',t('Order details','Datos de la orden'),[
   row(t('Calculator / operation','Calculadora / operación'),screen+' · '+operation),
   ...(packingLine?[row(t('Seed condition','Condición de semilla'),r.condition==='treated'?t('Treated','Tratada'):t('Untreated','Sin tratar'))]:[]),
   ...(!qs?[row(t('Seed type','Tipo de semilla'),formulaSettingsSeedName(r.seed))]:[]),
   ...(packingLine||(!qs&&packing)?[row(t('Crop','Cultivo'),formulaSettingsCropName(r.crop))]:[]),
   row(t('Pack size','Tamaño de empaque'),n(r.packSize)+' '+r.packUnit),
   ...(r.pc!==null?[row(t('Seed count (PC)','Conteo de semillas (PC)'),n(r.pc))]:[]),
   row(t('Order quantity','Cantidad de la orden'),r.orderEa+' EA'),
  ])+steps.join('')+group('guideFinal',t('Final results','Resultados finales'),[
   row(totalLabel,fmt(r.totalKg,0)+' KG / '+fmt(r.totalLb,2)+' LB'),
   ...(packing?[row(t('Fill target weight / EA','Peso objetivo de llenado / EA'),kg(r.netBag))]:[]),
   ...(packing&&r.tareKg>0?[row(t('Gross bag weight / EA','Peso bruto de bolsa / EA'),kg(r.scaleBag))]:[])
  ]);
}

function renderPackAll(order){
 const error=$('qsPackAllError'),field=$('qsAvailable'),expanded=$('qsPackAllExpanded');const es=prefs.language==='es',t=(en,sp)=>es?sp:en;
 const outputs=['qsPackAllEa','qsPackAllStatus','qsPackAllPoEa','qsPackAllDifference','qsPackAllDifferenceMessage','qsPackAllRemaining','qsPackAllUsed','qsPackAllReserved','qsPackAllFillTotal'];
 const clear=()=>{outputs.forEach(id=>$(id).textContent='—');$('qsPackFormula').innerHTML='';};
 error.hidden=true;
 const value=field.value.trim();
 // Keep the section compact until available seed is entered.
 expanded.hidden=!value;
 if(!value){clear();return;}
 if(!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)){
  clear();error.textContent=t('Enter a valid nonnegative available seed weight in KG.','Ingresa un peso válido de semilla disponible en KG, mayor o igual a cero.');error.hidden=false;return;
 }
 if(!order){clear();error.textContent=t('Complete the order details above to calculate Pack All.','Completa los detalles de la orden para calcular el empaque total.');error.hidden=false;return;}
 const available=Number(value),usable=available-order.samples;
 if(!Number.isFinite(available)||available<0||!Number.isFinite(usable)||!Number.isFinite(order.seedPerBag)||order.seedPerBag<=0){
  clear();error.textContent=t('Available Seed is too large or invalid.','La cantidad de semilla disponible es demasiado grande o no es válida.');error.hidden=false;return;
 }
 const [availableNumerator,availableDenominator]=qsDecimalFraction(value);
 const [samplesNumerator,samplesDenominator]=order.samplesFraction;
 const [seedNumerator,seedDenominator]=order.seedFraction;
 const usableNumerator=availableNumerator*samplesDenominator-samplesNumerator*availableDenominator;
 const usableDenominator=availableDenominator*samplesDenominator;
 const belowSamples=usableNumerator<0n;
 const quotientNumerator=usableNumerator*seedDenominator;
 const quotientDenominator=usableDenominator*seedNumerator;
 // BigInt division floors the nonnegative quotient.
 const count=belowSamples?0:Number(quotientNumerator/quotientDenominator);
 const used=count*order.seedPerBag;
 const fillTotal=count*order.fillPerBag;
 const difference=count-order.ea;
 if(!Number.isSafeInteger(count)||!Number.isSafeInteger(difference)||![used,fillTotal].every(Number.isFinite)){
  clear();error.textContent=t('Values are too large to calculate safely.','Los valores son demasiado grandes para calcular con seguridad.');error.hidden=false;return;
 }
 // Convert the quotient remainder back to KG without another subtraction.
 const remainingNumerator=belowSamples?0n:quotientNumerator%quotientDenominator;
 $('qsPackFormula').innerHTML=belowSamples?'':packFormula({
  available:[availableNumerator,availableDenominator],reserve:order.samplesFraction,
  usable:[usableNumerator,usableDenominator],perBag:order.seedFraction,
  quotient:[quotientNumerator,quotientDenominator]
 },count,t);
 $('qsPackAllEa').textContent=fmt(count,0)+' EA';
 $('qsPackAllStatus').textContent=t('Seed before chemical','Semilla antes del químico');
 $('qsPackAllPoEa').textContent=fmt(order.ea,0)+' EA';
 $('qsPackAllDifference').textContent=(difference>0?'+':'')+fmt(difference,0)+' EA';
 $('qsPackAllDifferenceMessage').textContent=packAllDifferenceText(difference,t);
 $('qsPackAllRemaining').textContent=qsFormatRemainingKg(remainingNumerator,usableDenominator*seedDenominator);
 $('qsPackAllUsed').textContent=fmt(used,3)+' KG';
 $('qsPackAllReserved').textContent=fmt(order.samples,3)+' KG';
 $('qsPackAllFillTotal').textContent=fmt(fillTotal,3)+' KG';
 $('qsPackAllUsedCard').hidden=qsOperation!=='treat'&&fmt(fillTotal,3)===fmt(used,3);
 if(belowSamples){
  error.textContent=t('Available seed is less than the samples reserved. No full bags can be packed.','La semilla disponible es menor que las muestras reservadas. No se pueden empacar bolsas completas.');
  error.hidden=false;
 }
}
function renderQuickSeed(){syncQsOperation();saveQuickSeedDraft();const es=prefs.language==='es',t=(en,sp)=>es?sp:en;
 $('qsPackAllHint').textContent=t('Enter available seed to estimate how many full bags you can pack.','Ingresa la semilla disponible para calcular cuántas bolsas completas puedes empacar.');
 $('qsAvailable').placeholder=t('Example: ','Ejemplo: ')+(($('qsTotalKg').textContent.match(/[\\d,]+/)||[])[0]||'1838')+' KG';
 const unit=$('qsUnit').value,needsPc=unit==='KS'||unit==='MS';
 const packing=qsOperation!=='treat';
 $('qsPcField').hidden=!needsPc;
 $('qsPc').disabled=!needsPc;
 document.querySelectorAll('[data-qs-unit]').forEach(b=>{const active=b.dataset.qsUnit===unit;b.classList.toggle('qsUnitActive',active);b.setAttribute('aria-pressed',String(active));});
 const ids=['qsSize','qsEa','qsOver','qsSamples'];
 if(needsPc)ids.push('qsPc');
 if(packing)ids.push('qsChem');
 const fieldsComplete=ids.every(id=>$(id).value!=='');
 const size=Number($('qsSize').value),ea=Number($('qsEa').value),pc=Number($('qsPc').value);
 const over=Number($('qsOver').value),chem=packing?Number($('qsChem').value):0,samples=Number($('qsSamples').value);
 const tareValue=packing?$('qsTare').value:'';
 const tareBasis=packing&&qsTareBasis?qsTareBasis:{value:tareValue,unit:qsTareUnit};
 const tare=Number(tareBasis.value)/(tareBasis.unit==='LB'?F:1);
 const clear=()=>{if($('qsFormula'))$('qsFormula').textContent='';renderPackAll(null);['qsNetKg','qsNetLb','qsSeedWithOverKg','qsSeedWithOverLb','qsFillKg','qsFillLb','qsGrossKg','qsGrossLb','qsTotalKg','qsTotalLb'].forEach(id=>$(id).textContent='—');$('qsBreakdown').replaceChildren();$('qsGuide').replaceChildren();$('qsGuide').innerHTML='';$('qsGrossCard').hidden=true;};
 $('qsError').hidden=true;
 if(!fieldsComplete){clear();return;}
 if(tareValue!=='')ids.push('qsTare');
 const numericSyntax=ids.every(id=>qsValidDecimal($(id).value));
 const valid=numericSyntax&&Number.isFinite(size)&&size>0&&Number.isSafeInteger(ea)&&ea>0&&(!needsPc||Number.isFinite(pc)&&pc>0)&&
   [over,chem].every(x=>Number.isFinite(x)&&x>=0&&x<=100)&&[samples,tare].every(x=>Number.isFinite(x)&&x>=0);
 if(!valid){
  clear();
  const pcHelp=needsPc?t(', positive PC',', PC positivo'):'';
  $('qsError').textContent=packing&&needsPc
   ?t('Enter a positive pack size, whole-number EA, valid PC for KS/MS, percentages from 0 to 100, and nonnegative samples/tare.','Ingresa un tamaño de empaque positivo, EA entero, PC válido para KS/MS, porcentajes de 0 a 100 y valores no negativos para muestras y tara.')
   :packing
   ?t(`Enter a positive pack size, whole-number EA, percentages from 0 to 100, and nonnegative samples and tare.`,`Ingresa un tamaño de empaque positivo, EA entero, porcentajes de 0 a 100 y valores no negativos para muestras y tara.`)
   :t(`Enter a positive pack size, whole-number EA${pcHelp}, overpack from 0 to 100%, and nonnegative samples.`,`Ingresa un tamaño de empaque positivo, EA entero${pcHelp}, sobreempaque de 0 a 100% y muestras no negativas.`);
  $('qsError').hidden=false;
  return;
 }
 const lbPerKg=F;
 const base=unit==='KS'?size*1000/pc/lbPerKg:unit==='MS'?size*1000000/pc/lbPerKg:unit==='LB'?size/lbPerKg:size;
 const overKg=base*over/100,seedWithOverpack=base+overKg;
 const chemicalKg=seedWithOverpack*chem/100,fill=seedWithOverpack+chemicalKg,gross=fill+tare;
 const orderSeed=seedWithOverpack*ea,raw=orderSeed+samples;
 if(![base,overKg,seedWithOverpack,chemicalKg,fill,gross,orderSeed,raw].every(Number.isFinite)){
   clear();$('qsError').textContent=t('The values are too large to calculate safely.','Los valores son demasiado grandes para calcular con seguridad.');$('qsError').hidden=false;return;
 }
 // Available seed and samples are measured before chemical treatment in all modes.
 const seedFraction=qsSeedFraction(unit,lbPerKg);
 const samplesFraction=qsDecimalFraction($('qsSamples').value);
 const [seedNumerator,seedDenominator]=seedFraction;
 const [samplesNumerator,samplesDenominator]=samplesFraction;
 const rawNumerator=seedNumerator*BigInt(ea)*samplesDenominator+samplesNumerator*seedDenominator;
 const rawDenominator=seedDenominator*samplesDenominator;
 const total=Number((rawNumerator+rawDenominator-1n)/rawDenominator);
 if(!Number.isSafeInteger(total)){
   clear();$('qsError').textContent=t('The values are too large to calculate safely.','Los valores son demasiado grandes para calcular con seguridad.');$('qsError').hidden=false;return;
 }
 const kg=x=>fmt(x,3),lb=x=>fmt(x*lbPerKg,2),pct=x=>Number(x).toLocaleString('en-US',{maximumFractionDigits:5});
 const setWeight=(prefix,value,round=false)=>{$(prefix+'Kg').textContent=fmt(value,round?0:3)+' KG';$(prefix+'Lb').textContent=lb(value)+' LB';};
 setWeight('qsNet',base);setWeight('qsSeedWithOver',seedWithOverpack);setWeight('qsFill',fill);setWeight('qsGross',gross);setWeight('qsTotal',total,true);$('qsFormula').textContent=formulaText(size,unit,pc,base,ea,over,samples,F);
 $('qsAvailable').placeholder=t('Example: ','Ejemplo: ')+fmt(total,0)+' KG';
 const totalMeaning=$('qsTotalKg').closest('.qsTotalCard')?.querySelector('.qsMeaning');
 if(totalMeaning)totalMeaning.textContent=t('Seed required before chemical, including overpack and samples. Chemical and bag tare are excluded in every operation mode.','Semilla requerida antes del químico, incluyendo sobreempaque y muestras. Se excluyen químico y tara en todos los modos.');
 $('qsGrossCard').hidden=!packing||tare<=0;
 renderPackAll({seedPerBag:seedWithOverpack,fillPerBag:fill,samples,chemicalPct:chem,ea,seedFraction,samplesFraction});

 // Show a complete per-bag section first, then the matching totals for the entire order.
 // All displayed values are rounded; calculations below retain full precision.
 const totalNet=base*ea,totalOver=overKg*ea,totalChemical=chemicalKg*ea;
 const totalFill=fill*ea,totalTare=tare*ea,totalGross=gross*ea;
 const weight=x=>kg(x)+' KG / '+lb(x)+' LB';
 const breakdown=$('qsBreakdown');breakdown.replaceChildren();
 const addHeading=label=>{const h=document.createElement('h3');h.className='qsBreakHeading';h.textContent=label;breakdown.append(h);};
 const addRow=(name,value)=>{const div=document.createElement('div');div.className='detailrow';const label=document.createElement('span');label.textContent=name;const strong=document.createElement('strong');strong.textContent=value;div.append(label,strong);breakdown.append(div);};
 addHeading(t('Order Details','Detalles de la orden'));
 addRow(t('Pack Size','Tamaño de empaque'),pct(size)+' '+unit);
 if(needsPc)addRow(t('Seed Count (PC)','Conteo de semillas (PC)'),pct(pc)+' '+(pc===1?t('seed/LB','semilla/LB'):t('seeds/LB','semillas/LB')));
 addRow(t('Quantity (EA)','Cantidad (EA)'),ea+' EA');
 addRow(t('Overpack (%)','Sobreempaque (%)'),pct(over)+'%');
 if(packing)addRow(t('Chemical Weight (%)','Peso del químico (%)'),pct(chem)+'%');
 addRow(t('Samples (KG)','Muestras (KG)'),kg(samples)+' KG');
 if(packing)addRow(t('Bag Tare','Tara de bolsa'),tareValue===''?t('Not entered','No ingresada'):tareValue.trim()+' '+qsTareUnit);
 addHeading(t('Per Bag (1 EA)','Por bolsa (1 EA)'));
 [
 [t('Net Seed / EA (before overpack)','Semilla neta / EA (antes del sobreempaque)'),weight(base)],
 [t('Overpack / EA','Sobreempaque / EA'),pct(over)+'% = '+weight(overKg)],
 [t('Seed + Overpack / EA','Semilla + sobreempaque / EA'),weight(seedWithOverpack)],
 ...(packing?[[t('Chemical Weight / EA','Peso del químico / EA'),pct(chem)+'% = '+weight(chemicalKg)],[t('Fill Weight / EA','Peso de llenado / EA'),weight(fill)]]:[]),
 ...(packing&&tare>0?[[t('Bag Tare / EA','Tara de bolsa / EA'),weight(tare)],[t('Gross Bag Weight / EA','Peso bruto / EA'),weight(gross)]]:[])
 ].forEach(([name,value])=>addRow(name,value));
 addHeading(t('Order Totals ('+ea+' EA)','Totales de la orden ('+ea+' EA)'));
 [
 [t('Total Net Seed (before overpack)','Semilla neta total (antes del sobreempaque)'),weight(totalNet)],
 [t('Total Overpack','Sobreempaque total'),weight(totalOver)],
 [t('Total Seed + Overpack','Semilla total + sobreempaque'),weight(orderSeed)],
 ...(packing?[[t('Total Chemical Weight','Peso total del químico'),weight(totalChemical)],[t('Total Fill Weight','Peso de llenado total'),weight(totalFill)]]:[]),
 ...(packing&&tare>0?[[t('Total Bag Tare','Tara total de bolsas'),weight(totalTare)],[t('Total Gross Bag Weight','Peso bruto total de bolsas'),weight(totalGross)]]:[])
 ].forEach(([name,value])=>addRow(name,value));
 addHeading(t('Seed Required','Semilla requerida'));
 addRow(t('Samples','Muestras'),weight(samples));
 addRow(t('Seed + Overpack + Samples','Semilla + sobreempaque + muestras'),weight(raw));
 addRow(qsOperation==='pack'?t('TOTAL SEED FOR PACKING (rounded up)','SEMILLA TOTAL PARA EMPACAR (redondeada)'):qsOperation==='both'?t('TOTAL SEED REQUIRED (rounded up)','SEMILLA TOTAL REQUERIDA (redondeada)'):t('TOTAL SEED TO TREAT (rounded up)','SEMILLA TOTAL PARA TRATAR (redondeada)'),weight(total));

 renderOperationalGuide($('qsGuide'),{
  line:'quickSeed',mode:qsOperation,packSize:size,packUnit:unit,pc:needsPc?pc:null,
  orderEa:ea,calculatedEa:ea,base,over,chem,tareKg:tare,netBag:fill,scaleBag:gross,
  seedBase:totalNet,overKg:totalOver,samples,rawTotalKg:raw,totalKg:total,totalLb:total*F
 });
}

$('qsAvailable').addEventListener('input',renderQuickSeed);
$('quickSeedHome').onclick=openQuickSeed;
let resetOrigin='quickSeed';function openResetConfirmation(origin){resetOrigin=origin;const es=prefs.language==='es';$('qsConfirmTitle').lastElementChild.textContent=es?'¿Restablecer este cálculo?':'Reset this calculation?';$('qsResetConfirm').querySelector('p').textContent=es?'Se borrarán todos los datos de la orden y los resultados actuales. Esta acción no se puede deshacer.':'All order details and current results will be cleared. This action cannot be undone.';$('qsCancelReset').textContent=es?'Cancelar':'Cancel';$('qsConfirmReset').textContent=es?'Restablecer':'Reset';$('qsResetConfirm').hidden=false;$('qsCancelReset').focus();} $('qsReset').onclick=()=>openResetConfirmation('quickSeed');$('qsCancelReset').onclick=()=>{$('qsResetConfirm').hidden=true;$(resetOrigin==='line1'?'l1Reset':resetOrigin==='line3'?'productionReset':resetOrigin==='bulk'?'bulkReset':'qsReset').focus();};
$('qsConfirmReset').onclick=()=>{
 $('qsResetConfirm').hidden=true;
 if(resetOrigin==='bulk'){bulkRestore();$('bulkReset').focus();return;}
 if(resetOrigin==='line1'||resetOrigin==='line3'){
  reset();$(resetOrigin==='line1'?'l1Reset':'productionReset').focus();return;
 }
 qsRestoreState({});
 try{localStorage.removeItem(QS_DRAFT_KEY);}catch(e){}
 renderQuickSeed();
};
document.querySelectorAll('[data-qs-operation]').forEach(b=>b.addEventListener('click',()=>{qsOperation=b.dataset.qsOperation;renderQuickSeed();}));
document.querySelectorAll('[data-qs-unit]').forEach(b=>b.addEventListener('click',()=>{$('qsUnit').value=b.dataset.qsUnit;renderQuickSeed();}));
document.querySelectorAll('[data-qs-tare-unit]').forEach(button=>button.addEventListener('click',()=>qsChooseTareUnit(button.dataset.qsTareUnit)));
['qsSize','qsEa','qsPc','qsOver','qsChem','qsSamples','qsTare'].forEach(id=>{
 const el=$(id);
 // Text + decimal inputmode allows consistent selection/caret behavior on mobile and desktop.
 // Focus, click and touch all place the insertion point after the existing number.
 const moveCaret=()=>{if(document.activeElement===el&&typeof el.setSelectionRange==='function'){const n=el.value.length;el.setSelectionRange(n,n);}};
 el.addEventListener('focus',moveCaret);
 el.addEventListener('click',moveCaret);
 el.addEventListener('touchend',()=>requestAnimationFrame(moveCaret),{passive:true});
 el.addEventListener('input',()=>{if(id==='qsTare')qsTareBasis=null;renderQuickSeed();});
});

// PO Weight Calculator: operator enters gross and tare for each box; last box is split by NET.
const splitRows=[{gross:'',tare:''},{gross:'',tare:''},{gross:'',tare:''},{gross:'',tare:''}];
function splitNum(value){const x=Number(String(value).replace(/,/g,''));return String(value).trim()!==''&&Number.isFinite(x)&&x>=0?x:null;}
function splitWeight(x){return fmt(x,1)+' KG / '+fmt(x*F,1)+' LB';}
function splitT(en,es){return prefs.language==='es'?es:en;}
function splitRender(){
 const host=$('splitRows');host.replaceChildren();
 splitRows.forEach((box,i)=>{
  const row=document.createElement('div');row.className='splitRow';
  row.innerHTML='<span class="splitIndex">'+(i+1)+'</span><label><span class="srOnly">'+splitT("Gross box ","Bruto de caja ")+(i+1)+'</span><input type="text" inputmode="decimal" aria-label="'+splitT("Box ","Caja ")+(i+1)+splitT(" Gross"," bruto")+'" placeholder="'+splitT("Gross","Bruto")+'"></label><label><span class="srOnly">'+splitT("Tare box ","Tara de caja ")+(i+1)+'</span><input type="text" inputmode="decimal" aria-label="'+splitT("Box ","Caja ")+(i+1)+splitT(" Tare"," tara")+'" placeholder="'+splitT("Tare","Tara")+'"></label><output class="splitNet" aria-label="'+splitT("Box ","Caja ")+(i+1)+splitT(" Net Weight"," peso neto")+'">—</output><button type="button" class="secondary splitRemove" aria-label="'+splitT("Remove box ","Eliminar caja ")+(i+1)+'">'+icon('trash-2')+'</button>';
  const inputs=row.querySelectorAll('input');inputs[0].value=box.gross;inputs[1].value=box.tare;
  inputs.forEach((el,k)=>{const key=k===0?'gross':'tare';el.addEventListener('input',()=>{box[key]=el.value;splitCalculate();});el.addEventListener('blur',()=>{const value=splitNum(el.value);if(value!==null){box[key]=fmt(value,1);el.value=box[key];}splitCalculate();});});
  row.querySelector('button').addEventListener('click',()=>{if(splitRows.length<=1)return;splitRows.splice(i,1);splitRender();});
  host.append(row);
 });
 splitCalculate();
}
function splitCalculate(){
 const target=splitNum($('splitTarget').value),result=$('splitResults'),total=$('splitTotal');
 const valid=splitRows.map((b,i)=>({i,gross:splitNum(b.gross),tare:splitNum(b.tare)}));
 const entered=valid.filter(x=>x.gross!==null||x.tare!==null);
 const netOutputs=$('splitRows').querySelectorAll('.splitNet');
 valid.forEach((x,i)=>{const net=x.gross!==null&&x.tare!==null&&x.gross>=x.tare?x.gross-x.tare:null;if(netOutputs[i])netOutputs[i].textContent=net===null?'—':fmt(net,1);});

 if(!entered.length){total.textContent=splitT("Total Net: —","Neto total: —");result.innerHTML='<p class="muted">'+splitT('Enter Gross and Tare weights to calculate the split.',"Ingresa los pesos bruto y tara para calcular la distribución.")+'</p>';return;}
 if(entered.some(x=>x.gross===null||x.tare===null||x.tare>x.gross)){
  total.textContent='';result.innerHTML='<p class="error">'+splitT('Each entered box needs valid Gross and Tare; Tare cannot exceed Gross.',"Cada caja necesita pesos bruto y tara válidos; la tara no puede superar el bruto.")+'</p>';return;
 }
 const boxes=entered.map(x=>({...x,net:x.gross-x.tare}));
 const totalNet=boxes.reduce((s,x)=>s+x.net,0);
 total.innerHTML='<span class="splitTotalLabel">'+splitT('Total Net',"Neto total")+'</span><strong class="splitTotalKg">'+fmt(totalNet,1)+' KG</strong><span class="splitTotalLb">'+fmt(totalNet*F,1)+' LB</span><span class="muted tiny">'+boxes.length+' '+(boxes.length===1?splitT('box entered',"caja ingresada"):splitT('boxes entered',"cajas ingresadas"))+'</span>';
 if(target===null||target<=0){result.innerHTML='<p class="muted">'+splitT('Enter Required PO NET to calculate the allocation.',"Ingresa el Neto requerido del PO para calcular la distribución.")+'</p>';return;}
 if(totalNet+1e-8<target){result.innerHTML='<p class="error">'+splitT('Short ',"Faltan ")+splitWeight(target-totalNet)+splitT(' for the PO. Add more boxes or correct the weights.'," para el PO. Agrega más cajas o corrige los pesos.")+'</p>';return;}
 let remaining=target,split=null;
 for(const box of boxes){if(remaining>box.net+1e-8){remaining-=box.net;continue;}split={...box,poNet:Math.max(0,remaining),returnNet:Math.max(0,box.net-remaining)};break;}
 if(!split){result.innerHTML='<p class="error">'+splitT('Unable to allocate the entered weights.',"No se pueden distribuir los pesos ingresados.")+'</p>';return;}
 const before=target-split.poNet;
 const row=(name,value)=>'<div class="detailrow splitBreakRow"><span class="splitBreakLabel">'+name+'</span><span class="splitBreakValues"><strong class="splitBreakKg">'+fmt(value,1)+' KG</strong><small class="splitBreakLb">'+fmt(value*F,1)+' LB</small></span></div>';
 result.innerHTML='<p class="muted tiny">'+splitT('Box ',"Caja ")+(split.i+1)+' · '+splitT('NET','Neto')+' '+splitWeight(split.net)+'</p>'+
 '<div class="splitCards"><div class="card mini"><strong>'+splitT('PO NET — Last Box',"Neto del PO — Última caja")+'</strong><div class="number">'+fmt(split.poNet,1)+' KG</div><p class="muted tiny">'+splitT('Gross on scale: ',"Bruto en báscula: ")+fmt(split.poNet+split.tare,1)+splitT(' KG (includes tare)'," KG (incluye tara)")+'</p></div>'+
 '<div class="card mini"><strong>'+splitT('RETURN NET',"Neto a devolver")+'</strong><div class="number">'+fmt(split.returnNet,1)+' KG</div><p class="muted tiny">'+splitT('Return Gross: ',"Bruto de devolución: ")+fmt(split.returnNet+split.tare,1)+splitT(' KG if using the same tare'," KG si se utiliza la misma tara")+'</p></div></div>'+
 '<details><summary>'+splitT('Calculation Breakdown','Desglose del cálculo')+'</summary>'+row(splitT("NET before last box","Neto antes de la última caja"),before)+row(splitT("Last box Gross","Bruto de última caja"),split.gross)+row(splitT("Last box Tare","Tara de última caja"),split.tare)+row(splitT("Last box NET","Neto de última caja"),split.net)+row(splitT("PO NET from last box","Neto del PO de última caja"),split.poNet)+row(splitT("NET to Return","Neto a devolver"),split.returnNet)+row(splitT("Total PO NET","Neto total del PO"),target)+'</details>'+
 (totalNet>target+split.returnNet+1e-8?'<p class="muted tiny">'+splitT('Additional boxes after the PO is filled are not included in the last-box return amount.',"Las cajas adicionales después de completar el PO no se incluyen en la devolución de la última caja.")+'</p>':'');
}
$('boxSplitHome').addEventListener('click',()=>{show('boxSplit');title(splitT('PO Weight Calculator',"Calculadora de peso del PO"),splitT('Gross / Tare / Net',"Bruto / Tara / Neto"));splitRender();});
$('splitTarget').addEventListener('input',splitCalculate);
$('splitAdd').addEventListener('click',()=>{splitRows.push({gross:'',tare:''});splitRender();});
$('splitReset').addEventListener('click',()=>{$('splitResetConfirm').hidden=false;});
$('splitCancelReset').addEventListener('click',()=>{$('splitResetConfirm').hidden=true;});
$('splitConfirmReset').addEventListener('click',()=>{splitRows.splice(0,splitRows.length,...Array.from({length:4},()=>({gross:'',tare:''})));$('splitTarget').value='';$('splitResetConfirm').hidden=true;splitRender();});

// Navigation
 $('homeShortcut').onclick=home;
 document.querySelectorAll('[data-line]').forEach(b=>b.onclick=()=>openLine(b.dataset.line));document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{
 if(sharedOrderLine()&&!$('calc').hidden){
  if(mode!==b.dataset.mode)openCalc(b.dataset.mode,{retainOrder:true});
  return;
 }
 openCalc(b.dataset.mode);
});$('comingBack').onclick=home;$('back').onclick=()=>{
 const view=document.querySelector('header').dataset.view;
 if(typeof quickFloatOrigin!=='undefined'&&quickFloatOrigin){backQuick();return;}
 if(view==='calc')back();
 else if(view==='bulkCalc')home();
 else if(view==='quick')backQuick();
 else if(view==='preferences')closePrefs();
 else if(view==='settings')$('closeSettings').click();
 else home();
};$('settingsBtn').onclick=openPrefs;$('closeSettings').onclick=()=>returnFromFormulaSettings();$('settingCrop').onchange=settingsFor;$('settingSeed').onchange=settingsFor;$('applySettings').onclick=saveSettings;$('restoreSettings').onclick=restoreSettings;
$('l1OverMode').addEventListener('input',calculate);
$('l1OverCustom').addEventListener('input',()=>{
 if(line==='1')$('l1OverMode').value='custom';
 calculate();
});
$('samplesToggle').onclick=()=>{
 if(!$('samplesBody').hidden){finishCustomSamples();return;}
 $('samplesBody').hidden=false;
 if(!$('sampleRows').children.length)addSample();
 updateSampleToggle();
};
$('addSample').onclick=()=>line==='1'?addSample({qty:'1',weight:'',unit:'KG'}):addSample();$('extraMinus').onclick=()=>{extraManual=true;$('extra').value=Math.max(0,Number($('extra').value)-1);calculate();};$('extraPlus').onclick=()=>{extraManual=true;$('extra').value=Number($('extra').value)+1;calculate();};$('extra').oninput=()=>{extraManual=true;calculate();};$('save').onclick=capture;$('productionReset').onclick=()=>openResetConfirmation('line3');$('reset').onclick=()=>line==='1'?confirmLineReset():hasOperationDrafts(line)?openResetConfirmation('line3'):reset();$('calcId').addEventListener('input',()=>{saveLineDraft();saveOperationDraft();});$('calc').addEventListener('beforeinput',e=>{if(line==='1'&&e.target.matches('input[type=number]')&&e.data&&/[eE+\-]/.test(e.data))e.preventDefault();});
['crop','seedType','condition','packSize','packUnit','pc','regular','productionOverpack'].forEach(id=>$(id).addEventListener('input',calculate));$('ea').addEventListener('input',()=>{extraManual=false;calculate();});$('tare').addEventListener('input',()=>{tareConversion=null;calculate();});$('tareUnit').addEventListener('change',changeTareUnit);$('tareUnit').dataset.previous='KG';home();
// TEST release notes: each TEST build has its own seen key.
// Increment the build and update the notes with every future TEST release.
const RELEASE_KEY='production-calculator-whats-new-v2.6-test-build-73';
const releaseNotes={
 en:{title:"What's New · TEST Build 73",items:[
  "Production calculators and Quick Notes now follow the approved Phase 1 and Phase 2 workflows.",
  "Existing orders, drafts, notes, and offline data are preserved during updates."
 ],note:"TEST VERSION — NOT FOR PRODUCTION. Verify calculations before use.",close:"Continue"},
 es:{title:"Novedades · TEST Build 73",items:[
  "Las calculadoras de producción y Notas rápidas incluyen los flujos aprobados de las fases 1 y 2.",
  "Las actualizaciones conservan órdenes, borradores, notas y datos disponibles sin conexión."
 ],note:"VERSIÓN DE PRUEBA — NO USAR EN PRODUCCIÓN. Verifica los cálculos antes de usar.",close:"Continuar"}
};
let whatsNewPreviouslyFocused=null;
function showWhatsNew(){
  const t=releaseNotes[prefs.language==='es'?'es':'en'];
  $('whatsNewTitle').textContent=t.title;
  const list=$('whatsNewItems');list.replaceChildren();
  t.items.forEach(s=>{const li=document.createElement('li');li.textContent=s;list.appendChild(li)});
  $('whatsNewNote').textContent=t.note;
  $('whatsNewClose').textContent=t.close;
  whatsNewPreviouslyFocused=document.activeElement;
  $('whatsNewModal').hidden=false;
  $('whatsNewClose').focus();
}
function closeWhatsNew(){
  $('whatsNewModal').hidden=true;
  try{localStorage.setItem(RELEASE_KEY,'seen')}catch{}
  if(whatsNewPreviouslyFocused&&whatsNewPreviouslyFocused.isConnected)whatsNewPreviouslyFocused.focus();
}
// Install guide: static instructions work without network; QR links to the official production site.
const INSTALL_URL='https://jerrywebtools.github.io/Production-Calculator/';
const INSTALL_DISMISS_KEY='production-calculator-install-banner-dismissed';
const installCopy={
 en:{heading:'Install Prod Calc',intro:'Add Prod Calc to your phone’s Home Screen for quick access.',ios:'iPhone / iPad · Safari',android:'Android · Chrome',iosSteps:['Open Prod Calc in Safari.','Tap the Share button (square with arrow).','Choose Add to Home Screen.','Confirm the name Prod Calc and tap Add.'],androidSteps:['Open Prod Calc in Chrome.','Tap the three-dot menu.','Choose Install app or Add to Home screen.','Confirm the installation.'],qr:'Scan to open Prod Calc',qrNote:'This QR code opens the official app (not the test version).',open:'Open official Prod Calc',copy:'Copy link',copied:'Link copied',banner:'Want faster access? Add Prod Calc to your Home Screen.',show:'Show Instructions',dismiss:'Not Now'},
 es:{heading:'Instalar Prod Calc',intro:'Agrega Prod Calc a la pantalla de inicio de tu teléfono para abrirla fácilmente.',ios:'iPhone / iPad · Safari',android:'Android · Chrome',iosSteps:['Abre Prod Calc en Safari.','Toca Compartir (cuadro con flecha).','Selecciona Agregar a pantalla de inicio.','Confirma el nombre Prod Calc y toca Agregar.'],androidSteps:['Abre Prod Calc en Chrome.','Toca el menú de tres puntos.','Selecciona Instalar app o Agregar a pantalla principal.','Confirma la instalación.'],qr:'Escanea para abrir Prod Calc',qrNote:'Este código QR abre la aplicación oficial (no la versión de pruebas).',open:'Abrir Prod Calc oficial',copy:'Copiar enlace',copied:'Enlace copiado',banner:'¿Quieres acceso rápido? Agrega Prod Calc a tu pantalla de inicio.',show:'Ver instrucciones',dismiss:'Ahora no'}
};
function applyInstallCopy(){
 const v=installCopy[prefs.language==='es'?'es':'en'];
 for(const [id,key] of [['installHeading','heading'],['installIntro','intro'],['installIosTitle','ios'],['installAndroidTitle','android'],['installQrTitle','qr'],['installQrNote','qrNote'],['installLink','open'],['installCopy','copy'],['installBannerText','banner'],['installBannerShow','show'],['installBannerDismiss','dismiss']])$(id).textContent=v[key];
 for(const [id,key] of [['installIosSteps','iosSteps'],['installAndroidSteps','androidSteps']]){const el=$(id);el.replaceChildren();v[key].forEach(step=>{const li=document.createElement('li');li.textContent=step;el.append(li)});}
}
function standaloneInstall(){return window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true;}
function showInstallBanner(){let dismissed=false;try{dismissed=localStorage.getItem(INSTALL_DISMISS_KEY)==='yes'}catch{}$('installBanner').hidden=standaloneInstall()||dismissed;}
$('installBannerShow').addEventListener('click',()=>{openPrefs();$('installHeading').scrollIntoView({block:'center',behavior:'smooth'});});
$('installBannerDismiss').addEventListener('click',()=>{$('installBanner').hidden=true;try{localStorage.setItem(INSTALL_DISMISS_KEY,'yes')}catch{}});
$('installCopy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(INSTALL_URL);$('installCopyStatus').textContent=installCopy[prefs.language==='es'?'es':'en'].copied}catch{window.prompt('Copy URL:',INSTALL_URL)}});
// Manual refresh: check connectivity and request the latest service worker before reloading.
// Does not clear localStorage, IndexedDB, or saved calculator history.
const refreshText={
 en:{heading:'Refresh App',help:'Reload Prod Calc to get the latest published files. Requires internet. Your saved calculations and settings stay on this device.',button:'Refresh App',working:'Checking for updated files…',offline:'Unable to reach the app server. Check your connection and try again.',failed:'Could not refresh. Please try again when connected.'},
 es:{heading:'Actualizar aplicación',help:'Vuelve a cargar Prod Calc para obtener los archivos más recientes. Requiere internet. Tus cálculos y ajustes guardados permanecen en este dispositivo.',button:'Actualizar aplicación',working:'Buscando archivos actualizados…',offline:'No se pudo conectar al servidor. Revisa tu conexión e inténtalo de nuevo.',failed:'No se pudo actualizar. Inténtalo de nuevo cuando tengas conexión.'}
};
function applyRefreshCopy(){const t=refreshText[prefs.language==='es'?'es':'en'];$('refreshHeading').textContent=t.heading;$('refreshHelp').textContent=t.help;if(!$('refreshAppBtn').disabled)$('refreshAppBtn').innerHTML=icon('refresh-cw')+' '+t.button;}
$('prefLanguage').addEventListener('change',applyRefreshCopy);
applyRefreshCopy();

$('refreshAppBtn').addEventListener('click',async()=>{
 const t=refreshText[prefs.language==='es'?'es':'en'];
 const btn=$('refreshAppBtn'),status=$('refreshAppStatus');
 btn.disabled=true;status.textContent=t.working;
 try{
  // This request must reach the server; a cached/offline fallback is not enough.
  const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),10000);
  let response;
  try{response=await fetch('./index.html?refresh_check='+Date.now(),{cache:'no-store',signal:controller.signal});}finally{clearTimeout(timeout)}
  if(!response.ok||response.type==='opaque')throw Error('unavailable');
  if('serviceWorker' in navigator){const reg=await navigator.serviceWorker.getRegistration();if(reg)await reg.update();}
  const url=new URL(window.location.href);url.searchParams.set('refresh',Date.now().toString());
  window.location.replace(url.toString());
 }catch(error){status.textContent=t.offline;btn.disabled=false;btn.textContent=t.button;}
});
$('whatsNewPrefs').addEventListener('click',showWhatsNew);
$('prefLanguage').addEventListener('change',applyInstallCopy);
applyInstallCopy();showInstallBanner();
$('whatsNewOpen').addEventListener('click',showWhatsNew);
$('whatsNewClose').addEventListener('click',closeWhatsNew);
$('whatsNewModal').addEventListener('click',e=>{if(e.target===$('whatsNewModal'))closeWhatsNew()});
document.addEventListener('keydown',e=>{if(!$('whatsNewModal').hidden){if(e.key==='Escape')closeWhatsNew();if(e.key==='Tab'){e.preventDefault();$('whatsNewClose').focus()}}});
try{if(localStorage.getItem(RELEASE_KEY)!=='seen')showWhatsNew()}catch{showWhatsNew()}

// TEST build update discovery: version.json is fetched from the network, not local storage.
// A build is advertised only after the hosting server returns a different build id.
// The discovery ID matches version.json.build and retains the prefix expected
// by installed v2.5 clients. Release labels use the separate v2.6 version.
const LOCAL_TEST_BUILD='v2.5-test-build-73';
const updateCopy={
 en:{title:'Update Available',description:'A newer TEST build is available.',button:'Update Now',working:'Installing update…',retry:'Could not finish updating. Check your connection and try again.'},
 es:{title:'Actualización disponible',description:'Hay una versión más reciente de TEST.',button:'Actualizar ahora',working:'Instalando actualización…',retry:'No se pudo completar la actualización. Revisa tu conexión e inténtalo de nuevo.'}
};
let remoteTestBuild=null,updateInProgress=false,lastUpdateCheck=0;
function renderUpdateBanner(){
 const t=updateCopy[prefs.language==='es'?'es':'en'];
 $('updateBannerTitle').textContent=t.title;$('updateBannerDescription').textContent=t.description;
 if(!updateInProgress)$('updateNowBtn').textContent=t.button;
 $('updateBanner').hidden=!(remoteTestBuild&&Number(remoteTestBuild.split('-').pop())>Number(LOCAL_TEST_BUILD.split('-').pop()));
}
async function fetchRemoteTestBuild(){
 const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),9000);
 try{
  const response=await fetch('./version.json?update_check='+Date.now(),{cache:'no-store',signal:abort.signal});
  if(!response.ok||response.type==='opaque')throw Error('network');
  const data=await response.json();
  if(!data||typeof data.build!=='string'||!/^v2\.\d+-test-build-\d+$/.test(data.build))throw Error('invalid version');
  return data.build;
 }finally{clearTimeout(timeout)}
}
async function checkForTestUpdates(force=false){
 if(updateInProgress||(!force&&Date.now()-lastUpdateCheck<60000))return;
 lastUpdateCheck=Date.now();
 try{remoteTestBuild=await fetchRemoteTestBuild();renderUpdateBanner();}catch{/* Offline or server unavailable: do not announce a speculative update. */}
}
$('updateNowBtn').addEventListener('click',async()=>{
 if(updateInProgress)return;
 const t=updateCopy[prefs.language==='es'?'es':'en'];
 updateInProgress=true;$('updateNowBtn').disabled=true;$('updateNowBtn').textContent=t.working;
 $('updateBannerStatus').textContent='';
 try{
  // Reconfirm online, so we never claim success from an offline cache.
  const published=await fetchRemoteTestBuild();
  if(Number(published.split('-').pop())<=Number(LOCAL_TEST_BUILD.split('-').pop())){remoteTestBuild=null;renderUpdateBanner();return;}
  if('serviceWorker' in navigator){
   const reg=await navigator.serviceWorker.getRegistration();
   if(reg){await reg.update();if(reg.waiting)reg.waiting.postMessage({type:'SKIP_WAITING'});}
  }
  // A cache-busted navigation fetches the new HTML; SW uses network-first.
  const next=new URL(location.href);next.searchParams.set('updated',Date.now().toString());
  location.replace(next.toString());
 }catch(e){$('updateBannerStatus').textContent=t.retry;}
 finally{updateInProgress=false;$('updateNowBtn').disabled=false;renderUpdateBanner();}
});
$('prefLanguage').addEventListener('change',renderUpdateBanner);
renderUpdateBanner();
window.addEventListener('pageshow',()=>checkForTestUpdates(true));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkForTestUpdates(true)});
window.addEventListener('online',()=>checkForTestUpdates(true));
setInterval(()=>{if(!document.hidden)checkForTestUpdates()},5*60*1000);
if('serviceWorker' in navigator && location.protocol==='https:') navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>reg.update()).catch(()=>{});
checkForTestUpdates(true);
})();

// Keep the compact bar and the focused controls above an on-screen keyboard.
if(window.visualViewport){
 const placeNav=()=>{
  const editing=document.activeElement?.matches('input,textarea,[contenteditable="true"]');
  const viewport=window.visualViewport;
  const inset=editing&&viewport.scale===1?Math.max(0,innerHeight-viewport.height-viewport.offsetTop):0;
  const keyboardOpen=editing&&inset>100;
  document.documentElement.classList.toggle('keyboard-open',keyboardOpen);
  document.documentElement.style.setProperty('--keyboard-inset',keyboardOpen?inset+'px':'0px');
  if(keyboardOpen){
   const focused=document.activeElement,rect=focused.getBoundingClientRect();
   const visibleBottom=viewport.offsetTop+viewport.height;
   if(rect.bottom>visibleBottom)focused.scrollIntoView({block:'nearest'});
  }
 };
 window.visualViewport.addEventListener('resize',placeNav);
 window.visualViewport.addEventListener('scroll',placeNav);
 document.addEventListener('focusin',placeNav);
 document.addEventListener('focusout',()=>requestAnimationFrame(placeNav));
 window.addEventListener('pageshow',placeNav);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)placeNav()});
}
