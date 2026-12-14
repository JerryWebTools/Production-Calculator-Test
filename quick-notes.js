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
  let pendingEdit = null, formatting = false;
  const checklist = 'ul[data-checklist]';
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

  function cleanMarkup(html, removeEmpty = false) {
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
    if (removeEmpty) {
      for (const list of [...target.querySelectorAll(checklist)].reverse()) {
        for (const row of [...list.children]) if (emptyRow(row)) row.remove();
        if (!list.children.length) list.remove();
      }
    }
    return target;
  }

  function rawMarkup(note) {
    if (typeof note.html === 'string') return cleanMarkup(note.html,true).innerHTML;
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

  function syncHistory() {
    toolbar.querySelector('[data-format="undo"]').disabled = cursor===0;
    toolbar.querySelector('[data-format="redo"]').disabled = cursor===history.length-1;
  }

  function editingSelection() {
    const current = window.getSelection();
    return current.rangeCount && editor.contains(current.anchorNode) && editor.contains(current.focusNode) ? current : null;
  }

  function selectPoints(anchor, offset, focus = anchor, end = offset) {
    editor.focus({preventScroll:true});
    window.getSelection().setBaseAndExtent(anchor,offset,focus,end);
  }

  function bookmark(node, offset) {
    const path = [];
    for (let current=node; current!==editor; current=current.parentNode) {
      path.unshift([...current.parentNode.childNodes].indexOf(current));
    }
    return {path,offset};
  }

  function snapshot() {
    const current = editingSelection();
    return {markup:editor.innerHTML, points:current ? [
      bookmark(current.anchorNode,current.anchorOffset), bookmark(current.focusNode,current.focusOffset)
    ] : null};
  }

  function editorState(markup = '') {
    editor.innerHTML = markup;
    decorate(editor);
    history = [{markup:editor.innerHTML,points:null}];
    cursor = 0;
    selection = null;
    pendingEdit = null;
    toolbar.querySelector('[data-format="checklist"]').setAttribute('aria-pressed','false');
    syncHistory();
  }

  function restore(state) {
    editor.innerHTML = state.markup;
    if (state.points) {
      const points = state.points.flatMap(({path,offset})=>[
        path.reduce((node,index)=>node.childNodes[index],editor),offset
      ]);
      selectPoints(...points);
    } else placeCaret(editor,true);
    syncToolbar();
  }

  function remember() {
    const state = snapshot();
    if (state.markup === history[cursor].markup) return;
    history.splice(cursor+1);
    history.push(state);
    if (history.length > 100) history.shift();
    cursor = history.length-1;
    syncHistory();
  }

  function moveHistory(amount) {
    const next = cursor+amount;
    if (!history[next]) return;
    cursor = next;
    restore(history[cursor]);
    syncHistory();
  }

  function placeCaret(block,end = false) {
    const offset = end ? block.childNodes.length :
      block.firstChild?.matches?.('.quickNoteCheck') ? 1 : 0;
    selectPoints(block,offset);
  }

  function emptyRow(row) {
    return !row.textContent.replace(/[\s\u200b\ufeff]/g,'');
  }

  function listRow(node, offset) {
    // WebKit can place the caret on the list boundary beside a non-editable button.
    const element = node.nodeType===Node.ELEMENT_NODE ? node : node.parentElement;
    if (element.matches('ul,ol')) return node.childNodes[offset]?.closest?.('li') ||
      node.childNodes[offset-1]?.closest?.('li') || null;
    return element.closest('li');
  }

  function selectedRows() {
    const range = editingSelection()?.getRangeAt(0);
    if (!range) return [];
    const first = listRow(range.startContainer,range.startOffset);
    const last = listRow(range.endContainer,range.endOffset);
    if (!first || !last || first.parentElement!==last.parentElement) return [];
    const siblings = [...first.parentElement.children];
    return siblings.slice(siblings.indexOf(first),siblings.indexOf(last)+1);
  }

  function syncToolbar() {
    const current = editingSelection();
    if (current) selection = [current.anchorNode,current.anchorOffset,current.focusNode,current.focusOffset];
    toolbar.querySelector('[data-format="checklist"]').setAttribute('aria-pressed',
      String(Boolean(current && listRow(current.anchorNode,current.anchorOffset)?.parentElement.matches(checklist))));
  }

  function splitList(rows, replacement) {
    const source = rows[0].parentElement;
    const tail = source.cloneNode(false);
    while (rows.at(-1).nextElementSibling) tail.append(rows.at(-1).nextElementSibling);
    source.after(replacement);
    if (tail.children.length) replacement.after(tail);
    for (const row of rows) row.remove();
    if (!source.children.length) source.remove();
  }

  function changeList(rows, kind) {
    const current = editingSelection();
    const points = [[current.anchorNode,current.anchorOffset],[current.focusNode,current.focusOffset]];
    const converted = new Map();
    const container = kind==='text' ? null : document.createElement(kind==='numbers'?'ol':'ul');
    if (kind==='checklist') container.dataset.checklist = '';
    for (const row of rows) {
      const button = row.querySelector(':scope > .quickNoteCheck');
      const shift = button ? [...row.childNodes].indexOf(button) : -1;
      button?.remove();
      const block = document.createElement(container ? 'li' : 'p');
      block.append(...row.childNodes);
      if (!block.childNodes.length) block.append(document.createElement('br'));
      converted.set(row,{block,shift});
      container?.append(block);
    }
    if (container) splitList(rows,container);
    else {
      const blocks = [...converted.values()].map(({block})=>block);
      splitList(rows,blocks[0]);
      blocks[0].after(...blocks.slice(1));
    }
    decorate(editor);
    const resolved = points.flatMap(([node,offset])=>{
      const replacement = converted.get(node) ||
        (node.matches?.('ul,ol') && converted.get(rows[0]));
      if (!replacement && editor.contains(node)) return [node,offset];
      const {block,shift} = replacement || converted.get(rows[0]);
      const index = node.matches?.('ul,ol') ? 0 : offset-Number(shift>=0 && offset>shift);
      const prefix = block.firstChild?.matches?.('.quickNoteCheck') ? 1 : 0;
      return [block,Math.min(block.childNodes.length,index+prefix)];
    });
    selectPoints(...resolved);
  }

  function emptyParagraph() {
    const paragraph = document.createElement('p');
    paragraph.append(document.createElement('br'));
    return paragraph;
  }

  function removeEmptyItem(row) {
    const paragraph = emptyParagraph();
    paragraph.dataset.checklistBoundary = '';
    splitList([row],paragraph);
    placeCaret(paragraph);
  }

  function insertChecklistItem(row, range) {
    if (emptyRow(row)) {
      removeEmptyItem(row);
      return;
    }
    const split = range.cloneRange();
    if (!split.collapsed) split.deleteContents();
    if (!row.contains(split.startContainer)) {
      const at = split.startContainer.childNodes[split.startOffset];
      split.setStart(row,at===row ? 1 : row.childNodes.length);
    } else if (split.startContainer===row && split.startOffset===0 ||
        split.startContainer.closest?.('.quickNoteCheck')) split.setStart(row,1);
    split.setEnd(row,row.childNodes.length);
    const item = document.createElement('li');
    item.append(split.extractContents());
    if (emptyRow(item)) item.replaceChildren(document.createElement('br'));
    if (emptyRow(row)) {
      if (row.dataset.done==='true' && !emptyRow(item)) item.dataset.done = 'true';
      delete row.dataset.done;
      row.replaceChildren(document.createElement('br'));
    }
    row.after(item);
    decorate(editor);
    placeCaret(item);
  }

  function atStart(block, range) {
    const before = range.cloneRange();
    before.setStart(block,0);
    return emptyRow(before.cloneContents());
  }

  function listEdit(type, target) {
    const range = editingSelection()?.getRangeAt(0);
    if (!range) return null;
    const row = listRow(range.startContainer,range.startOffset);
    const inChecklist = row?.parentElement.matches(checklist);
    const backward = ['deleteContentBackward','deleteWordBackward','deleteSoftLineBackward','deleteHardLineBackward'].includes(type);
    if (inChecklist && (range.collapsed || row===listRow(range.endContainer,range.endOffset))) {
      if (type==='insertParagraph' || type==='insertLineBreak') return ()=>insertChecklistItem(row,range);
      if (backward && range.collapsed) {
        if (emptyRow(row)) return ()=>removeEmptyItem(row);
        if (!row.contains(range.startContainer)) {
          return ()=>placeCaret(row,range.startContainer.childNodes[range.startOffset]!==row);
        }
        if (atStart(row,range)) return ()=>placeCaret(row);
        if (target && (!row.contains(target.startContainer) || !row.contains(target.endContainer))) {
          // Reject a native deletion range that crosses the current item's boundary.
          return ()=>{};
        }
      }
    }
    if (backward && range.collapsed) {
      const {startContainer,startOffset} = range;
      if (startContainer.childNodes[startOffset-1]?.matches?.(checklist)) return ()=>{};
      const element = startContainer.parentElement;
      const paragraph = range.startContainer.nodeName==='P' ? range.startContainer : element?.closest('p,div');
      if (paragraph && editor.contains(paragraph) && paragraph!==editor &&
          (paragraph.previousElementSibling?.matches(checklist) ||
            paragraph.hasAttribute('data-checklist-boundary') && emptyRow(paragraph)) &&
          atStart(paragraph,range)) {
        // A repeated Backspace must not let the engine merge across a checkbox boundary.
        return ()=>placeCaret(paragraph);
      }
    }
    return null;
  }

  function handleEdit(type, action) {
    if (type==='historyUndo' || type==='historyRedo') {
      moveHistory(type==='historyUndo'?-1:1);
      return;
    }
    action?.();
    syncToolbar();
    remember();
  }

  document.addEventListener('selectionchange',()=>{
    if (dialog.open) syncToolbar();
  });

  toolbar.addEventListener('pointerdown',event=>{
    if (event.target.closest('button')) event.preventDefault();
  });
  toolbar.addEventListener('click',event=>{
    const action = event.target.closest('[data-format]')?.dataset.format;
    if (!action) return;
    if (action==='undo' || action==='redo') {
      moveHistory(action==='undo'?-1:1);
      return;
    }
    if (selection && editor.contains(selection[0]) && editor.contains(selection[2])) selectPoints(...selection);
    else placeCaret(editor,true);
    history[cursor] = snapshot();
    formatting = true;
    try {
      const rows = selectedRows();
      if (action==='checklist') {
        if (rows.length) changeList(rows,rows[0].parentElement.matches(checklist)?'text':'checklist');
        else {
          document.execCommand('insertUnorderedList');
          const added = selectedRows();
          if (added.length && !added[0].parentElement.matches(checklist)) changeList(added,'checklist');
        }
      } else if (rows.length && ['bullets','numbers'].includes(action)) {
        const tag = action==='bullets'?'ul:not([data-checklist])':'ol';
        changeList(rows,rows[0].parentElement.matches(tag)?'text':action);
      } else {
        if (rows[0]?.parentElement.matches(checklist) && action==='heading') changeList(rows,'text');
        const commands = {heading:['formatBlock','h3'],bullets:['insertUnorderedList'],
          numbers:['insertOrderedList'],highlight:['hiliteColor','#facc15']};
        const [command,value] = commands[action] || [action];
        document.execCommand(command,false,value);
        if (action==='bullets') {
          const added = selectedRows();
          if (added[0]?.parentElement.matches(checklist)) changeList(added,'bullets');
        }
      }
    } finally {
      formatting = false;
    }
    decorate(editor);
    syncToolbar();
    remember();
  });

  editor.addEventListener('beforeinput',event=>{
    if (formatting || event.isComposing) return;
    const type = event.inputType;
    const action = listEdit(type,event.getTargetRanges?.()[0]);
    const undo = type==='historyUndo' || type==='historyRedo';
    const state = snapshot();
    history[cursor] = state;
    if (!action && !undo) return;
    if (event.cancelable) {
      event.preventDefault();
      handleEdit(type,action);
    } else {
      // Restore the pre-edit document if WebKit delivers a noncancelable edit.
      pendingEdit = {state,type};
    }
  });
  editor.addEventListener('keydown',event=>{
    if (!(event.metaKey || event.ctrlKey) || event.altKey || event.key.toLowerCase()!=='z') return;
    event.preventDefault();
    moveHistory(event.shiftKey?1:-1);
  });
  editor.addEventListener('input',()=>{
    if (formatting) return;
    if (pendingEdit) {
      const {state,type} = pendingEdit;
      pendingEdit = null;
      restore(state);
      handleEdit(type,listEdit(type));
      return;
    }
    decorate(editor);
    syncToolbar();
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
    const contents = cleanMarkup(editor.innerHTML,true);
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
      const html = cleanMarkup(item.querySelector('.quickNoteContent').innerHTML,true).innerHTML;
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
