from pathlib import Path
from os import environ
from runpy import run_path
from http.server import ThreadingHTTPServer
from tempfile import TemporaryDirectory, gettempdir
from threading import Thread
from ssl import SSLContext, PROTOCOL_TLS_SERVER
from subprocess import run
from shutil import which
from playwright.sync_api import sync_playwright, expect
suite=run_path(str(Path(__file__).with_name('production-details-browser.py')))
root=Path(__file__).resolve().parents[1]
out=Path(environ.get('QUICK_NOTES_SCREENSHOT_DIR',Path(gettempdir())/'quick-notes-refinements')).expanduser()
out.mkdir(parents=True,exist_ok=True)
key='production-calculator-quick-notes-v1'
with TemporaryDirectory() as tmp,ThreadingHTTPServer(('127.0.0.1',0),suite['Quiet']) as server:
 suite['Quiet'].state={'root':root,'offline':False}
 cert,keyfile=Path(tmp)/'cert',Path(tmp)/'key'
 run(['openssl','req','-x509','-nodes','-newkey','rsa:2048','-days','1','-subj','/CN=localhost','-keyout',str(keyfile),'-out',str(cert)],check=True,capture_output=True)
 tls=SSLContext(PROTOCOL_TLS_SERVER);tls.load_cert_chain(cert,keyfile);server.socket=tls.wrap_socket(server.socket,server_side=True)
 Thread(target=server.serve_forever,daemon=True).start()
 with sync_playwright() as pw,pw.chromium.launch(executable_path=which('chromium'),args=['--ignore-certificate-errors']) as browser:
  for lang,width,theme in [(l,w,t) for l in ('es','en') for w in (320,390,1280) for t in ('dark','light') if not environ.get('QUICK_NOTES_TEST_PROFILE') or environ['QUICK_NOTES_TEST_PROFILE']==f'{l}-{w}-{t}']:
   with browser.new_context(viewport={'width':width,'height':844},ignore_https_errors=True) as ctx:
    suite['seed_preferences'](ctx,lang,theme,'blue')
    page=ctx.new_page()
    page.add_init_script("""if(!localStorage.getItem('production-calculator-quick-notes-v1')) localStorage.setItem('production-calculator-quick-notes-v1',JSON.stringify([{id:'legacy',timestamp:1700000000000,timeZone:'UTC',context:{line:'3',view:'calc',operation:'treat'},text:'Legacy note',html:'<ul data-checklist><li data-done="true">Legacy note</li></ul>'}]))""")
    suite['start'](page,f'https://127.0.0.1:{server.server_port}/')
    page.locator('#quickNotesLaunch').click()
    expect(page.locator('#notesListView')).to_be_visible()
    expect(page.locator('#notesEditorView')).to_be_hidden()
    toolbar_heights=page.evaluate("""() => ['#notesNew','.notesFilters','#notesFolders'].map(selector=>document.querySelector(selector).getBoundingClientRect().height)""")
    assert toolbar_heights==[48,48,48],(lang,width,theme,toolbar_heights)
    assert page.locator('.notesItem small').evaluate("el=>getComputedStyle(el).fontWeight === '400' && parseFloat(getComputedStyle(el).fontSize) <= 11")
    page.screenshot(path=str(out/f'notes-list-{lang}-{theme}-{width}.png'))
    page.locator('#notesFolders').click()
    page.locator('#folderName').fill('Seeds')
    page.locator('#folderCreate').click()
    expect(page.locator('.folderRow')).to_have_count(1)
    page.screenshot(path=str(out/f'01-folder-list-{lang}-{theme}-{width}.png'))
    page.locator('.folderOptions summary').click()
    page.once('dialog',lambda d:d.accept('Seeds renamed'))
    page.locator('[data-folder-action="rename"]').click()
    expect(page.locator('.folderOpen')).to_contain_text('Seeds renamed')
    page.locator('[data-folder-action="open"]').click()
    expect(page.locator('#folderBreadcrumb')).to_contain_text('Seeds renamed')
    expect(page.locator('.notesItem')).to_have_count(0)
    page.screenshot(path=str(out/f'02-open-folder-{lang}-{theme}-{width}.png'))
    page.locator('#folderBreadcrumb').click()
    expect(page.locator('.notesItem')).to_have_count(1)
    page.locator('#notesFolders').click()
    page.locator('#notesFolders').click()
    page.locator('button[data-id="legacy"]').click()
    expect(page.locator('#quickNoteEditor [role="checkbox"]')).to_have_attribute('aria-checked','true')
    assert page.evaluate("document.activeElement.id") not in ('quickNoteEditor','notesTitle')
    assert page.locator('#notesMeta').evaluate("el=>el.previousElementSibling.id === 'notesTitle' && el.nextElementSibling.id === 'quickNoteEditor' && getComputedStyle(el).fontWeight === '400' && parseFloat(getComputedStyle(el).fontSize) <= 11")
    assert page.locator('#notesMeta').inner_text()
    page.locator('#quickNoteEditor li').click()
    expect(page.locator('#quickNoteEditor')).to_be_focused()
    assert page.evaluate("document.querySelector('#quickNoteEditor').contains(getSelection().anchorNode)")
    default_contrast=page.locator('#notesPaper').evaluate('''el=>{
      const dialog=el.closest('#quickNotes'), old=dialog.dataset.appearance, original=el.dataset.noteColor, results=[];
      const parse=s=>s.match(/[0-9]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4});
      const lum=v=>v[0]*.2126+v[1]*.7152+v[2]*.0722;
      el.dataset.noteColor='default';
      for(const appearance of ['light','dark']) {dialog.dataset.appearance=appearance;const bg=lum(parse(getComputedStyle(el).backgroundColor));
        for(const color of ['default','blue','green','red','purple','navy','teal','brown','rose','indigo','olive','slate','black']) {
          const n=document.createElement('span');if(color!=='default')n.dataset.noteTextColor=color;el.querySelector('#quickNoteEditor').append(n);
          const fg=lum(parse(getComputedStyle(n).color));n.remove();results.push([appearance,color,(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)]);
        }}
      dialog.dataset.appearance=old;el.dataset.noteColor=original;return results;
    }''')
    assert all(r>=4.5 for _,_,r in default_contrast),(lang,width,theme,default_contrast)
    before=page.evaluate('(key)=>localStorage.getItem(key)',key)
    page.locator('#notesBack').click()
    assert page.evaluate('(key)=>localStorage.getItem(key)',key)==before
    page.locator('.notesItem').click()
    page.locator('#notesTitle').fill('Synthetic order')
    page.locator('#quickNoteEditor').focus()
    page.locator('#notesMenuLabel').click()
    assert page.evaluate('document.activeElement.id') != 'quickNoteEditor'
    editor_box=page.locator('#quickNoteEditor').bounding_box()
    page.mouse.click(editor_box['x']+8,editor_box['y']+min(editor_box['height']-5,500))
    expect(page.locator('.notesMenu')).not_to_have_attribute('open','')
    page.locator('#notesMenuLabel').click()
    page.locator('#notesFolder').select_option('__new__')
    expect(page.locator('#editorFolderName')).to_be_focused()
    page.screenshot(path=str(out/f'06-create-folder-editor-{lang}-{theme}-{width}.png'))
    page.locator('#editorFolderName').fill('Editor folder')
    page.locator('#editorFolderSave').click()
    expect(page.locator('#notesFolder')).to_have_value(page.locator('#notesFolder option').filter(has_text='Editor folder').get_attribute('value'))
    page.locator('#notesFolder').select_option(label='Seeds renamed')
    page.locator('#notesTagEntry').fill('seed')
    page.locator('#notesTagAdd').click()
    page.locator('#notesTagsList input').fill('seedling')
    page.locator('#notesTagsList input').press('Tab')
    page.locator('#notesTagEntry').fill('review')
    page.locator('#notesTagAdd').click()
    page.locator('#notesMenuLabel').click()
    page.locator('#notesBackgroundButton').click()
    page.screenshot(path=str(out/f'05-background-palette-{lang}-{theme}-{width}.png'))
    for color in ('blue','green','pink','gray','cream','lavender','mint','peach','yellow'):
     page.locator(f'#notesBackgroundPalette [data-color={color}]').click()
     ratio=page.locator('#notesPaper').evaluate('''el=>{
       const parse=s=>s.match(/[0-9]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4});
       const lum=v=>v[0]*.2126+v[1]*.7152+v[2]*.0722;
       const st=getComputedStyle(el),a=lum(parse(st.color)),b=lum(parse(st.backgroundColor));
       return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
     }''')
     assert ratio>=4.5,(lang,theme,color,ratio)
     contrasts=page.locator('#notesPaper').evaluate('''el=>{const p=s=>s.match(/[0-9]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4});const lum=v=>v[0]*.2126+v[1]*.7152+v[2]*.0722;const bg=lum(p(getComputedStyle(el).backgroundColor));return ['blue','green','red','purple','navy','teal','brown','rose','indigo','olive','slate','black'].map(c=>{const n=document.createElement('span');n.dataset.noteTextColor=c;el.append(n);const fg=lum(p(getComputedStyle(n).color));n.remove();return [c,(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)];});}''')
     assert all(r>=4.5 for _,r in contrasts),(lang,theme,color,contrasts)
     if color!='yellow':page.locator('#notesBackgroundButton').click()
    page.locator('#notesMenuLabel').click()
    page.screenshot(path=str(out/f'03-options-menu-{lang}-{theme}-{width}.png'))
    assert page.locator('#notesTagEntry').bounding_box()['width'] >= 120
    box=page.locator('.notesMenu').bounding_box()
    assert box['x']>=0 and box['x']+box['width']<=width+1 and box['y']>=0 and box['y']+box['height']<=845
    page.locator('#notesMenuLabel').click()
    page.locator('#quickNoteEditor').click()
    background_button=page.locator('#notesBackgroundButton')
    expect(background_button).to_have_attribute('aria-label','Color de nota' if lang=='es' else 'Note color')
    expect(background_button.locator('svg')).to_have_count(1)
    assert background_button.locator('svg path').count()>0
    background_button.click()
    swatches=page.locator('#notesBackgroundPalette .notesSwatch')
    expect(swatches).to_have_count(10)
    for swatch in swatches.all():
     assert swatch.get_attribute('aria-label')
     assert swatch.evaluate("el=>getComputedStyle(el).backgroundColor")!='rgba(0, 0, 0, 0)'
    page.locator('#notesBackgroundButton').click()
    expect(page.locator('#notesBackgroundPalette')).to_be_hidden()
    page.locator('#notesBackgroundButton').click()
    page.locator('#notesMenuLabel').click()
    expect(page.locator('#notesBackgroundPalette')).to_be_hidden()
    page.locator('#notesMenuLabel').click()
    page.locator('#notesTextColorButton').click()
    text_swatches=page.locator('#notesTextPalette .notesSwatch')
    expect(text_swatches).to_have_count(13)
    page.screenshot(path=str(out/f'04-text-palette-{lang}-{theme}-{width}.png'))
    for swatch in text_swatches.all():
     assert swatch.get_attribute('aria-label')
     assert swatch.evaluate("el=>getComputedStyle(el).backgroundColor")!='rgba(0, 0, 0, 0)'
    page.locator('#notesTextColorButton').click()
    expect(page.locator('#notesTextPalette')).to_be_hidden()
    page.locator('#notesTextColorButton').click()
    page.locator('#notesMenuLabel').click()
    expect(page.locator('#notesTextPalette')).to_be_hidden()
    page.locator('#notesMenuLabel').click()
    page.locator('#quickNoteEditor').press('End')
    page.keyboard.type(' checked')
    page.wait_for_timeout(500)
    page.screenshot(path=str(out/f'notes-compact-{lang}-{theme}-{width}.png'))
    if width<700: page.locator('#notesMore').click()
    page.screenshot(path=str(out/f'notes-expanded-{lang}-{theme}-{width}.png'))
    page.evaluate('''() => {const text=document.querySelector('#quickNoteEditor li').lastChild; const range=document.createRange();range.selectNodeContents(text);const selection=getSelection();selection.removeAllRanges();selection.addRange(range);}''')
    page.locator('#notesTextColorButton').click()
    page.locator('#notesTextPalette [data-color=blue]').click()
    page.wait_for_timeout(500)
    page.screenshot(path=str(out/f'notes-editor-{lang}-{theme}-{width}.png'))
    page.locator('#notesMenuLabel').click()
    page.locator('#notesPin').click()
    page.locator('#notesBack').click()
    page.screenshot(path=str(out/f'notes-colored-list-{lang}-{theme}-{width}.png'))
    expect(page.locator('.notesItem')).to_contain_text('Seeds renamed')
    page.locator('#notesFolders').click()
    expect(page.locator('.folderOpen').filter(has_text='Seeds renamed')).to_contain_text('(1)')
    page.screenshot(path=str(out/f'01-folder-list-{lang}-{theme}-{width}.png'))
    page.locator('.folderOpen').filter(has_text='Seeds renamed').click()
    expect(page.locator('.notesItem')).to_have_count(1)
    page.screenshot(path=str(out/f'02-open-folder-{lang}-{theme}-{width}.png'))
    page.locator('#folderBreadcrumb').click()
    colors=page.locator('.notesItem').evaluate('el=>[getComputedStyle(el).color,getComputedStyle(el.closest("article")).backgroundColor]')
    assert colors[0] in ('rgb(66, 43, 6)','rgb(23, 37, 84)') and colors[1]=='rgb(254, 243, 199)',colors
    page.locator('#notesFolders').click()
    folder_row=page.locator('.folderRow').filter(has_text='Seeds renamed')
    folder_id=folder_row.locator('[data-folder-action=delete]').get_attribute('data-id')
    assert page.evaluate('(key)=>JSON.parse(localStorage.getItem(key))[0].folderId',key)==folder_id
    folder_row.locator('.folderOptions summary').click()
    page.once('dialog',lambda d:d.accept())
    folder_row.locator('[data-folder-action="delete"]').click()
    expect(page.locator('.folderRow')).to_have_count(1)
    expect(page.locator('.folderOpen')).to_contain_text('Editor folder')
    expect(page.locator('.notesItem')).to_have_count(1)
    page.locator('#folderName').fill('Offline folder')
    page.locator('#folderCreate').click()
    page.locator('#notesFolders').click()
    page.locator('#notesFiltersLabel').click()
    page.locator('#notesFolderFilter').select_option('__unfiled__')
    expect(page.locator('.notesItem')).to_have_count(1)
    page.locator('#notesFolderFilter').select_option('')
    page.locator('#notesColorFilter').select_option('yellow')
    page.locator('#notesSort').select_option('created')
    page.locator('#notesSearch').fill('review')
    expect(page.locator('.notesItem')).to_have_count(1)
    saved=page.evaluate('(key)=>JSON.parse(localStorage.getItem(key))',key)
    assert len(saved)==1 and saved[0]['timestamp']==1700000000000 and saved[0]['pinned'] and saved[0]['tags']==['seedling','review'] and saved[0]['color']=='yellow'
    assert 'data-note-text-color="blue"' in saved[0]['html'] and 'data-done="true"' in saved[0]['html'] and saved[0]['context']['line']=='3'
    page.wait_for_function('navigator.serviceWorker.controller')
    page.locator('#quickNotesClose').click()
    ctx.set_offline(True)
    page.reload(wait_until='domcontentloaded')
    page.locator('#quickNotesLaunch').click()
    page.locator('#notesFolders').click()
    expect(page.locator('.folderOpen')).to_have_count(2)
    expect(page.locator('.folderOpen').filter(has_text='Offline folder')).to_have_count(1)
    page.locator('#notesFolders').click()
    expect(page.locator('.notesItem')).to_have_count(1)
    page.screenshot(path=str(out/f'notes-populated-list-{lang}-{theme}-{width}.png'))
    page.locator('.notesItem').click()
    expect(page.locator('#notesTitle')).to_have_value('Synthetic order')
    expect(page.locator('#quickNoteEditor [data-note-text-color=blue]')).to_have_count(1)
    expect(page.locator('#quickNoteEditor [role="checkbox"]')).to_have_attribute('aria-checked','true')
    if width<700: page.locator('#notesMore').click()
    expect(page.locator('[data-format="strike"]')).to_be_visible()
    expect(page.locator('[data-format="clearFormat"]')).to_be_visible()
    page.locator('#notesMenuLabel').click()
    page.locator('#notesArchive').click()
    expect(page.locator('.notesItem')).to_have_count(0)
    if page.locator('.notesFilters').get_attribute('open') is None: page.locator('#notesFiltersLabel').click()
    page.locator('#notesFilter').select_option('__archived__')
    expect(page.locator('.notesItem')).to_have_count(1)
    page.locator('.notesItem').click()
    page.locator('#notesMenuLabel').click()
    page.locator('#notesArchive').click()
    if page.locator('.notesFilters').get_attribute('open') is None: page.locator('#notesFiltersLabel').click()
    page.locator('#notesFilter').select_option('')
    expect(page.locator('.notesItem')).to_have_count(1)
    page.locator('#notesColorFilter').select_option('')
    page.locator('.notesItem').click()
    page.locator('#notesMenuLabel').click()
    page.locator('#notesDuplicate').click()
    page.locator('#notesBack').click()
    expect(page.locator('.notesItem')).to_have_count(2)
    page.locator('#notesNew').click()
    expect(page.locator('#quickNoteEditor')).to_be_focused()
    page.locator('#quickNoteEditor').fill('Synthetic second note')
    page.locator('#notesBack').click()
    expect(page.locator('.notesItem')).to_have_count(3)
    print('PASS Phase 2 legacy, folders, tags, colors, selection and offline',lang,width,theme,flush=True)
 server.shutdown()
