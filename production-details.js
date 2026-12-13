'use strict';

(() => {
  const HOUR = 3600000;
  const breaks = [[8, 0, 15], [10, 30, 30], [13, 0, 15]];
  const point = () => ({time:'', date:'', fixed:false, captured:null, timestamp:null});
  const period = () => ({start:point(), finish:point(), comments:''});
  const empty = () => ({prep:period(), run:[period()], clean:period(), down:[period()], manual:null});
  const hours = value => (Math.round(value / 36000) / 100).toFixed(2);

  function localDay(value) {
    const date = new Date(value);
    const pad = n => String(n).padStart(2, '0');
    return [date.getFullYear(), pad(date.getMonth()+1), pad(date.getDate())].join('-');
  }

  function dateAt(day, hour = 12, minute = 0) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return NaN;
    const [year, month, date] = day.split('-').map(Number);
    const result = new Date(2000, 0, 1, hour, minute);
    result.setFullYear(year, month-1, date);
    return localDay(result) === day && result.getHours() === hour && result.getMinutes() === minute ? +result : NaN;
  }

  function nextDay(day) {
    const date = new Date(dateAt(day));
    date.setDate(date.getDate()+1);
    return localDay(date);
  }

  function clock(text) {
    const match = /^\s*(1[0-2]|0?[1-9]):([0-5]\d)\s*([ap])\.?m?\.?\s*$/i.exec(text);
    return match ? [Number(match[1]) % 12 + (match[3].toLowerCase() === 'p' ? 12 : 0), Number(match[2])] : null;
  }

  function displayClock(hour, minute) {
    return `${hour % 12 || 12}:${String(minute).padStart(2,'0')} ${hour < 12 ? 'AM' : 'PM'}`;
  }

  function stamp(entry) {
    const parsed = clock(entry.time);
    if (!parsed) return NaN;
    // A Now capture retains the original seconds and the exact offset on DST transitions.
    if (Number.isFinite(entry.captured)) return entry.captured;
    if (Number.isFinite(entry.timestamp)) return entry.timestamp;
    return dateAt(entry.date, ...parsed);
  }

  function updateDate(row, side, anchor) {
    const entry = row[side];
    entry.captured = null;
    entry.timestamp = null;
    if (entry.time && !entry.date) entry.date = anchor;
    const finish = row.finish;
    if (!finish.fixed && finish.time && row.start.date) {
      const previousDate = finish.date;
      finish.date = row.start.date;
      const startStamp = stamp(row.start);
      const finishClock = clock(finish.time);
      if (finishClock && Number.isFinite(startStamp)) {
        const start = new Date(startStamp);
        if (finishClock[0]*60 + finishClock[1] < start.getHours()*60 + start.getMinutes()) {
          finish.date = nextDay(row.start.date);
        }
      }
      if (previousDate !== finish.date) {
        finish.timestamp = null;
        if (Number.isFinite(stamp(finish))) finish.timestamp = stamp(finish);
      }
    }
    if (Number.isFinite(stamp(entry))) entry.timestamp = stamp(entry);
  }

  function range(row) {
    const start = stamp(row.start), finish = stamp(row.finish);
    if (row.start.time && !Number.isFinite(start) || row.finish.time && !Number.isFinite(finish)) {
      return {error:'invalidTime'};
    }
    if (!row.start.time || !row.finish.time) return {};
    return finish < start ? {error:'invalidOrder'} : {interval:[start, finish]};
  }

  function sum(intervals) {
    return intervals.reduce((total, [start, finish]) => total + finish - start, 0);
  }

  function union(intervals) {
    const merged = [];
    for (const [start, finish] of intervals.filter(([a,b]) => a < b).sort((a,b) => a[0]-b[0])) {
      const previous = merged.at(-1);
      if (previous && start <= previous[1]) previous[1] = Math.max(previous[1], finish);
      else merged.push([start, finish]);
    }
    return merged;
  }

  function scheduled(intervals) {
    let total = 0;
    for (const [start, finish] of union(intervals)) {
      const last = localDay(finish);
      for (let day = localDay(start); day <= last; day = nextDay(day)) {
        for (const [hour, minute, duration] of breaks) {
          const from = dateAt(day, hour, minute);
          total += Math.max(0, Math.min(finish, from + duration*60000) - Math.max(start, from));
        }
      }
    }
    return total;
  }

  function deduction(value, elapsed) {
    if (typeof value !== 'string' || !/^\d*(?:[.,]\d+)?$/.test(value) || !value) return null;
    const milliseconds = Number(value.replace(',','.')) * HOUR;
    return Number.isFinite(milliseconds) && milliseconds <= elapsed ? milliseconds : null;
  }

  function calculate(data) {
    const prep = range(data.prep), run = data.run.map(range), clean = range(data.clean);
    const stage = [prep, ...run, clean];
    const raw = rows => rows.flatMap(row => row.interval ? [row.interval] : []);
    const intervals = raw(stage), covered = union(intervals);
    const elapsed = sum(intervals);
    const overlap = sum(covered) < elapsed;
    const runCoverage = union(raw(run));
    const down = data.down.map(row => {
      const event = range(row);
      if (!event.interval) return event;
      const [start, finish] = event.interval;
      return runCoverage.some(([a,b]) => start >= a && finish <= b) ? event : {error:'outsideRun'};
    });
    const auto = scheduled(covered);
    const manual = data.manual === null ? auto : deduction(data.manual, elapsed);
    return {
      prep, run, clean, down, elapsed, overlap, auto, manual,
      downtime:sum(union(raw(down))),
      runTotal:sum(runCoverage),
      net:overlap || stage.some(row => row.error) || manual === null ? null : elapsed - manual
    };
  }

  const model = {empty, period, hours, localDay, nextDay, dateAt, clock, displayClock, stamp, updateDate, range, deduction, scheduled, calculate};
  if (typeof module === 'object' && module.exports) module.exports = model;
  if (typeof document !== 'object') return;

  const panel = document.getElementById('productionDetails');
  const content = panel.querySelector('.productionBody');
  const strings = {
    details:['Production Details','Detalles de producción'],
    prep:['Prep Time','Tiempo de preparación'],
    run:['Run Time','Tiempo de producción'],
    clean:['Cleandown Time','Tiempo de limpieza'],
    down:['Downtime','Tiempo de paro'],
    results:['Production Results','Resultados de producción'],
    total:['Total Process Time','Tiempo total del proceso'],
    breaks:['Breaks & Lunch','Descansos y comida'],
    start:['Start Time','Hora de inicio'],
    finish:['Finish Time','Hora de finalización'],
    elapsed:['Total Hours','Horas totales'],
    now:['Now','Ahora'],
    edit:['Edit','Editar'],
    addRun:['Add Period','Agregar periodo'],
    addDown:['Add Downtime Event','Agregar evento de paro'],
    prepHelp:['Time spent preparing the line for production.','Tiempo dedicado a preparar la línea para la producción.'],
    runHelp:['From production start until treating is complete, including operational downtime.','Desde el inicio de la producción hasta que termina el tratamiento, incluido el tiempo de paro.'],
    cleanHelp:['Time spent cleaning the line after production.','Tiempo dedicado a limpiar la línea después de la producción.'],
    downHelp:['Record operational stops during production. Exclude scheduled breaks and lunch.','Registra los paros operativos durante la producción. Excluye los descansos y la comida programados.'],
    comment:['Comments (optional)','Comentarios (opcional)'],
    dates:['Dates','Fechas'],
    startDate:['Start Date','Fecha de inicio'],
    finishDate:['Finish Date','Fecha de finalización'],
    period:['Period','Periodo'],
    event:['Event','Evento'],
    remove:['Remove','Eliminar'],
    cumulative:['Cumulative Run Time','Tiempo de producción acumulado'],
    downTotal:['Total Downtime','Tiempo de paro total'],
    automatic:['Automatically excluded','Excluidos automáticamente'],
    adjusted:['Manually adjusted','Ajustados manualmente'],
    formula:['Calculation Formula','Fórmula de cálculo'],
    formulaLabels:['Prep + Run + Cleandown − Breaks & Lunch','Preparación + Producción + Limpieza − Descansos y comida'],
    rounded:['Totals use unrounded times.','Los totales usan tiempos sin redondear.'],
    invalidTime:['Enter a valid time using AM or PM.','Ingresa una hora válida con AM o PM.'],
    invalidOrder:['Finish must be on or after Start.','La finalización debe ser posterior o igual al inicio.'],
    outsideRun:['This event falls outside the recorded run time and is excluded.','Este evento queda fuera del tiempo de producción registrado y se excluye.'],
    overlap:['Prep, run periods, and cleandown cannot overlap.','La preparación, los periodos de producción y la limpieza no pueden superponerse.'],
    badDeduction:['Enter a nonnegative deduction no greater than the recorded process time.','Ingresa una deducción no negativa que no supere el tiempo de proceso registrado.'],
    hours:['Deduction (decimal hours)','Deducción (horas decimales)'],
    save:['Save','Guardar'],
    cancel:['Cancel','Cancelar'],
    restore:['Use automatic deduction','Usar deducción automática']
  };
  let lang = 'en', data = empty(), persist = () => {};
  const t = key => strings[key][lang === 'es' ? 1 : 0];
  const icon = name => window.ProdIcons.render(name);
  const groups = () => ({prep:[data.prep], run:data.run, clean:[data.clean], down:data.down});
  const hoursLabel = value => hours(value) + ' HR';

  function rowTemplate(kind, index, multiple) {
    const identified = multiple && (kind === 'run' || kind === 'down');
    const name = t(kind==='run'?'period':'event');
    const remove = `<button type="button" class="qsReset prodRemove" aria-label="${t('remove')} ${name} ${index+1}">${icon('trash-2')}</button>`;
    const headings = identified ? `<strong>${name} ${index+1}</strong>${remove}` : kind==='down' ? remove : '';
    return `<div class="productionPeriod" data-stage="${kind}" data-period="${index}">
      <div class="productionPeriodHead" ${identified?'':'hidden'}>${headings}</div>
      <div class="productionTimeGrid">
        ${['start','finish'].map(side => `<div class="productionTimeField">
          <label for="prod-${kind}-${index}-${side}">${t(side)}</label>
          <div class="productionTimeControl"><input id="prod-${kind}-${index}-${side}" data-time="${side}" autocomplete="off" spellcheck="false" placeholder="h:mm AM" maxlength="12"><button type="button" class="qsReset prodNow" data-now="${side}" aria-label="${t(side)} · ${t('now')}">${t('now')}</button></div>
        </div>`).join('')}
        <div class="productionElapsed"><span>${t('elapsed')}</span><output class="productionOutput" aria-label="${t('elapsed')}">0.00</output></div>
      </div>
      <input class="prodComment" aria-label="${t('comment')}" placeholder="${t('comment')}" autocomplete="off">
      <button type="button" class="qsReset prodDatesToggle" aria-expanded="false" hidden>${t('dates')}</button>
      <div class="productionDates" hidden>
        <label>${t('startDate')}<input type="date" data-day="start"></label>
        <label>${t('finishDate')}<input type="date" data-day="finish"></label>
      </div>
      <p class="productionError" aria-live="polite" hidden></p>
    </div>`;
  }

  function resultTemplate() {
    return `<section class="productionResults qsResultPanel">
      <h3>${t('results')}</h3>
      <div class="qsTotalCard">
        <div class="productionResultPair">
          <div><strong>${t('total')}</strong><div id="productionNet" class="qsTotalNumber">0.00 HR</div></div>
          <div class="productionDeduction"><strong>${t('breaks')}</strong>
            <div class="productionDeductionRow"><strong id="productionBreaks">0.00 HR</strong><button type="button" id="productionEdit" class="qsReset" aria-expanded="false">${t('edit')}</button></div>
            <span id="productionBreakStatus" class="qsMeaning"></span>
          </div>
        </div>
        <form class="productionBreakForm" hidden>
          <label for="productionManual">${t('hours')}</label>
          <input id="productionManual" inputmode="decimal" autocomplete="off">
          <div class="actions"><button class="qsReset" type="submit">${t('save')}</button>
          <button class="qsReset" type="button" id="productionAuto">${t('restore')}</button>
          <button class="qsReset" type="button" id="productionCancel">${t('cancel')}</button></div>
          <p id="productionManualError" class="productionError" aria-live="polite" hidden>${t('badDeduction')}</p>
        </form>
        <div class="l1FormulaBox"><strong>${t('formula')}</strong>
          <div>${t('formulaLabels')}</div><div id="productionFormula"></div>
          <small id="productionRounding" hidden>${t('rounded')}</small>
        </div>
        <p id="productionError" class="productionError" aria-live="polite" hidden></p>
      </div>
      <div class="qsSmallCards">
        ${[['prep','prep'],['run','run'],['clean','clean'],['down','downTotal']].map(([key,label])=>`<div class="qsSmallCard"><span>${t(label)}</span><div class="qsSmallNumber" data-production-result="${key}"></div></div>`).join('')}
      </div>
    </section>`;
  }

  function render() {
    panel.querySelector('.qsInfoHeading strong').textContent = t('details');
    content.innerHTML = Object.entries(groups()).map(([kind,rows])=>`<section class="productionStage">
      <h3>${t(kind)}</h3><p>${t(kind+'Help')}</p>
      ${rows.map((row,index)=>rowTemplate(kind,index,rows.length>1)).join('')}
      ${kind==='run'||kind==='down'?`<button class="qsReset productionAdd" type="button" data-add="${kind}">${icon('plus')} ${t(kind==='run'?'addRun':'addDown')}</button>`:''}
      ${kind==='run'&&rows.length>1||kind==='down'?`<div class="productionAggregate"><strong>${t(kind==='run'?'cumulative':'downTotal')}</strong> <span data-aggregate="${kind}"></span></div>`:''}
    </section>`).join('') + resultTemplate();
    for (const el of content.querySelectorAll('.productionPeriod')) {
      const row = getRow(el);
      for (const side of ['start','finish']) el.querySelector(`[data-time="${side}"]`).value = row[side].time;
      el.querySelector('.prodComment').value = row.comments;
    }
    refresh();
  }

  const find = selector => content.querySelector(selector);
  const getRow = el => groups()[el.dataset.stage][Number(el.dataset.period)];

  function refresh() {
    const result = calculate(data);
    const prep = sum(result.prep.interval ? [result.prep.interval] : []);
    const clean = sum(result.clean.interval ? [result.clean.interval] : []);
    const results = {prep, run:result.runTotal, clean, down:result.downtime};
    for (const [key,value] of Object.entries(results)) {
      find(`[data-production-result="${key}"]`).textContent = hoursLabel(value);
      const total = find(`[data-aggregate="${key}"]`);
      if (total) total.textContent = hoursLabel(value);
    }
    for (const el of content.querySelectorAll('.productionPeriod')) {
      const {stage,period:index} = el.dataset;
      const detail = Array.isArray(result[stage]) ? result[stage][index] : result[stage];
      const row = getRow(el);
      el.querySelector('output').value = detail.error ? '—' : hours(detail.interval ? sum([detail.interval]) : 0);
      const message = el.querySelector('.productionError');
      message.hidden = !detail.error;
      message.textContent = detail.error ? t(detail.error) : '';
      const dateToggle = el.querySelector('.prodDatesToggle');
      const needed = row.start.date && row.finish.date && row.start.date !== row.finish.date ||
        (stage === 'run' || stage === 'down') && data[stage].length > 1;
      const showDates = needed || dateToggle.getAttribute('aria-expanded') === 'true';
      dateToggle.hidden = needed || !(row.start.time || row.finish.time || showDates);
      if (stage === 'down' && data.down.length === 1) {
        el.querySelector('.productionPeriodHead').hidden = !(row.start.time || row.finish.time || row.comments);
      }
      el.querySelector('.productionDates').hidden = !showDates;
      for (const side of ['start','finish']) el.querySelector(`[data-day="${side}"]`).value = row[side].date;
    }
    find('#productionNet').textContent = result.net === null ? '—' : hoursLabel(result.net);
    find('#productionBreaks').textContent = result.manual === null ? '—' : hoursLabel(result.manual);
    find('#productionBreakStatus').textContent = t(data.manual === null ? 'automatic' : 'adjusted');
    const error = result.overlap ? 'overlap' : result.manual === null ? 'badDeduction' : null;
    find('#productionError').hidden = !error;
    find('#productionError').textContent = error ? t(error) : '';
    const rounded = [prep, result.runTotal, clean, result.manual ?? 0].map(value => Math.round(value/36000));
    const approximate = result.net !== null && rounded[0]+rounded[1]+rounded[2]-rounded[3] !== Math.round(result.net/36000);
    find('#productionRounding').hidden = !approximate;
    find('#productionFormula').textContent = result.net === null ? '—' :
      `${hours(prep)} + ${hours(result.runTotal)} + ${hours(clean)} − ${hours(result.manual)} ${approximate?'≈':'='} ${hoursLabel(result.net)}`;
    return result;
  }

  function anchorFor(el, side) {
    const today = localDay(Date.now());
    const rows = groups()[el.dataset.stage];
    const current = getRow(el);
    const previous = rows[Number(el.dataset.period)-1];
    return side==='finish' && current.start.date || previous?.finish.date ||
      (el.dataset.stage==='clean' && data.run.at(-1).finish.date) ||
      (el.dataset.stage==='run' && data.prep.finish.date) ||
      (el.dataset.stage==='down' && data.run[0].start.date) || today;
  }

  function changed() {
    refresh();
    persist();
  }

  content.addEventListener('input', event => {
    const target = event.target;
    const el = target.closest('.productionPeriod');
    if (!el) return;
    const row = getRow(el);
    if (target.matches('.prodComment')) { row.comments = target.value; changed(); return; }
    const {time,day} = target.dataset;
    const side = time || day;
    if (time) row[side].time = target.value;
    if (day) {
      row[side].date = target.value;
      row[side].fixed = Boolean(target.value);
    }
    updateDate(row,side,anchorFor(el,side));
    changed();
  });

  content.addEventListener('change', event => {
    const side = event.target.dataset.time;
    if (!side) return;
    const entry = getRow(event.target.closest('.productionPeriod'))[side];
    const parsed = clock(entry.time);
    if (parsed) event.target.value = entry.time = displayClock(...parsed);
    persist();
  });

  function toggleEdit(open) {
    find('.productionBreakForm').hidden = !open;
    find('#productionManualError').hidden = true;
    find('#productionEdit').setAttribute('aria-expanded', String(open));
    if (open) {
      find('#productionManual').value = data.manual ?? hours(calculate(data).auto);
      find('#productionManual').focus();
    } else find('#productionEdit').focus();
  }

  content.addEventListener('submit', event => {
    event.preventDefault();
    const value = find('#productionManual').value.trim();
    if (deduction(value,calculate(data).elapsed) === null) {
      find('#productionManualError').hidden = false;
      return;
    }
    data.manual = value;
    toggleEdit(false);
    changed();
  });

  content.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const add = button.dataset.add;
    if (add) {
      data[add].push(period());
      render();
      find(`[data-stage="${add}"][data-period="${data[add].length-1}"] input`).focus();
      persist();
      return;
    }
    if (button.id === 'productionEdit' || button.id === 'productionCancel') {
      toggleEdit(button.id === 'productionEdit' && find('.productionBreakForm').hidden);
      return;
    }
    if (button.id === 'productionAuto') {
      data.manual = null;
      toggleEdit(false);
      changed();
      return;
    }
    const el = button.closest('.productionPeriod');
    if (!el) return;
    if (button.matches('.prodRemove')) {
      const rows = data[el.dataset.stage];
      rows.splice(Number(el.dataset.period),1);
      if (!rows.length) rows.push(period());
      render();
      find(`[data-add="${el.dataset.stage}"]`).focus();
      persist();
      return;
    }
    if (button.matches('.prodDatesToggle')) {
      const open = el.querySelector('.productionDates').hidden;
      button.setAttribute('aria-expanded', String(open));
      refresh();
      return;
    }
    const side = button.dataset.now;
    if (side) {
      const row = getRow(el);
      const now = new Date();
      const time = displayClock(now.getHours(),now.getMinutes());
      row[side] = {time, date:localDay(now), fixed:true, captured:+now};
      if (side==='start' && !row.finish.fixed) updateDate(row,'finish',localDay(now));
      el.querySelector(`[data-time="${side}"]`).value = time;
      changed();
    }
  });

  window.ProdDetails = {
    wire(save) { persist = save; },
    setVisible(visible) { panel.hidden = !visible; },
    localize(language) { if (lang !== language) { lang = language; render(); } },
    snapshot() { return structuredClone(data); },
    restore(saved) { data = saved ? structuredClone(saved) : empty(); panel.open = false; render(); }
  };
  render();
})();
