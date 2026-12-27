from pathlib import Path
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
out=Path(gettempdir())/'quick-notes-phase2-review'
out.mkdir(parents=True,exist_ok=True)
key='production-calculator-quick-notes-v1'
with TemporaryDirectory() as tmp,ThreadingHTTPServer(('127.0.0.1',0),suite['Quiet']) as server:
 suite['Quiet'].state={'root':root,'offline':False}
 cert,keyfile=Path(tmp)/'cert',Path(tmp)/'key'
 run(['openssl','req','-x509','-nodes','-newkey','rsa:2048','-days','1','-subj','/CN=localhost','-keyout',str(keyfile),'-out',str(cert)],check=True,capture_output=True)
 tls=SSLContext(PROTOCOL_TLS_SERVER);tls.load_cert_chain(cert,keyfile);server.socket=tls.wrap_socket(server.socket,server_side=True)
 Thread(target=server.serve_forever,daemon=True).start()
 with sync_playwright() as pw,pw.chromium.launch(executable_path=which('chromium'),args=['--ignore-certificate-errors']) as browser:
  for lang,width in [('es',390),('en',1280)]:
   with browser.new_context(viewport={'width':width,'height':844},ignore_https_errors=True) as ctx:
    suite['seed_preferences'](ctx,lang,'dark' if lang=='es' else 'light','blue')
    page=ctx.new_page()
    page.add_init_script("""if(!localStorage.getItem('production-calculator-quick-notes-v1')) localStorage.setItem('production-calculator-quick-notes-v1',JSON.stringify([{id:'legacy',timestamp:1700000000000,timeZone:'UTC',context:{line:'3',view:'calc',operation:'treat'},text:'Legacy note',html:'<ul data-checklist><li data-done="true">Legacy note</li></ul>'}]))""")
    suite['start'](page,f'https://127.0.0.1:{server.server_port}/')
    page.locator('#quickNotesLaunch').click()
    expect(page.locator('#notesListView')).to_be_visible()
    expect(page.locator('#notesEditorView')).to_be_hidden()
    toolbar_heights=page.evaluate("""() => ['#notesNew','.notesFilters','#notesFolders'].map(selector=>document.querySelector(selector).getBoundingClientRect().height)""")
    assert toolbar_heights==[48,48,48],(lang,width,toolbar_heights)
    page.screenshot(path=str(out/f'notes-list-{lang}-{width}.png'))
    page.locator('#notesFolders').click()
    page.locator('#folderName').fill('Seeds')
    page.locator('#folderCreate').click()
    expect(page.locator('.folderRow')).to_have_count(1)
    page.screenshot(path=str(out/f'notes-folders-{lang}-{width}.png'))
    page.once('dialog',lambda d:d.accept('Seeds renamed'))
    page.locator('[data-folder-action="rename"]').click()
    expect(page.locator('.folderRow strong')).to_have_text('Seeds renamed')
    page.locator('#notesFolders').click()
    page.locator('button[data-id="legacy"]').click()
    expect(page.locator('#quickNoteEditor [role="checkbox"]')).to_have_attribute('aria-checked','true')
    before=page.evaluate('(key)=>localStorage.getItem(key)',key)
    page.locator('#notesBack').click()
    assert page.evaluate('(key)=>localStorage.getItem(key)',key)==before
    page.locator('.notesItem').click()
    page.locator('#notesTitle').fill('Synthetic order')
    page.locator('#notesMenuLabel').click()
    page.locator('#notesFolder').select_option(label='Seeds renamed')
    page.locator('#notesTagEntry').fill('seed')
    page.locator('#notesTagAdd').click()
    page.locator('#notesTagsList input').fill('seedling')
    page.locator('#notesTagsList input').press('Tab')
    page.locator('#notesTagEntry').fill('review')
    page.locator('#notesTagAdd').click()
    page.locator('#notesMenuLabel').click()
    page.locator('#notesBackgroundButton').click()
    page.screenshot(path=str(out/f'notes-palette-{lang}-{width}.png'))
    for color in ('blue','green','pink','yellow'):
     page.locator(f'#notesBackgroundPalette [data-color={color}]').click()
     ratio=page.locator('#notesPaper').evaluate('''el=>{
       const parse=s=>s.match(/[0-9]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4});
       const lum=v=>v[0]*.2126+v[1]*.7152+v[2]*.0722;
       const st=getComputedStyle(el),a=lum(parse(st.color)),b=lum(parse(st.backgroundColor));
       return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
     }''')
     assert ratio>=4.5,(lang,color,ratio)
     if color!='yellow':page.locator('#notesBackgroundButton').click()
    page.locator('#notesMenuLabel').click()
    page.screenshot(path=str(out/f'notes-options-{lang}-{width}.png'))
    page.locator('#notesMenuLabel').click()
    page.locator('#quickNoteEditor').click()
    background_button=page.locator('#notesBackgroundButton')
    expect(background_button).to_have_attribute('aria-label','Color de nota' if lang=='es' else 'Note color')
    expect(background_button.locator('svg')).to_have_count(1)
    assert background_button.locator('svg path').count()>0
    background_button.click()
    swatches=page.locator('#notesBackgroundPalette .notesSwatch')
    expect(swatches).to_have_count(5)
    for swatch in swatches.all():
     assert swatch.get_attribute('aria-label')
     assert swatch.evaluate("el=>getComputedStyle(el).backgroundColor")!='rgba(0, 0, 0, 0)'
    page.locator('#notesBackgroundButton').click()
    page.locator('#notesTextColorButton').click()
    text_swatches=page.locator('#notesTextPalette .notesSwatch')
    expect(text_swatches).to_have_count(5)
    for swatch in text_swatches.all():
     assert swatch.get_attribute('aria-label')
     assert swatch.evaluate("el=>getComputedStyle(el).backgroundColor")!='rgba(0, 0, 0, 0)'
    page.locator('#notesTextColorButton').click()
    page.locator('#quickNoteEditor').press('End')
    page.keyboard.type(' checked')
    page.wait_for_timeout(500)
    page.screenshot(path=str(out/f'notes-compact-{lang}-{width}.png'))
    if width<700: page.locator('#notesMore').click()
    page.screenshot(path=str(out/f'notes-expanded-{lang}-{width}.png'))
    page.evaluate('''() => {const text=document.querySelector('#quickNoteEditor li').lastChild; const range=document.createRange();range.selectNodeContents(text);const selection=getSelection();selection.removeAllRanges();selection.addRange(range);}''')
    page.locator('#notesTextColorButton').click()
    page.locator('#notesTextPalette [data-color=blue]').click()
    page.wait_for_timeout(500)
    page.screenshot(path=str(out/f'notes-editor-{lang}-{width}.png'))
    page.locator('#notesMenuLabel').click()
    page.locator('#notesPin').click()
    page.locator('#notesBack').click()
    page.screenshot(path=str(out/f'notes-colored-list-{lang}-{width}.png'))
    colors=page.locator('.notesItem').evaluate('el=>[getComputedStyle(el).color,getComputedStyle(el.closest("article")).backgroundColor]')
    assert colors[0] in ('rgb(66, 43, 6)','rgb(23, 37, 84)') and colors[1]=='rgb(254, 243, 199)',colors
    page.locator('#notesFolders').click()
    folder_id=page.locator('[data-folder-action=delete]').get_attribute('data-id')
    assert page.evaluate('(key)=>JSON.parse(localStorage.getItem(key))[0].folderId',key)==folder_id
    page.once('dialog',lambda d:d.accept())
    page.locator('[data-folder-action="delete"]').click()
    expect(page.locator('.folderRow')).to_have_count(0)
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
    expect(page.locator('.folderRow strong')).to_have_text('Offline folder')
    page.locator('#notesFolders').click()
    expect(page.locator('.notesItem')).to_have_count(1)
    page.locator('.notesItem').click()
    expect(page.locator('#notesTitle')).to_have_value('Synthetic order')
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
    page.locator('#quickNoteEditor').fill('Synthetic second note')
    page.locator('#notesBack').click()
    expect(page.locator('.notesItem')).to_have_count(3)
    print('PASS Phase 2 legacy, timestamps, tags, search, pin, archive, autosave and offline',lang,flush=True)
 server.shutdown()
