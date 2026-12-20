'use strict';

(() => {
  const key = 'production-calculator-quick-notes-v1';
  const button = document.getElementById('quickNotesLaunch');
  const dialog = document.getElementById('quickNotes');
  const list = dialog.querySelector('.quickNotesList');
  const editor = dialog.querySelector('#quickNoteEditor');
  const toolbar = dialog.querySelector('.quickNotesToolbar');
  const close = dialog.querySelector('#quickNotesClose');
  const appearanceButton = dialog.querySelector('#quickNotesAppearance');
  const appearanceKey = 'production-calculator-quick-notes-appearance-v1';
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
    both:['Treat & Pack','Tratar y empacar'],
    lightNotes:['Switch notes to light appearance','Cambiar notas a apariencia clara'],
    darkNotes:['Switch notes to dark appearance','Cambiar notas a apariencia oscura']
  };
  let lang = 'en', context = {}, creation = {}, editing = null, deleting = null;
  let history = [], cursor = 0, selection = null, scroll = 0, opener = button;
  let pendingEdit = null, formatting = false;
  const checklist = 'ul[data-checklist]';
  const heading = 'h2,h3';
  const commands = {bold:'bold',italic:'italic',underline:'underline',highlight:'hiliteColor'};
  const marks = {bold:'strong',italic:'em',underline:'u',highlight:'mark'};
  const formatControls = [...toolbar.querySelectorAll('[data-format]:not([data-format="undo"],[data-format="redo"])')];
  let typingFormat = null, noteAppearance;
  try { noteAppearance = localStorage.getItem(appearanceKey); } catch {}
  const permitted = new Set(['B','STRONG','I','EM','U','H2','H3','P','DIV','BR','UL','OL','LI','MARK']);
  const discarded = new Set(['SCRIPT','STYLE','TEMPLATE','IFRAME','OBJECT','EMBED','SVG','MATH','NOSCRIPT']);
  const t = phrase => language[phrase][lang === 'es' ? 1 : 0];
  const icon = name => window.ProdIcons.render(name);

  // Keep the launcher in a clear part of the visual viewport as the page scrolls.
  // The in-flow shortcut remains available when there is no clear floating position.
  const shortcut = document.getElementById('quickNotesShortcut');
  let placementFrame = 0;
  function placeLauncher() {
    placementFrame = 0;
    if (button.hidden || dialog.open) return;
    const viewport = window.visualViewport;
    const left = viewport?.offsetLeft ?? 0;
    const top = viewport?.offsetTop ?? 0;
    const right = left + (viewport?.width ?? document.documentElement.clientWidth);
    const bottom = top + (viewport?.height ?? innerHeight);
    const style = getComputedStyle(button);
    const size = button.offsetWidth || 44;
    const edge = Math.max(8, parseFloat(style.marginRight) || 0);
    const floor = bottom - Math.max(edge, parseFloat(style.marginBottom) || 0) - size;
    const targets = [...document.querySelectorAll('main :is(button,input,select,textarea,summary,a[href],[contenteditable=true],.sectionhead strong,h2,h3)')]
      .filter(control => control !== button && control !== shortcut && !dialog.contains(control))
      .map(control => control.getBoundingClientRect())
      .filter(rect => rect.width && rect.height && rect.bottom >= top && rect.top < bottom);
    // Try the corners first, then the nearest gaps above obstructing controls.
    const columns = [right - edge - size, left + edge];
    const rows = [floor, ...targets.map(rect => rect.top - size - 5), top + edge]
      .filter(y => y >= top + edge && y <= floor).sort((a,b) => b-a);
    for (const y of rows) {
      const x = columns.find(left => !targets.some(rect =>
        left < rect.right + 4 && left + size > rect.left - 4 && y < rect.bottom + 4 && y + size > rect.top - 4));
      if (x === undefined) continue;
      button.style.left = x + 'px';
      button.style.top = y + 'px';
      button.style.visibility = '';
      shortcut.hidden = true;
      return;
    }
    button.style.visibility = 'hidden';
    shortcut.hidden = false;
  }
  function scheduleLauncher() {
    if (!placementFrame) placementFrame = requestAnimationFrame(placeLauncher);
  }
  addEventListener('scroll', scheduleLauncher, {passive:true});
  addEventListener('resize', scheduleLauncher);
  window.visualViewport?.addEventListener('resize', scheduleLauncher);
  window.visualViewport?.addEventListener('scroll', scheduleLauncher);
  document.addEventListener('toggle', scheduleLauncher, true);
  document.addEventListener('focusin', scheduleLauncher);
  document.addEventListener('click', scheduleLauncher);
  new ResizeObserver(scheduleLauncher).observe(document.querySelector('main'));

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
      if (node.hasAttribute('data-note-no-highlight') || isTransparent(node.style.backgroundColor)) {
        const plain = document.createElement('span');
        plain.dataset.noteNoHighlight = '';
        container.append(plain);
        container = plain;
      }
      if (permitted.has(node.tagName) || node.tagName==='SPAN') {
        const formatting = [
          [node.style.fontWeight==='bold' || Number(node.style.fontWeight)>=600,'strong'],
          [node.style.fontStyle==='italic','em'],
          [node.style.textDecorationLine.includes('underline'),'u'],
          [isYellow(node.style.backgroundColor),'mark']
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

  function applyNoteAppearance() {
    if (noteAppearance==='light' || noteAppearance==='dark') dialog.dataset.appearance = noteAppearance;
    else delete dialog.dataset.appearance;
    const dark = (dialog.dataset.appearance || document.documentElement.dataset.theme)==='dark';
    const label = t(dark?'lightNotes':'darkNotes');
    appearanceButton.innerHTML = icon(dark?'sun':'moon');
    appearanceButton.setAttribute('aria-label',label);
    appearanceButton.title = label;
  }

  appearanceButton.addEventListener('click',()=>{
    const current = dialog.dataset.appearance || document.documentElement.dataset.theme;
    const next = current==='dark'?'light':'dark';
    noteAppearance = next;
    try { localStorage.setItem(appearanceKey,next); } catch {}
    applyNoteAppearance();
  });

  function syncCopy() {
    button.setAttribute('aria-label',t('title'));
    button.title = t('title');
    shortcut.textContent = t('title');
    for (const el of dialog.querySelectorAll('[data-note-copy]')) el.textContent = t(el.dataset.noteCopy);
    editor.dataset.placeholder = t('note');
    editor.setAttribute('aria-label',t('note'));
    toolbar.setAttribute('aria-label',t('format'));
    applyNoteAppearance();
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
    typingFormat = null;
    for (const control of formatControls) control.setAttribute('aria-pressed','false');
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
    typingFormat = null;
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

  function isYellow(value) {
    return ['rgb(250,204,21)','#facc15'].includes(value.replace(/\s/g,'').toLowerCase());
  }

  function isTransparent(value) {
    return ['transparent','rgba(0,0,0,0)'].includes(value.replace(/\s/g,'').toLowerCase());
  }

  function inlineMark(node, kind) {
    if (node.nodeType!==Node.ELEMENT_NODE) return null;
    const {style} = node;
    switch (kind) {
      case 'bold':
        if (node.matches('b,strong') || style.fontWeight==='bold' || Number(style.fontWeight)>=600) return true;
        return style.fontWeight ? false : null;
      case 'italic':
        if (node.matches('i,em') || style.fontStyle==='italic') return true;
        return style.fontStyle ? false : null;
      case 'underline':
        if (node.matches('u') || style.textDecorationLine.includes('underline')) return true;
        return style.textDecorationLine ? false : null;
      case 'highlight':
        if (node.matches('mark') || isYellow(style.backgroundColor)) return true;
        return node.hasAttribute('data-note-no-highlight') || isTransparent(style.backgroundColor) ? false : null;
    }
  }

  function hasMark(node, kind) {
    for (let current=node; current && current!==editor; current=current.parentNode) {
      const result = inlineMark(current,kind);
      if (result!==null) return result;
    }
    return false;
  }

  function textSegments(range) {
    const nodes = document.createTreeWalker(editor,NodeFilter.SHOW_TEXT);
    const included = [];
    while (nodes.nextNode()) {
      const node = nodes.currentNode;
      if (!range.intersectsNode(node) || node.parentElement.closest('.quickNoteCheck')) continue;
      const from = range.startContainer===node ? range.startOffset : 0;
      const to = range.endContainer===node ? range.endOffset : node.length;
      if (from<to) included.push({node,from,to});
    }
    return included;
  }

  function blockFormat(node, offset, kind) {
    const element = node.nodeType===Node.ELEMENT_NODE ? node : node.parentElement;
    if (kind==='heading') return Boolean(element.closest(heading));
    const parent = listRow(node,offset)?.parentElement;
    return Boolean(parent?.matches({checklist,bullets:'ul:not([data-checklist])',numbers:'ol'}[kind]));
  }

  function syncToolbar() {
    const current = editingSelection();
    if (current) selection = [current.anchorNode,current.anchorOffset,current.focusNode,current.focusOffset];
    const range = current?.getRangeAt(0);
    const segments = range && !range.collapsed ? textSegments(range) : [];
    const pending = current && typingFormat?.node===current.anchorNode && typingFormat.offset===current.anchorOffset
      ? typingFormat.kind : null;
    if (current && !pending) typingFormat = null;
    for (const control of formatControls) {
      const kind = control.dataset.format;
      const active = node => commands[kind] ? hasMark(node,kind) : blockFormat(node,0,kind);
      let pressed = false;
      if (segments.length) pressed = segments.every(({node})=>active(node));
      else if (current && commands[kind]) {
        const native = kind==='highlight' ? isYellow(String(document.queryCommandValue(commands[kind]))) :
          document.queryCommandState(commands[kind]);
        if (pending===kind) pressed = native;
        else if (current.anchorNode.nodeType===Node.TEXT_NODE) pressed = active(current.anchorNode);
        else pressed = active(current.anchorNode) || native;
      } else if (current) pressed = blockFormat(current.anchorNode,current.anchorOffset,kind);
      control.setAttribute('aria-pressed',String(pressed));
    }
  }

  function formatInline(kind) {
    const current = editingSelection();
    const range = current.getRangeAt(0);
    if (range.collapsed) {
      const active = kind==='highlight' ?
        hasMark(current.anchorNode,kind) || isYellow(String(document.queryCommandValue(commands[kind]))) : null;
      document.execCommand(commands[kind],false,kind==='highlight' ? active?'transparent':'#facc15' : undefined);
      typingFormat = {kind,node:current.anchorNode,offset:current.anchorOffset};
      return;
    }
    const parts = textSegments(range);
    if (!parts.length) return;
    const reverse = current.anchorNode!==range.startContainer || current.anchorOffset!==range.startOffset;
    const remove = parts.every(({node})=>hasMark(node,kind));
    const selected = parts.map(({node,from,to})=>{
      if (to<node.length) node.splitText(to);
      const text = from ? node.splitText(from) : node;
      if (remove) isolateInlineMark(text,kind);
      else if (!hasMark(text,kind)) {
        const mark = document.createElement(marks[kind]);
        text.before(mark);
        mark.append(text);
      }
      return text;
    });
    const first = selected[0], last = selected.at(-1);
    if (reverse) selectPoints(last,last.length,first,0);
    else selectPoints(first,0,last,last.length);
  }

  function isolateInlineMark(text, kind) {
    const inline = 'b,strong,i,em,u,mark,span';
    const aliases = {bold:'b,strong',italic:'i,em',underline:'u',highlight:'mark'};
    const property = {bold:'font-weight',italic:'font-style',underline:'text-decoration',highlight:'background-color'};
    for (let part=text; part.parentElement?.matches(inline);) {
      const parent = part.parentElement;
      const before = parent.cloneNode(false), after = parent.cloneNode(false);
      while (part.previousSibling) before.prepend(part.previousSibling);
      while (part.nextSibling) after.append(part.nextSibling);
      if (before.childNodes.length) parent.before(before);
      if (after.childNodes.length) parent.after(after);
      if (inlineMark(parent,kind)) {
        parent.style.removeProperty(property[kind]);
        if (parent.matches(aliases[kind])) {
          if (parent.style.length) {
            const span = document.createElement('span');
            span.style.cssText = parent.style.cssText;
            span.append(part);
            parent.replaceWith(span);
            part = span;
          } else parent.replaceWith(part);
          continue;
        }
      }
      part = parent;
    }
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

  function withSelectionMarkers(change) {
    const current = editingSelection();
    const range = current.getRangeAt(0);
    const backward = current.anchorNode!==range.startContainer || current.anchorOffset!==range.startOffset;
    const start = document.createElement('span');
    const end = range.collapsed ? start : document.createElement('span');
    if (end!==start) {
      const tail = range.cloneRange();
      tail.collapse(false);
      tail.insertNode(end);
    }
    range.collapse(true);
    range.insertNode(start);
    change(start,end);
    function removeMarker(marker) {
      const point = document.createRange();
      point.setStartBefore(marker);
      point.collapse(true);
      marker.remove();
      return point;
    }
    const first = removeMarker(start);
    const last = end===start ? first : removeMarker(end);
    // Marker insertion splits text nodes. Join them before recording selection paths for history.
    editor.normalize();
    const [anchor,focus] = backward ? [last,first] : [first,last];
    selectPoints(anchor.startContainer,anchor.startOffset,focus.startContainer,focus.startOffset);
  }

  function noteLines(parent,start,end) {
    const lines = [];
    let inline = null;
    for (const node of [...parent.childNodes]) {
      if (node.matches?.('ul,ol,p,div,h2,h3')) {
        inline = null;
        if (node.matches('ul,ol')) lines.push(...node.querySelectorAll(':scope > li'));
        else if (node.matches('div') && node.querySelector(':scope > :is(ul,ol,p,div,h2,h3)')) lines.push(...noteLines(node,start,end));
        else lines.push(node);
      } else if (node.nodeType===Node.TEXT_NODE || node.nodeType===Node.ELEMENT_NODE) {
        if (node.nodeType===Node.TEXT_NODE && !node.length) continue;
        if (!inline && (node===start || node===end) &&
            (start!==end || parent.children.length>1)) continue;
        if (!inline) {
          inline = document.createElement('p');
          node.before(inline);
          lines.push(inline);
        }
        inline.append(node);
        if (node.matches?.('br')) inline = null;
      }
    }
    return lines;
  }

  function lineAtMarker(lines, marker, end) {
    const inside = lines.findIndex(line=>line.contains(marker));
    if (inside>=0) return inside;
    const following = lines.findIndex(line=>marker.compareDocumentPosition(line)&Node.DOCUMENT_POSITION_FOLLOWING);
    return following<0 ? lines.length-1 : Math.max(0,following-Number(end));
  }

  function formatBlocks(kind) {
    withSelectionMarkers((start,end)=>{
      const lines = noteLines(editor,start,end);
      const selected = lines.slice(lineAtMarker(lines,start,false),lineAtMarker(lines,end,true)+1);
      if (!selected.length) return;
      if (kind==='heading') {
        const hasHeading = line=>line.matches(heading) || Boolean(line.querySelector(':scope > :is(h2,h3)'));
        const remove = selected.every(hasHeading);
        for (const line of selected) {
          if (line.matches('li')) {
            const existing = line.querySelector(':scope > :is(h2,h3)');
            if (remove && existing) existing.replaceWith(...existing.childNodes);
            else if (!remove && !existing) {
              const title = document.createElement('h3');
              title.append(...[...line.childNodes].filter(node=>!node.matches?.('.quickNoteCheck,ul,ol')));
              const sublist = line.querySelector(':scope > :is(ul,ol)');
              if (sublist) sublist.before(title);
              else line.append(title);
            }
          } else if (remove || !line.matches(heading)) {
            const replacement = document.createElement(remove?'p':'h3');
            replacement.append(...line.childNodes);
            line.replaceWith(replacement);
          }
        }
        return;
      }
      const matches = {checklist,bullets:'ul:not([data-checklist])',numbers:'ol'}[kind];
      const listLines = selected.length>1 ? selected.filter(line=>!emptyRow(line)) : selected;
      const remove = listLines.every(line=>line.matches('li') && line.parentElement.matches(matches));
      const group = [];
      const merge = new Set();
      function convert() {
        if (!group.length) return;
        const source = group[0].parentElement;
        const fromList = group[0].matches('li');
        if (!remove && fromList && source.matches(matches)) {
          if (group.length===source.children.length) merge.add(source);
          group.length = 0;
          return;
        }
        const container = remove ? null : document.createElement(kind==='numbers'?'ol':'ul');
        if (kind==='checklist' && container) container.dataset.checklist = '';
        const replacements = group.map(line=>{
          line.querySelector(':scope > .quickNoteCheck')?.remove();
          const hasBlock = line.querySelector(':scope > :is(h2,h3,ul,ol,p,div)');
          const block = document.createElement(container ? 'li' : hasBlock ? 'div' : 'p');
          if (!fromList && line.matches(heading)) block.append(line.cloneNode(false));
          (block.firstChild || block).append(...line.childNodes);
          if (!block.childNodes.length) block.append(document.createElement('br'));
          container?.append(block);
          return block;
        });
        const first = container || replacements[0];
        if (fromList) splitList(group,first);
        else {
          group[0].before(first);
          for (const line of group) line.remove();
        }
        if (container) merge.add(container);
        else first.after(...replacements.slice(1));
        group.length = 0;
      }
      for (const line of listLines) {
        if (group.length && group.at(-1).nextElementSibling!==line) convert();
        group.push(line);
      }
      convert();
      for (const list of merge) {
        if (!list.isConnected) continue;
        while (merge.has(list.nextElementSibling) && list.nextElementSibling.matches(matches)) {
          const next = list.nextElementSibling;
          list.append(...next.childNodes);
          next.remove();
        }
      }
      decorate(editor);
    });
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
      const element = startContainer.nodeType===Node.ELEMENT_NODE ? startContainer : startContainer.parentElement;
      const paragraph = element?.closest('p,div');
      if (paragraph && paragraph!==editor && editor.contains(paragraph) && atStart(paragraph,range)) {
        const previous = paragraph.previousElementSibling;
        const item = previous?.matches('ul,ol') && previous.lastElementChild;
        if (item && emptyRow(paragraph)) return ()=>{
          paragraph.remove();
          placeCaret(item,true);
        };
        if (previous?.matches(checklist) || paragraph.hasAttribute('data-checklist-boundary') && emptyRow(paragraph)) {
          return ()=>placeCaret(paragraph);
        }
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
      if (commands[action]) formatInline(action);
      else formatBlocks(action);
    } finally {
      formatting = false;
    }
    decorate(editor);
    editor.normalize();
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
    typingFormat = null;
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

  function openNotes(event) {
    opener = event.currentTarget;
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
  }
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    opener.focus({preventScroll:true});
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

  shortcut.addEventListener('click', openNotes);
  button.addEventListener('click', openNotes);
  dialog.addEventListener('close', scheduleLauncher);

  window.QuickNotes = {
    setContext(view,line,getOperation) { context = {view,line,getOperation}; button.hidden = view === 'brain'; shortcut.hidden = true; scheduleLauncher(); },
    localize(language) { if (lang !== language) { lang = language; syncCopy(); } }
  };
  syncCopy();
})();
