'use strict';

(() => {
  const key = 'production-calculator-quick-notes-v1';
  const button = document.getElementById('quickNotesLaunch');
  const dialog = document.getElementById('quickNotes');
  const list = dialog.querySelector('.quickNotesList');
  const editor = dialog.querySelector('textarea');
  const status = dialog.querySelector('.quickNotesStatus');
  const confirm = dialog.querySelector('.quickNotesConfirm');
  const form = dialog.querySelector('form');
  const language = {
    title:['Quick Notes','Notas rápidas'],
    privacy:['Keep confidential information out of your notes. Notes stay on this device.','No incluyas información confidencial. Las notas se quedan en este dispositivo.'],
    note:['Note','Nota'], save:['Save','Guardar'], cancel:['Cancel','Cancelar'],
    edit:['Edit','Editar'], delete:['Delete','Eliminar'], close:['Close','Cerrar'],
    empty:['No notes yet.','Todavía no hay notas.'],
    saved:['Note saved.','Nota guardada.'],
    deleted:['Note deleted.','Nota eliminada.'],
    failed:['Changes could not be saved on this device.','No se pudieron guardar los cambios en este dispositivo.'],
    confirm:['Delete this note?','¿Eliminar esta nota?'],
    line:['Line','Línea'], bulk:['Bulk Line','Línea a granel'], standalone:['Stand-Alone','Independiente'],
    quick:['Quick Calculator','Calculadora rápida'], quickSeed:['Quick Seed Calculator','Calculadora rápida de semillas'],
    boxSplit:['PO Weight Calculator','Calculadora de peso del PO']
  };
  let lang = 'en', context = {}, editing = null, deleting = null;
  const t = phrase => language[phrase][lang === 'es' ? 1 : 0];
  const icon = name => window.ProdIcons.render(name);

  function read() {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  }

  function write(notes) {
    try { localStorage.setItem(key,JSON.stringify(notes)); return true; }
    catch { status.textContent = t('failed'); return false; }
  }

  function contextLabel({view,line} = {}) {
    if (['quick','quickSeed','boxSplit'].includes(view)) return t(view);
    if (line === 'bulk' || line === 'standalone') return t(line);
    if (line === 'leg') return 'Leg';
    return line ? t('line') + ' ' + line : '';
  }

  function syncCopy() {
    button.setAttribute('aria-label',t('title'));
    button.title = t('title');
    for (const el of dialog.querySelectorAll('[data-note-copy]')) el.textContent = t(el.dataset.noteCopy);
    editor.placeholder = t('note');
    editor.setAttribute('aria-label',t('note'));
  }

  function action(name, note) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = 'secondary small';
    if (name === 'delete') element.classList.add('quickNoteDelete');
    element.dataset.action = name;
    element.dataset.id = note.id;
    element.setAttribute('aria-label',t(name));
    if (name === 'delete') element.title = t(name);
    element.innerHTML = icon(name === 'edit' ? 'pencil' : 'trash-2');
    if (name === 'edit') element.append(document.createTextNode(' '+t(name)));
    return element;
  }

  function renderList() {
    const notes = read();
    list.replaceChildren();
    if (!notes.length) {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.textContent = t('empty');
      list.append(empty);
    }
    for (const note of notes) {
      const item = document.createElement('article');
      const time = document.createElement('time');
      time.dateTime = new Date(note.timestamp).toISOString();
      time.textContent = new Intl.DateTimeFormat(lang,{dateStyle:'medium',timeStyle:'short',timeZone:note.timeZone}).format(note.timestamp);
      const tag = contextLabel(note.context);
      if (tag) time.append(document.createTextNode(' · '+tag));
      const text = document.createElement('p');
      text.textContent = note.text;
      const actions = document.createElement('div');
      actions.className = 'actions';
      actions.append(action('edit',note),action('delete',note));
      item.append(time,text,actions);
      list.append(item);
    }
  }

  function resetEditor() {
    editor.value = '';
    editing = null;
    dialog.querySelector('#quickNotesCancelEdit').hidden = true;
  }

  button.addEventListener('click', () => {
    status.textContent = '';
    deleting = null;
    confirm.hidden = true;
    resetEditor();
    syncCopy();
    renderList();
    dialog.showModal();
    editor.focus();
  });
  dialog.querySelector('#quickNotesClose').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => button.focus());
  dialog.querySelector('#quickNotesCancelEdit').addEventListener('click', () => { resetEditor(); editor.focus(); });

  form.addEventListener('submit', event => {
    event.preventDefault();
    const text = editor.value.trim();
    if (!text) return;
    const notes = read();
    const previous = notes.find(note=>note.id===editing);
    const record = previous ? {...previous,text} : {
      id:window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`,
      timestamp:Date.now(), timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone, context:{...context}, text
    };
    const updated = previous ? notes.map(note=>note.id===editing ? record : note) : [record,...notes];
    if (write(updated)) {
      resetEditor();
      renderList();
      status.textContent = t('saved');
      editor.focus();
    }
  });

  list.addEventListener('click', event => {
    const action = event.target.closest('[data-action]');
    if (!action) return;
    if (action.dataset.action === 'edit') {
      const note = read().find(note=>note.id===action.dataset.id);
      if (!note) return;
      editing = note.id;
      editor.value = note.text;
      dialog.querySelector('#quickNotesCancelEdit').hidden = false;
      editor.focus();
    } else {
      deleting = action;
      confirm.hidden = false;
      confirm.querySelector('[data-note-copy="cancel"]').focus();
    }
  });

  confirm.addEventListener('click', event => {
    const action = event.target.closest('button')?.dataset.noteCopy;
    if (!action || !deleting) return;
    if (action === 'cancel') {
      confirm.hidden = true;
      deleting.focus();
      deleting = null;
      return;
    }
    if (write(read().filter(note=>note.id!==deleting.dataset.id))) {
      if (editing === deleting.dataset.id) resetEditor();
      deleting = null;
      confirm.hidden = true;
      renderList();
      status.textContent = t('deleted');
      editor.focus();
    }
  });

  window.QuickNotes = {
    setContext(view,line) { context = {view,line}; button.hidden = view === 'brain'; },
    localize(language) { if (lang !== language) { lang = language; syncCopy(); } }
  };
  syncCopy();
})();
