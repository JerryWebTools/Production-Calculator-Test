'use strict';

(() => {
  const key = 'production-calculator-quick-notes-v1';
  const button = document.getElementById('quickNotesLaunch');
  const dialog = document.getElementById('quickNotes');
  const list = dialog.querySelector('.quickNotesList');
  const editor = dialog.querySelector('#quickNoteEditor');
  const toolbar = dialog.querySelector('.quickNotesToolbar');
  const close = dialog.querySelector('#quickNotesClose');
  const status = dialog.querySelector('.quickNotesStatus');
  const confirm = dialog.querySelector('.quickNotesConfirm');
  const form = dialog.querySelector('form');
  const language = {
    title:['Quick Notes','Notas rápidas'],
    privacy:['Keep confidential information out of your notes. Notes stay on this device.','No incluyas información confidencial. Las notas se quedan en este dispositivo.'],
    note:['Write a note','Escribe una nota'], save:['Save Note','Guardar nota'], cancel:['Cancel','Cancelar'],
    edit:['Edit','Editar'], delete:['Delete','Eliminar'], close:['Close','Cerrar'],
    empty:['No notes yet.','Todavía no hay notas.'],
    saved:['Note saved.','Nota guardada.'],
    deleted:['Note deleted.','Nota eliminada.'],
    failed:['Changes could not be saved on this device.','No se pudieron guardar los cambios en este dispositivo.'],
    confirm:['Delete this note?','¿Eliminar esta nota?'],
    line:['Line','Línea'], bulk:['Bulk Line','Línea a granel'], standalone:['Stand-Alone','Independiente'],
    quick:['Quick Calculator','Calculadora rápida'], quickSeed:['Quick Seed Calculator','Calculadora rápida de semillas'],
    boxSplit:['PO Weight Calculator','Calculadora de peso del PO'],
    savedNotes:['Saved Notes','Notas guardadas'],
    format:['Formatting','Formato'], bold:['Bold','Negrita'], italic:['Italic','Cursiva'],
    underline:['Underline','Subrayado'], heading:['Heading','Encabezado'],
    bullets:['Bulleted list','Lista con viñetas'], numbers:['Numbered list','Lista numerada'],
    checklist:['Checklist','Lista de verificación'], highlight:['Highlight','Resaltar'],
    undo:['Undo','Deshacer'], redo:['Redo','Rehacer'], finished:['Completed','Completado'],
    treat:['Treat Only','Solo tratamiento'], pack:['Pack Only','Solo empaque'],
    both:['Treat & Pack','Tratar y empacar']
  };
  let lang = 'en', context = {}, creation = {}, editing = null, deleting = null;
  let history = [], cursor = 0, selection = null, scroll = 0;
  const permitted = new Set(['B','STRONG','I','EM','U','H2','H3','P','DIV','BR','UL','OL','LI','MARK']);
  const discarded = new Set(['SCRIPT','STYLE','TEMPLATE','IFRAME','OBJECT','EMBED','SVG','MATH','NOSCRIPT']);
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

  function contextLabel({view,line,operation} = {}) {
    let label = '';
    if (['quick','quickSeed','boxSplit'].includes(view)) label = t(view);
    else if (line === 'bulk' || line === 'standalone') label = t(line);
    else if (line === 'leg') label = 'Leg';
    else if (line) label = t('line') + ' ' + line;
    return [label, operation && language[operation] ? t(operation) : ''].filter(Boolean).join(' · ');
  }

  function cleanMarkup(html) {
    // A template is inert. Rebuild only known elements and two checklist flags.
    const source = document.createElement('template');
    const target = document.createElement('div');
    source.innerHTML = html;
    function copy(node,parent) {
      if (node.nodeType === Node.TEXT_NODE) {
        parent.append(document.createTextNode(node.data));
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE || discarded.has(node.tagName) || node.matches('button,input')) return;
      let container = parent;
      if (permitted.has(node.tagName)) {
        container = document.createElement(node.tagName);
        if (node.tagName==='UL' && node.hasAttribute('data-checklist')) container.dataset.checklist = '';
        if (node.tagName==='LI' && node.dataset.done==='true' && parent.matches('ul[data-checklist]')) container.dataset.done = 'true';
        parent.append(container);
      }
      if (permitted.has(node.tagName) || node.tagName==='SPAN') {
        const formatting = [
          [node.style.fontWeight==='bold' || Number(node.style.fontWeight)>=600,'strong'],
          [node.style.fontStyle==='italic','em'],
          [node.style.textDecorationLine.includes('underline'),'u'],
          [node.style.backgroundColor==='rgb(250, 204, 21)','mark']
        ];
        for (const [active,tag] of formatting) {
          if (!active) continue;
          const wrapper = document.createElement(tag);
          container.append(wrapper);
          container = wrapper;
        }
      }
      for (const child of node.childNodes) copy(child,container);
    }
    for (const child of source.content.childNodes) copy(child,target);
    return target;
  }

  function rawMarkup(note) {
    if (typeof note.html === 'string') return cleanMarkup(note.html).innerHTML;
    const plain = document.createElement('div');
    const lines = String(note.text ?? '').split(/\r?\n/);
    lines.forEach((line,index)=>{
      if (index) plain.append(document.createElement('br'));
      plain.append(document.createTextNode(line));
    });
    return plain.innerHTML;
  }

  function decorate(root) {
    for (const row of root.querySelectorAll('ul[data-checklist] > li')) {
      let check = row.querySelector(':scope > .quickNoteCheck');
      if (!check) {
        check = document.createElement('button');
        check.type = 'button';
        check.contentEditable = 'false';
        check.className = 'quickNoteCheck';
        check.setAttribute('role','checkbox');
        check.setAttribute('aria-label',t('finished'));
        row.prepend(check);
      }
      check.setAttribute('aria-checked',String(row.dataset.done==='true'));
    }
  }

  function syncCopy() {
    button.setAttribute('aria-label',t('title'));
    button.title = t('title');
    for (const el of dialog.querySelectorAll('[data-note-copy]')) el.textContent = t(el.dataset.noteCopy);
    editor.dataset.placeholder = t('note');
    editor.setAttribute('aria-label',t('note'));
    toolbar.setAttribute('aria-label',t('format'));
    for (const control of toolbar.querySelectorAll('[data-format]')) {
      control.setAttribute('aria-label',t(control.dataset.format));
      control.title = t(control.dataset.format);
    }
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
      item.dataset.id = note.id;
      const text = document.createElement('div');
      text.className = 'quickNoteContent';
      text.innerHTML = rawMarkup(note);
      decorate(text);
      const actions = document.createElement('div');
      actions.className = 'actions';
      actions.append(action('edit',note),action('delete',note));
      item.append(time,text,actions);
      list.append(item);
    }
  }

  function editorMarkup() {
    return cleanMarkup(editor.innerHTML).innerHTML;
  }

  function syncHistory() {
    toolbar.querySelector('[data-format="undo"]').disabled = cursor===0;
    toolbar.querySelector('[data-format="redo"]').disabled = cursor===history.length-1;
  }

  function editorState(markup = '') {
    editor.innerHTML = markup;
    decorate(editor);
    history = [markup];
    cursor = 0;
    selection = null;
    syncHistory();
  }

  function remember() {
    const markup = editorMarkup();
    if (markup === history[cursor]) return;
    history.splice(cursor+1);
    history.push(markup);
    if (history.length > 100) history.shift();
    cursor = history.length-1;
    syncHistory();
  }

  function setCaret() {
    editor.focus({preventScroll:true});
    const current = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    current.removeAllRanges();
    current.addRange(range);
  }

  document.addEventListener('selectionchange',()=>{
    const selected = window.getSelection();
    if (dialog.open && selected.rangeCount && editor.contains(selected.anchorNode) && editor.contains(selected.focusNode)) {
      selection = selected.getRangeAt(0).cloneRange();
    }
  });

  toolbar.addEventListener('pointerdown',event=>{
    if (event.target.closest('button')) event.preventDefault();
  });
  toolbar.addEventListener('click',event=>{
    const action = event.target.closest('[data-format]')?.dataset.format;
    if (!action) return;
    if (action==='undo' || action==='redo') {
      cursor += action==='undo'?-1:1;
      editor.innerHTML = history[cursor];
      decorate(editor);
      selection = null;
      setCaret();
      syncHistory();
      return;
    }
    if (selection && editor.contains(selection.commonAncestorContainer)) {
      editor.focus({preventScroll:true});
      const current = window.getSelection();
      current.removeAllRanges();
      current.addRange(selection);
    } else setCaret();
    if (action==='checklist') {
      const list = document.createElement('ul');
      list.dataset.checklist = '';
      const text = window.getSelection().toString();
      const item = list.appendChild(document.createElement('li'));
      if (text) item.textContent = text;
      else item.append(document.createElement('br'));
      document.execCommand('insertHTML',false,list.outerHTML);
      const last = editor.querySelector('ul[data-checklist]:last-of-type > li:last-child');
      if (last && !text) {
        const range = document.createRange();
        range.selectNodeContents(last);
        range.collapse(false);
        const current = window.getSelection();
        current.removeAllRanges();
        current.addRange(range);
      }
    } else {
      const commands = {heading:['formatBlock','h3'],bullets:['insertUnorderedList'],
        numbers:['insertOrderedList'],highlight:['hiliteColor','#facc15']};
      const [command,value] = commands[action] || [action];
      document.execCommand(command,false,value);
    }
    decorate(editor);
    remember();
  });
  editor.addEventListener('input',event=>{
    if (event.inputType==='insertParagraph') {
      const anchor = window.getSelection().anchorNode;
      const row = (anchor?.parentElement?.closest('li') || (anchor instanceof Element && anchor.closest('li')));
      if (row?.parentElement?.matches('ul[data-checklist]')) delete row.dataset.done;
    }
    decorate(editor);
    remember();
  });
  editor.addEventListener('paste',event=>{
    event.preventDefault();
    document.execCommand('insertText',false,event.clipboardData?.getData('text/plain') || '');
  });
  editor.addEventListener('drop',event=>event.preventDefault());

  function toggleCheck(control) {
    const row = control.closest('li');
    if (row.dataset.done==='true') delete row.dataset.done;
    else row.dataset.done = 'true';
    control.setAttribute('aria-checked',String(row.dataset.done==='true'));
  }
  editor.addEventListener('click',event=>{
    const control = event.target.closest('.quickNoteCheck');
    if (!control) return;
    toggleCheck(control);
    remember();
  });

  function resetEditor() {
    editorState();
    editing = null;
    dialog.querySelector('#quickNotesCancelEdit').hidden = true;
  }

  button.addEventListener('click', () => {
    scroll = window.scrollY;
    const {view,line,getOperation} = context;
    creation = view==='home' ? {view} : {view,line,operation:getOperation?.()};
    status.textContent = '';
    deleting = null;
    confirm.hidden = true;
    resetEditor();
    syncCopy();
    renderList();
    dialog.showModal();
    dialog.scrollTop = 0;
    close.focus({preventScroll:true});
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    button.focus({preventScroll:true});
    window.scrollTo({top:scroll,behavior:'instant'});
  });
  dialog.querySelector('#quickNotesCancelEdit').addEventListener('click', () => {
    resetEditor();
    close.focus({preventScroll:true});
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    const contents = cleanMarkup(editor.innerHTML);
    const text = editor.innerText.trim();
    if (!contents.textContent.trim()) return;
    const html = contents.innerHTML;
    const notes = read();
    const previous = notes.find(note=>note.id===editing);
    const record = previous ? {...previous,text,html} : {
      id:window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`,
      timestamp:Date.now(), timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone, context:{...creation}, text,html
    };
    const updated = previous ? notes.map(note=>note.id===editing ? record : note) : [record,...notes];
    if (write(updated)) {
      resetEditor();
      renderList();
      status.textContent = t('saved');
      close.focus({preventScroll:true});
    }
  });

  list.addEventListener('click', event => {
    const check = event.target.closest('.quickNoteCheck');
    if (check) {
      const item = check.closest('article');
      if (item.dataset.id===editing) return;
      toggleCheck(check);
      const html = cleanMarkup(item.querySelector('.quickNoteContent').innerHTML).innerHTML;
      if (!write(read().map(note=>note.id===item.dataset.id ? {...note,html} : note))) toggleCheck(check);
      return;
    }
    const action = event.target.closest('[data-action]');
    if (!action) return;
    if (action.dataset.action === 'edit') {
      const note = read().find(note=>note.id===action.dataset.id);
      if (!note) return;
      editing = note.id;
      editorState(rawMarkup(note));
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
      close.focus({preventScroll:true});
    }
  });

  window.QuickNotes = {
    setContext(view,line,getOperation) { context = {view,line,getOperation}; button.hidden = view === 'brain'; },
    localize(language) { if (lang !== language) { lang = language; syncCopy(); } }
  };
  syncCopy();
})();
