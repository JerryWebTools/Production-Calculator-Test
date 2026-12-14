"""Exercise Build 59 on loopback with Playwright and Chromium."""
import argparse
import json
import io
import tarfile
from datetime import datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from ssl import PROTOCOL_TLS_SERVER, SSLContext
from subprocess import run
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PREF = "production-calculator-v23-preferences"
SAVED = "production-calculator-v22-saved"
BASE = "production-calculator-v25-test-build-59-line1-v1"
BUILD58 = "132cd0b4b353ad5cc96450c9d25f5d360370bee9"
CACHE58 = "production-calculator-v25-test-build-58-line1-v1"


class Quiet(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):
        super().__init__(*args,directory=self.state["root"],**kwargs)

    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header("Cache-Control","no-store")
        super().end_headers()


def select(page, ident):
    return page.locator("#" + ident)


def start(page, url):
    page.goto(url)
    release = select(page, "whatsNewClose")
    if release.is_visible():
        expect(select(page, "whatsNewTitle")).to_contain_text("Build 59")
        release.click()


def open_line(page):
    page.locator('[data-line="1"]').click()
    select(page, "productionDetails").locator("summary").click()


def time_row(page, stage, number, start_time, finish_time, comment=""):
    prefix = f"prod-{stage}-{number}"
    select(page, f"{prefix}-start").fill(start_time)
    select(page, f"{prefix}-finish").fill(finish_time)
    if comment:
        page.locator(f'[data-stage="{stage}"][data-period="{number}"] .prodComment').fill(comment)
    page.evaluate("document.activeElement.blur()")


def assert_fit(page):
    assert page.evaluate("document.documentElement.scrollWidth === document.documentElement.clientWidth")
    if page.viewport_size["width"] <= 860:
        assert page.evaluate("document.body.clientHeight >= window.innerHeight")
    assert page.locator('[data-stage="run"] .productionTimeGrid').first.evaluate("""grid=>{
      const boxes = Array.from(grid.children,e=>e.getBoundingClientRect());
      return boxes[0].bottom===boxes[1].bottom && boxes[1].bottom===boxes[2].bottom &&
        boxes[0].right<=boxes[1].left && boxes[1].right<=boxes[2].left;
    }""")
    measurements = page.locator('[data-stage="run"] .productionTimeGrid').first.evaluate("""grid=>
      [...grid.querySelectorAll('.productionTimeControl input')].map(input=>{
        const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
        const css = getComputedStyle(input);
        ctx.font = css.font;
        ctx.letterSpacing = css.letterSpacing;
        return [ctx.measureText('12:00 PM').width + parseFloat(css.paddingLeft) + parseFloat(css.paddingRight), input.clientWidth];
      })""")
    assert all(needed <= available+1 for needed,available in measurements), measurements
    pair = page.locator(".productionResultPair")
    boxes = pair.locator(":scope > div").all()
    first, second = [box.bounding_box() for box in boxes]
    assert first["x"] + first["width"] <= second["x"]
    assert page.locator(".productionResults .qsSmallCards").evaluate(
        "el=>getComputedStyle(el).gridTemplateColumns.split(' ').length===2"
    )
    assert page.locator("#sampleRows .l1RowTotal strong").first.evaluate("""el=>{
      const css=getComputedStyle(el);
      return css.whiteSpace==='nowrap' && parseFloat(css.borderLeftWidth)>0 &&
        css.fontSize===getComputedStyle(document.querySelector('.sampleWeight')).fontSize &&
        css.fontWeight===getComputedStyle(document.querySelector('.sampleWeight')).fontWeight &&
        getComputedStyle(el.previousElementSibling).fontWeight===
          getComputedStyle(document.querySelector('.sampleWeight').closest('label')).fontWeight &&
        el.scrollWidth<=el.clientWidth && el.offsetHeight===document.querySelector('.sampleWeight').offsetHeight;
    }"""), "Custom sample weight box does not fit or match sample input"
    assert page.locator("#productionDetails").evaluate(
        "el=>el.nextElementSibling.id==='packAll'"
    )


def seed_preferences(context, language, theme, color):
    value = json.dumps({"language": language, "theme": theme, "color": color})
    context.add_init_script(
        f"if (!localStorage.getItem({json.dumps(PREF)})) "
        f"localStorage.setItem({json.dumps(PREF)}, {json.dumps(value)})"
    )


def populate(page):
    time_row(page, "prep", 0, "6:00 AM", "7:00 AM", "Preparation")
    time_row(page, "run", 0, "7:00 AM", "9:00 AM", "First run")
    page.locator('[data-add="run"]').click()
    time_row(page, "run", 1, "11:00 AM", "2:00 PM", "Second run")
    time_row(page, "clean", 0, "2:00 PM", "2:30 PM", "Cleandown")
    time_row(page, "down", 0, "7:20 AM", "7:45 AM", "First event")
    page.locator('[data-add="down"]').click()
    time_row(page, "down", 1, "7:40 AM", "7:50 AM", "Overlap")
    expect(select(page, "productionNet")).to_have_text("6.00 HR")
    expect(select(page, "productionBreaks")).to_have_text("0.50 HR")
    expect(page.locator('[data-production-result="down"]')).to_have_text("0.50 HR")


def matrix(browser, url, out):
    widths = [320, 375, 390, 414, 440, 1280]
    for mode in ("light", "dark"):
        for index, color in enumerate(("blue", "red", "green", "yellow", "pink", "gray", "black")):
            width = widths[index % len(widths)]
            lang = "en" if index % 2 == (mode == "dark") else "es"
            with browser.new_context(viewport={"width": width, "height": 844}, service_workers="block", is_mobile=width<=440, has_touch=width<=440, ignore_https_errors=True) as context:
                seed_preferences(context, lang, mode, color)
                page = context.new_page()
                page.set_default_timeout(5000)
                start(page, url)
                page.locator('[data-line="1"]').click()
                panel = select(page, "productionDetails")
                assert not panel.evaluate("el=>el.open")
                panel.locator("summary").click()
                expect(panel.locator("summary")).to_contain_text("Detalles de producción" if lang == "es" else "Production Details")
                assert page.evaluate("document.documentElement.dataset.quickAccent") == color
                assert page.evaluate("document.documentElement.dataset.theme") == mode
                launch = select(page, "quickNotesLaunch")
                expect(launch).to_have_attribute("aria-label", "Notas rápidas" if lang == "es" else "Quick Notes")
                assert launch.evaluate("""button=>{
                    const swatch=document.createElement('div');
                    swatch.style.backgroundColor='var(--accent)';
                    document.body.append(swatch);
                    const expected=getComputedStyle(swatch).backgroundColor;
                    swatch.remove();
                    return getComputedStyle(button).backgroundColor===expected &&
                        button.querySelector('svg path')!==null;
                }""")
                time_row(page, "run", 0, "11:00 AM", "2:00 PM")
                expect(select(page, "productionNet")).to_have_text("2.75 HR")
                expect(select(page, "productionBreakStatus")).to_have_text("Excluidos automáticamente" if lang == "es" else "Automatically excluded")
                select(page, "samplesToggle").click()
                sample = page.locator("#sampleRows .sample-row").first
                expect(sample.locator(".sampleUnit")).to_have_value("KG")
                sample.locator(".sampleWeight").fill("2")
                expect(sample.locator(".l1RowTotal strong")).to_have_text("2.000 KG")
                assert_fit(page)
                run=page.locator('[data-stage="run"][data-period="0"]')
                date_toggle=run.locator(".prodDatesToggle")
                date_toggle.click()
                assert run.locator(".productionDates").evaluate("""el=>{
                    const bounds=el.getBoundingClientRect();
                    const [a,b]=[...el.querySelectorAll('input')].map(input=>input.getBoundingClientRect());
                    return a.left>=bounds.left && a.right+5<=b.left && b.right<=bounds.right &&
                        Math.abs(a.width-b.width)<1 && document.documentElement.scrollWidth===document.documentElement.clientWidth;
                }""")
                if out and width in (320,390) and color in ("blue","green"):
                    run.locator(".productionDates").screenshot(path=out/f"production-dates-{width}-{lang}-{mode}.png")
                date_toggle.click()
                select(page,"quickNotesLaunch").click()
                notes=select(page,"quickNotes")
                expect(notes.locator("#quickNotesSavedTitle")).to_have_text("Notas guardadas" if lang=="es" else "Saved Notes")
                assert notes.evaluate("el=>el.scrollWidth===el.clientWidth")
                expect(select(page,"quickNotesClose")).to_be_focused()
                original = notes.evaluate("el=>[getComputedStyle(el).backgroundColor,getComputedStyle(el).color]")
                appearance = select(page,"quickNotesAppearance")
                expect(appearance).to_have_attribute("aria-label",
                    ("Cambiar notas a apariencia oscura" if mode=="light" else "Cambiar notas a apariencia clara") if lang=="es" else
                    ("Switch notes to dark appearance" if mode=="light" else "Switch notes to light appearance"))
                appearance.click()
                expect(notes).to_have_attribute("data-appearance","dark" if mode=="light" else "light")
                assert notes.evaluate("el=>[getComputedStyle(el).backgroundColor,getComputedStyle(el).color]")==original
                assert page.evaluate("document.documentElement.dataset.theme")==mode
                if out and width==390:
                    editor = select(page,"quickNoteEditor")
                    editor.fill("Production notes" if lang=="en" else "Notas de producción")
                    select_editor_text(page,"Production notes" if lang=="en" else "Notas de producción")
                    notes.locator('[data-format="highlight"]').click()
                    notes.locator('button[type="submit"]').click()
                    editor.fill("Production notes" if lang=="en" else "Notas de producción")
                    select_editor_text(page,"Production notes" if lang=="en" else "Notas de producción")
                    notes.locator('[data-format="highlight"]').click()
                    page.evaluate("getSelection().collapseToEnd()")
                    page.screenshot(path=out/f"notes-{'dark' if mode=='light' else 'light'}-{lang}.png")
                select(page,"quickNotesClose").click()
                if out and width == 390:
                    populate(page)
                    height = panel.evaluate("el=>Math.ceil(el.getBoundingClientRect().height)")
                    page.set_viewport_size({"width":width,"height":height+100})
                    panel.screenshot(path=out / f"production-details-{lang}-{mode}.png")
                    panel.locator(".productionResults").screenshot(path=out / f"production-results-{lang}-{mode}.png")
                    page.set_viewport_size({"width":width,"height":844})
                select(page, "homeShortcut").click()
                page.locator('[data-line="3"]').click()
                expect(panel).to_be_hidden()
                print(f"PASS {width}px {lang} {mode} {color}", flush=True)


def lifecycle(playwright, chromium, url, out):
    with TemporaryDirectory() as profile:
        options = {"executable_path": chromium, "viewport": {"width": 390, "height": 844},
                   "is_mobile": True, "has_touch": True, "timezone_id": "America/Los_Angeles",
                   "ignore_https_errors": True, "args": ["--ignore-certificate-errors"]}
        with playwright.chromium.launch_persistent_context(profile, **options) as context:
            page = context.pages[0]
            page.set_default_timeout(6000)
            start(page, url)
            page.wait_for_function("key=>navigator.serviceWorker.controller && caches.has(key)", arg=BASE)
            select(page, "quickNotesLaunch").click()
            notes = select(page, "quickNotes")
            expect(select(page, "quickNotesClose")).to_be_focused()
            notes.locator("#quickNoteEditor").fill("Home test note")
            notes.locator('[type="submit"]').click()
            expect(notes.locator("article")).to_contain_text("Home test note")
            select(page, "quickNotesClose").click()

            open_line(page)
            run = select(page, "prod-run-0-start")
            expect(run).to_have_value("")
            page.clock.set_fixed_time(datetime.fromisoformat("2026-12-12T14:20:31-08:00"))
            page.locator('[data-stage="prep"] [data-now="start"]').click()
            expect(select(page, "prod-prep-0-start")).to_have_value("2:20 PM")
            assert page.evaluate("""()=>JSON.parse(localStorage.getItem('production-calculator-line1-draft'))
                .production.prep.start.captured===Date.parse('2026-12-12T14:20:31-08:00')""")
            populate(page)
            page.locator('[data-stage="run"][data-period="1"] .prodRemove').click()
            expect(page.locator('[data-stage="run"]')).to_have_count(1)
            expect(select(page, "productionNet")).to_have_text("3.25 HR")
            page.locator('[data-add="run"]').click()
            time_row(page, "run", 1, "11:00 AM", "2:00 PM", "Second run")
            page.locator('[data-stage="down"][data-period="1"] .prodRemove').click()
            expect(page.locator('[data-production-result="down"]')).to_have_text("0.42 HR")
            page.locator('[data-add="down"]').click()
            time_row(page, "down", 1, "7:40 AM", "7:50 AM", "Overlap")
            select(page, "productionEdit").click()
            select(page, "productionManual").fill("9")
            page.locator('.productionBreakForm [type="submit"]').click()
            expect(select(page, "productionManualError")).to_be_visible()
            select(page, "productionManual").fill("0.75")
            page.locator('.productionBreakForm [type="submit"]').click()
            expect(select(page, "productionNet")).to_have_text("5.75 HR")
            expect(select(page, "productionBreakStatus")).to_have_text("Manually adjusted")

            page.locator('[data-l1-unit="KG"]').click()
            for ident,value in {"packSize":"1","ea":"2","calcId":"Production time test"}.items():
                select(page, ident).fill(value)
            select(page, "samplesToggle").click()
            sample = page.locator("#sampleRows .sample-row").first
            sample.locator(".sampleUnit").select_option("LB")
            sample.locator(".sampleWeight").fill("2.2046")
            select(page, "save").click()
            expect(page.locator("#savedList .qsSavedInfo strong")).to_have_text("Production time test")
            old = page.evaluate("""key=>{
                const rows=JSON.parse(localStorage.getItem(key)), legacy={...rows[0],id:'legacy',label:'Legacy order'};
                delete legacy.production;
                localStorage.setItem(key,JSON.stringify([...rows,legacy]));
                return rows[0].production;
            }""", SAVED)
            select(page, "settingsBtn").click()
            select(page, "prefLanguage").select_option("es")
            select(page, "back").click()
            expect(select(page, "productionDetails").locator("summary")).to_contain_text("Detalles de producción")
            select(page, "homeShortcut").click()
            open_line(page)
            expect(select(page, "productionNet")).to_have_text("5.75 HR")
            select(page, "quickNotesLaunch").click()
            notes.locator("#quickNoteEditor").fill("Line context test note")
            notes.locator('[type="submit"]').click()
            expect(notes.locator("article").first.locator("time")).to_contain_text("Línea 1")
            if out:
                notes.screenshot(path=out / "quick-notes-es.png")
            select(page, "quickNotesClose").click()

        with playwright.chromium.launch_persistent_context(profile, **options) as context:
            page = context.pages[0]
            page.set_default_timeout(6000)
            context.set_offline(True)
            start(page, url)
            open_line(page)
            expect(select(page, "productionNet")).to_have_text("5.75 HR")
            select(page, "productionEdit").click()
            select(page, "productionAuto").click()
            expect(select(page, "productionNet")).to_have_text("6.00 HR")
            # Both restored data and stored calculations are available offline.
            page.locator("#savedList .qsSavedItem").filter(has_text="Production time test").locator(".load").click()
            select(page, "productionDetails").locator("summary").click()
            expect(select(page, "productionNet")).to_have_text("5.75 HR")
            assert page.evaluate("""()=>JSON.parse(localStorage.getItem('production-calculator-line1-draft')).production""")==old
            select(page, "samplesToggle").click()
            expect(page.locator("#sampleRows .sampleUnit")).to_have_value("LB")
            page.locator('#savedList .qsSavedItem').filter(has_text="Legacy order").locator(".load").click()
            select(page, "productionDetails").locator("summary").click()
            expect(select(page, "productionNet")).to_have_text("0.00 HR")
            expect(select(page, "prod-run-0-start")).to_have_value("")

            # A cancelled reset preserves time; a confirmed reset clears only calculation data.
            time_row(page, "run", 0, "9:00 AM", "10:00 AM")
            select(page, "l1Reset").click()
            select(page, "qsCancelReset").click()
            expect(select(page, "productionNet")).to_have_text("1.00 HR")
            select(page, "l1Reset").click()
            select(page, "qsConfirmReset").click()
            select(page, "productionDetails").locator("summary").click()
            expect(select(page, "prod-run-0-start")).to_have_value("")
            select(page, "quickNotesLaunch").click()
            notes = select(page, "quickNotes")
            expect(notes.locator("article")).to_have_count(2)
            entry = notes.locator("article").filter(has_text="Line context")
            entry.locator('[data-action="edit"]').click()
            notes.locator("#quickNoteEditor").fill("<b>Edited offline</b>")
            notes.locator('[type="submit"]').click()
            edited = notes.locator("article").filter(has_text="<b>Edited offline</b>")
            expect(edited.locator("b")).to_have_count(0)
            edited.locator('[data-action="delete"]').click()
            notes.locator('.quickNotesConfirm [data-note-copy="cancel"]').click()
            expect(notes.locator("article")).to_have_count(2)
            edited.locator('[data-action="delete"]').click()
            notes.locator('.quickNotesConfirm [data-note-copy="delete"]').click()
            expect(notes.locator("article")).to_have_count(1)
            expect(notes.locator("article")).to_contain_text("Home test note")
        print("PASS reopen offline, saved and legacy restoration, reset, notes lifecycle", flush=True)


def select_editor_text(page, text):
    page.locator("#quickNoteEditor").evaluate("""(editor,text)=>{
      editor.focus();
      const walker = document.createTreeWalker(editor,NodeFilter.SHOW_TEXT);
      let node;
      while ((node=walker.nextNode())) {
        const offset=node.data.indexOf(text);
        if (offset<0) continue;
        const range=document.createRange();
        range.setStart(node,offset);
        range.setEnd(node,offset+text.length);
        const selected=getSelection();
        selected.removeAllRanges();
        selected.addRange(range);
        editor.dispatchEvent(new Event('selectionchange',{bubbles:true}));
        return;
      }
      throw new Error('Text is missing: '+text);
    }""",text)


def smart_and_rich(browser,url,out):
    with browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,
                             ignore_https_errors=True,timezone_id="America/Los_Angeles") as context:
        page= context.new_page()
        page.set_default_timeout(6000)
        page.clock.set_fixed_time(datetime.fromisoformat("2026-12-12T09:00:00-08:00"))
        start(page,url)
        key="production-calculator-quick-notes-v1"
        page.evaluate(r"""key=>localStorage.setItem(key, JSON.stringify([{
            id:'legacy',timestamp:Date.now(),timeZone:'America/Los_Angeles',context:{view:'home'},
            text:'<b>Legacy text & symbols</b>\nSecond line'
        }]))""",key)
        open_line(page)
        run=select(page,"prod-run-0-start")
        expect(run).to_have_attribute("inputmode","numeric")
        expect(run).to_have_attribute("placeholder","6:30 AM")
        expect(run).to_have_value("")
        expect(select(page,"prod-prep-0-start")).to_have_attribute("placeholder","6:00 AM")
        expect(select(page,"prod-clean-0-finish")).to_have_attribute("placeholder","10:30 AM")
        expect(select(page,"prod-down-0-finish")).to_have_attribute("placeholder","7:15 AM")
        time_row(page,"prep",0,"6","630")
        expect(select(page,"prod-prep-0-finish")).to_have_value("6:30 AM")
        time_row(page,"run",0,"630","900")
        expect(select(page,"productionNet")).to_have_text("2.75 HR")
        page.locator('[data-add="run"]').click()
        time_row(page,"run",1,"6","")
        expect(page.locator('[data-stage="run"][data-period="1"] .productionError')).to_contain_text("four-digit")
        time_row(page,"run",1,"1100","230")
        expect(select(page,"prod-run-1-finish")).to_have_value("2:30 PM")
        expect(page.locator('[data-stage="run"][data-period="1"] [data-day="start"]')).to_have_value("2026-12-12")
        time_row(page,"clean",0,"2400","")
        expect(page.locator('[data-stage="clean"] .productionError')).to_contain_text("valid time")
        time_row(page,"clean",0,"230","3:00 PM")
        expect(select(page,"prod-clean-0-start")).to_have_value("2:30 PM")
        expect(page.locator('[data-stage="clean"] [data-day="start"]')).to_have_value("2026-12-12")

        time_row(page,"down",0,"700","715","First event")
        page.locator('[data-stage="down"] .prodDatesToggle').click()
        expect(page.locator('[data-stage="down"][data-period="0"] .productionDates')).to_be_visible()
        page.locator('[data-add="down"]').click()
        expect(page.locator('[data-stage="down"][data-period="1"] .productionDates')).to_be_hidden()
        time_row(page,"down",1,"1135","1145","Second event")
        expect(page.locator('[data-stage="down"][data-period="1"] [data-day="start"]')).to_have_value("2026-12-12")
        expect(page.locator("[data-production-result=down]")).to_have_text("0.42 HR")
        dates=page.locator('[data-stage="down"][data-period="0"] .productionDates')
        assert dates.evaluate("""el=>{
          const date=el.getBoundingClientRect();
          const [a,b]=[...el.querySelectorAll('input')].map(input=>input.getBoundingClientRect());
          return a.right<=b.left && b.right<=date.right;
        }""")
        select(page,"samplesToggle").click()
        page.locator("#sampleRows .sampleWeight").fill("2")
        expect(page.locator("#sampleRows .sampleUnit")).to_have_value("KG")
        expect(page.locator("#sampleRows .l1RowTotal strong")).to_have_text("2.000 KG")
        if out:
            page.locator("#samplesBody").screenshot(path=out/"custom-samples.png")
            dates.screenshot(path=out/"expanded-dates.png")
            page.locator('.productionStage:has([data-stage="down"])').screenshot(path=out/"multiple-downtime.png")
            panel=select(page,"productionDetails")
            tall=panel.evaluate("el=>Math.ceil(el.getBoundingClientRect().height)")
            page.set_viewport_size({"width":390,"height":tall+100})
            panel.screenshot(path=out/"production-details.png")
            panel.locator(".productionResults").screenshot(path=out/"production-results.png")
            page.set_viewport_size({"width":390,"height":844})

        # Explicit date survives later editing, and cleandown inherits the final run date.
        row=page.locator('[data-stage="run"][data-period="1"]')
        row.locator(".prodDatesToggle").click()
        row.locator('[data-day="start"]').fill("2026-12-13")
        row.locator('[data-day="finish"]').fill("2026-12-13")
        time_row(page,"run",1,"1100","1430")
        expect(row.locator('[data-day="start"]')).to_have_value("2026-12-13")
        time_row(page,"clean",0,"1430","1500")
        expect(page.locator('[data-stage="clean"] [data-day="start"]')).to_have_value("2026-12-13")

        page.evaluate("window.scrollTo(0,640)")
        scroll=page.evaluate("window.scrollY")
        select(page,"quickNotesLaunch").click()
        dialog=select(page,"quickNotes")
        editor=select(page,"quickNoteEditor")
        expect(select(page,"quickNotesClose")).to_be_focused()
        assert dialog.evaluate("el=>el.clientWidth===innerWidth && el.clientHeight===innerHeight")
        legacy=dialog.locator('article[data-id="legacy"]')
        expect(legacy.locator(".quickNoteContent")).to_contain_text("<b>Legacy text & symbols</b>")
        expect(legacy.locator(".quickNoteContent b")).to_have_count(0)
        if out:
            page.screenshot(path=out/"quick-notes.png")

        def format_note(action,text=None):
            if text:
                select_editor_text(page,text)
            dialog.locator(f'[data-format="{action}"]').click()

        editor.fill("Inspection")
        format_note("bold","Inspection")
        expect(editor.locator("b,strong")).to_have_text("Inspection")
        format_note("undo")
        expect(editor.locator("b,strong")).to_have_count(0)
        format_note("redo")
        expect(editor.locator("b,strong")).to_have_text("Inspection")
        format_note("italic","Inspection")
        format_note("underline","Inspection")
        format_note("highlight","Inspection")
        format_note("heading","Inspection")
        expect(editor.locator("h3")).to_have_text("Inspection")
        editor.press("Control+End")
        editor.press("Enter")
        page.keyboard.insert_text("Record start time")
        format_note("bullets","Record start time")
        expect(editor.locator("ul:not([data-checklist])")).to_contain_text("Record start time")
        format_note("numbers","Record start time")
        expect(editor.locator("ol")).to_contain_text("Record start time")
        editor.press("Control+End")
        editor.press("Enter")
        editor.press("Enter")
        page.keyboard.insert_text("Check line is clear")
        format_note("checklist","Check line is clear")
        expect(editor.locator("ul[data-checklist]")).to_contain_text("Check line is clear")
        editor.get_by_role("checkbox").click()
        expect(editor.get_by_role("checkbox")).to_have_attribute("aria-checked","true")

        editor.evaluate("""el=>{
          const data=new DataTransfer();
          data.setData('text/html','<img src=x onerror=alert(1)><script>bad()</script>');
          data.setData('text/plain',' — clipboard text');
          el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
        }""")
        expect(editor.locator("script,img")).to_have_count(0)
        dialog.locator('button[type="submit"]').click()
        expect(select(page,"quickNotesClose")).to_be_focused()
        record=dialog.locator("article").first
        expect(record.locator("time")).to_contain_text("Line 1 · Treat Only")
        expect(record.locator("h3")).to_have_text("Inspection")
        expect(record.locator("h3 mark")).to_have_text("Inspection")
        expect(record.locator("h3 :is(b,strong)")).to_contain_text("Inspection")
        expect(record.locator("h3 :is(em,i)")).to_contain_text("Inspection")
        expect(record.locator("h3 u")).to_contain_text("Inspection")
        expect(record.locator("ol")).to_contain_text("Record start time")
        expect(record.get_by_role("checkbox")).to_have_attribute("aria-checked","true")
        if out:
            page.screenshot(path=out/"quick-notes-formatted.png")
        record.get_by_role("checkbox").click()
        select(page,"quickNotesClose").click()
        assert abs(page.evaluate("window.scrollY") - scroll)<=1
        select(page,"quickNotesLaunch").click()
        record=dialog.locator("article").first
        expect(record.get_by_role("checkbox")).to_have_attribute("aria-checked","false")
        record.locator('[data-action="edit"]').click()
        expect(editor).to_be_focused()
        expect(editor.locator("h3 mark")).to_contain_text("Inspection")
        expect(editor.get_by_role("checkbox")).to_have_attribute("aria-checked","false")
        dialog.locator('button[type="submit"]').click()
        expect(dialog.locator("article")).to_have_count(2)
        expect(legacy.locator(".quickNoteContent")).to_contain_text("Second line")
        assert page.evaluate("""key=>{
            const notes=JSON.parse(localStorage.getItem(key));
            return notes[1].text.startsWith('<b>Legacy') && !notes[1].html &&
                !/<script|<img|onerror=/i.test(notes[0].html);
        }""",key)
        print("PASS smart input, editable dates, legacy notes, rich formatting and checklist persistence",flush=True)


def verify_checklist(browser,url):
    with browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,
                             ignore_https_errors=True) as context:
        page = context.new_page()
        page.set_default_timeout(5000)
        start(page,url)
        editor = select(page,"quickNoteEditor")
        notes = select(page,"quickNotes")
        key = "production-calculator-quick-notes-v1"
        page.evaluate("""key=>localStorage.setItem(key,JSON.stringify([
          {id:'fixture',timestamp:Date.now(),timeZone:'UTC',context:{line:'1',operation:'treat'},
           text:'Before Keep this Also keep After',
           html:'<p>Before</p><ul data-checklist><li data-done="true"><b>Keep this</b></li><li>Also keep</li></ul><p>After</p>'},
          {id:'plain',timestamp:Date.now(),timeZone:'UTC',context:{view:'home'},text:'Older plain note'}
        ]))""",key)
        select(page,"quickNotesLaunch").click()
        fixture = notes.locator('article[data-id="fixture"]')
        rows = editor.locator("ul[data-checklist] > li")

        def edit():
            fixture.locator('[data-action="edit"]').click()

        def toolbar(action):
            notes.locator(f'[data-format="{action}"]').click()

        def caret(selector,end=False):
            editor.locator(selector).evaluate("""(el,end)=>{
              document.getElementById('quickNoteEditor').focus();
              const anchor=el.lastChild?.nodeType===Node.TEXT_NODE ? el.lastChild : el;
              const offset=end ? (anchor.length ?? anchor.childNodes.length) :
                (anchor===el && el.firstElementChild?.matches('.quickNoteCheck') ? 1 : 0);
              getSelection().setBaseAndExtent(anchor,offset,anchor,offset);
              document.dispatchEvent(new Event('selectionchange'));
            }""",end)

        edit()
        select_editor_text(page,"Keep this")
        page.evaluate("getSelection().collapseToEnd()")
        page.keyboard.press("Enter")
        expect(rows).to_have_count(3)
        expect(rows.nth(0).get_by_role("checkbox")).to_have_attribute("aria-checked","true")
        expect(rows.nth(1).get_by_role("checkbox")).to_have_attribute("aria-checked","false")
        toolbar("undo")
        expect(rows).to_have_count(2)
        assert page.evaluate("getSelection().anchorOffset")==len("Keep this")
        toolbar("redo")
        expect(rows).to_have_count(3)
        page.keyboard.press("Enter")
        page.keyboard.press("Enter")
        expect(rows).to_have_count(2)
        page.keyboard.insert_text("Plain text after the exit")
        expect(editor.locator("p,div").filter(has_text="Plain text after the exit")).to_be_visible()
        expect(rows.nth(1)).to_contain_text("Also keep")

        edit()
        caret("ul[data-checklist] > li:last-child",True)
        page.keyboard.press("Enter")
        page.keyboard.press("Backspace")
        page.keyboard.press("Backspace")
        expect(rows).to_have_count(2)
        expect(editor).to_contain_text("Before")
        expect(editor).to_contain_text("After")
        expect(rows.nth(0)).to_contain_text("Keep this")
        expect(rows.nth(1)).to_contain_text("Also keep")

        edit()
        caret("ul[data-checklist] > li:first-child")
        page.keyboard.press("Enter")
        expect(rows).to_have_count(3)
        caret("ul[data-checklist] > li:first-child")
        for _ in range(3):
            page.keyboard.press("Backspace")
        expect(rows).to_have_count(2)
        expect(editor.locator("p").first).to_have_text("Before")
        expect(rows.first.get_by_role("checkbox")).to_have_attribute("aria-checked","true")

        edit()
        editor.locator("ul[data-checklist]").evaluate("""list=>{
           const position=list.childNodes.length;
           getSelection().setBaseAndExtent(list,position,list,position);
           list.dispatchEvent(new InputEvent('beforeinput',{inputType:'insertParagraph',bubbles:true,cancelable:true}));
        }""")
        expect(rows).to_have_count(3)
        expect(rows.nth(1)).to_contain_text("Also keep")
        assert rows.nth(2).evaluate("el=>!el.textContent.trim()")

        # A newly created empty list also exits after one Enter.
        editor.fill("")
        toolbar("checklist")
        expect(rows).to_have_count(1)
        page.keyboard.press("Enter")
        page.keyboard.press("Enter")
        expect(rows).to_have_count(0)

        edit()
        caret("ul[data-checklist] > li:last-child",True)
        # Exercise the rollback path for noncancelable native editing notifications.
        caret("ul[data-checklist] > li:last-child",True)
        page.keyboard.press("Enter")
        editor.evaluate("""el=>{
          el.dispatchEvent(new InputEvent('beforeinput',{inputType:'deleteContentBackward',bubbles:true,cancelable:false}));
          el.replaceChildren();
          el.dispatchEvent(new InputEvent('input',{inputType:'deleteContentBackward',bubbles:true}));
        }""")
        expect(rows).to_have_count(2)
        expect(editor).to_contain_text("Before")
        expect(editor).to_contain_text("After")

        edit()
        select_editor_text(page,"Keep this")
        toolbar("checklist")
        expect(editor.locator("p b")).to_have_text("Keep this")
        assert page.evaluate("getSelection().toString()")=="Keep this"
        expect(rows).to_have_count(1)
        toolbar("undo")
        expect(rows.nth(0).get_by_role("checkbox")).to_have_attribute("aria-checked","true")
        assert page.evaluate("getSelection().toString()")=="Keep this"
        toolbar("redo")
        assert page.evaluate("getSelection().toString()")=="Keep this"
        toolbar("checklist")
        expect(rows).to_have_count(2)
        assert page.evaluate("getSelection().toString()")=="Keep this"
        toolbar("numbers")
        expect(editor.locator("ol li")).to_have_text("Keep this")
        expect(rows).to_have_count(1)
        toolbar("bullets")
        expect(editor.locator("ul:not([data-checklist]) li")).to_have_text("Keep this")

        for kind,element in (("bullets","ul"),("numbers","ol")):
            editor.fill("Native list")
            select_editor_text(page,"Native list")
            toolbar(kind)
            page.evaluate("getSelection().collapseToEnd()")
            page.keyboard.press("Enter")
            page.keyboard.press("Enter")
            expect(editor.locator(f"{element} > li")).to_have_count(1)
            page.keyboard.insert_text("Normal paragraph")
            expect(editor.locator(f"{element} > li")).to_have_text("Native list")
            expect(editor).to_contain_text("Normal paragraph")
            editor.fill("Keep the native list")
            select_editor_text(page,"Keep the native list")
            toolbar(kind)
            page.evaluate("getSelection().collapseToEnd()")
            page.keyboard.press("Enter")
            page.keyboard.press("Backspace")
            expect(editor).to_contain_text("Keep the native list")

        edit()
        caret("ul[data-checklist] > li:last-child",True)
        page.keyboard.press("Enter")
        expect(rows).to_have_count(3)
        notes.locator('button[type="submit"]').click()
        expect(fixture.get_by_role("checkbox")).to_have_count(2)
        expect(fixture.get_by_role("checkbox").first).to_have_attribute("aria-checked","true")
        expect(notes.locator('article[data-id="plain"]')).to_contain_text("Older plain note")
        assert page.evaluate("""key=>{
          const n=JSON.parse(localStorage.getItem(key))[0];
          return n.context.operation==='treat' && n.html.match(/<li(?:>| )/g).length===2 &&
            n.html.includes('data-done="true"') && n.html.includes('<b>Keep this</b>');
        }""",key)
        print(f"PASS {browser.browser_type.name} checklist Enter, Backspace, rollback, formats, history and save",flush=True)


def verify_note_formatting(browser,url):
    with browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,
                             ignore_https_errors=True) as context:
        seed_preferences(context,"en","dark","yellow")
        page=context.new_page()
        start(page,url)
        editor=select(page,"quickNoteEditor")
        notes=select(page,"quickNotes")
        key="production-calculator-quick-notes-v1"
        markup='<p>Plain <em>Italic</em></p><p><strong>Bold</strong> <u>Under</u> <mark>Golden</mark></p><h3>Heading</h3><ul data-checklist><li data-done="true"><i>Checked item</i></li><li>Next item</li></ul><p><br></p>'
        page.evaluate("""([key,html])=>localStorage.setItem(key,JSON.stringify([{
          id:'note59',timestamp:Date.now(),timeZone:'UTC',text:'Fixture',html
        }]))""",[key,markup])
        select(page,"quickNotesLaunch").click()
        note=notes.locator('article[data-id="note59"]')
        edit=note.locator('[data-action="edit"]')
        edit.click()
        def tool(name):
            return notes.locator(f'[data-format="{name}"]')
        def pressed(name,state=True):
            expect(tool(name)).to_have_attribute("aria-pressed",str(state).lower())
        def select_all():
            editor.evaluate("""el=>{
                const range=document.createRange();
                range.selectNodeContents(el);
                getSelection().removeAllRanges();
                getSelection().addRange(range);
                document.dispatchEvent(new Event('selectionchange'));
            }""")
        def collapse(text):
            select_editor_text(page,text)
            page.evaluate("getSelection().collapseToStart()")
        def color_pair(locator):
            return locator.evaluate("el=>[getComputedStyle(el).backgroundColor,getComputedStyle(el).color]")

        for label,kind in (("Italic","italic"),("Bold","bold"),("Under","underline"),("Golden","highlight"),
                           ("Heading","heading"),("Next item","checklist")):
            collapse(label)
            pressed(kind)
        collapse("Plain")
        for kind in ("italic","bold","underline","highlight","heading","checklist","bullets","numbers"):
            pressed(kind,False)
        for word,kind,selector in (("Bold","bold","strong"),("Under","underline","u")):
            select_editor_text(page,word)
            tool(kind).click()
            expect(editor.locator(selector)).to_have_count(0)
            pressed(kind,False)
            tool(kind).click()
            expect(editor.locator(selector)).to_have_text(word)
            pressed(kind)

        select_editor_text(page,"Italic")
        tool("italic").click()
        assert page.evaluate("getSelection().toString()")=="Italic"
        expect(editor.locator("em")).to_have_count(0)
        pressed("italic",False)
        tool("undo").click()
        expect(editor.locator("em")).to_have_text("Italic")
        pressed("italic")
        tool("redo").click()
        pressed("italic",False)

        select_editor_text(page,"Golden")
        assert color_pair(editor.locator("mark"))==["rgb(250, 204, 21)","rgb(21, 21, 21)"]
        tool("highlight").click()
        expect(editor.locator("mark")).to_have_count(0)
        pressed("highlight",False)
        tool("highlight").click()
        expect(editor.locator("mark")).to_have_text("Golden")
        select_editor_text(page,"Heading")
        tool("heading").click()
        expect(editor.locator("h3")).to_have_count(0)
        pressed("heading",False)
        tool("undo").click()

        # A whole-note selection may start and finish on the editor itself.
        select_all()
        tool("checklist").click()
        items=editor.locator("ul[data-checklist] > li")
        expect(items.filter(has_text="Plain")).to_have_count(1)
        expect(items.filter(has_text="Bold")).to_have_count(1)
        expect(items.filter(has_text="Checked item").get_by_role("checkbox")).to_have_attribute("aria-checked","true")
        assert "Checked item" in page.evaluate("getSelection().toString()")
        tool("numbers").click()
        expect(editor.locator("ol > li").filter(has_text="Next item")).to_have_count(1)
        expect(items).to_have_count(0)
        pressed("numbers")
        tool("bullets").click()
        expect(editor.locator("ul:not([data-checklist]) > li").filter(has_text="Plain")).to_have_count(1)
        pressed("bullets")
        tool("bullets").click()
        expect(editor.locator("ul > li,ol > li")).to_have_count(0)
        expect(editor.locator("i")).to_have_text("Checked item")
        pressed("bullets",False)
        tool("undo").click()
        pressed("bullets")

        edit.click()
        editor.locator("p").last.evaluate("""p=>{
            p.closest('[contenteditable]').focus();
            getSelection().setBaseAndExtent(p,0,p,0);
        }""")
        page.keyboard.press("Backspace")
        expect(editor.locator("p")).to_have_count(2)
        assert page.evaluate("getSelection().anchorNode.closest?.('li')?.textContent")=="Next item"
        expect(editor.get_by_role("checkbox").first).to_have_attribute("aria-checked","true")
        tool("undo").click()
        expect(editor.locator("p")).to_have_count(3)
        tool("redo").click()
        expect(editor.locator("p")).to_have_count(2)

        for kind,tag in (("bullets","ul"),("numbers","ol")):
            editor.fill("Keep this list item")
            select_editor_text(page,"Keep this list item")
            tool(kind).click()
            page.evaluate("getSelection().collapseToEnd()")
            page.keyboard.press("Enter")
            page.keyboard.press("Enter")
            page.keyboard.press("Backspace")
            expect(editor.locator(f"{tag} > li")).to_have_text("Keep this list item")
            assert page.evaluate("""()=>{
                const node=getSelection().anchorNode;
                return (node.nodeType===1 ? node : node.parentElement).closest('li')?.textContent;
            }""")=="Keep this list item"
            pressed(kind)

        editor.fill("Untouched")
        collapse("Untouched")
        tool("italic").click()
        pressed("italic")
        page.keyboard.insert_text("Typed ")
        expect(editor.locator("i,em")).to_have_text("Typed ")
        collapse("ntouched")
        pressed("italic",False)
        page.keyboard.insert_text("Normal ")
        expect(editor.locator("i,em")).to_have_text("Typed ")

        original = color_pair(notes)
        select(page,"quickNotesAppearance").click()
        assert color_pair(notes)==original
        assert color_pair(editor)==["rgb(255, 255, 255)","rgb(21, 21, 21)"]
        assert color_pair(note.locator("mark"))==["rgb(250, 204, 21)","rgb(21, 21, 21)"]
        select(page,"quickNotesClose").click()
        page.reload()
        select(page,"quickNotesLaunch").click()
        expect(notes).to_have_attribute("data-appearance","light")
        assert page.evaluate("document.documentElement.dataset.theme==='dark' && document.documentElement.dataset.quickAccent==='yellow'")
        print(f"PASS {browser.browser_type.name} toolbar states, selections, list conversion, boundary history, highlight and note appearance",flush=True)


def verify_upgrade(browser,url,state,temp):
    baseline = Path(temp) / "build58"
    payload = run(["git","archive",BUILD58],cwd=ROOT,check=True,capture_output=True).stdout
    with tarfile.open(fileobj=io.BytesIO(payload)) as artifact:
        artifact.extractall(baseline,filter="data")
    for lang,width in (("en",390),("es",440)):
        state["root"] = baseline
        try:
            with browser.new_context(viewport={"width":width,"height":844},
                                     is_mobile=True,has_touch=True,ignore_https_errors=True) as context:
                seed_preferences(context,lang,"dark" if lang=="en" else "light","blue")
                page = context.new_page()
                page.set_default_timeout(8000)
                page.goto(url)
                expect(select(page,"whatsNewTitle")).to_contain_text("Build 58")
                select(page,"whatsNewClose").click()
                page.wait_for_function("key=>navigator.serviceWorker.controller && caches.has(key)",arg=CACHE58)
                open_line(page)
                time_row(page,"run",0,"6:30 AM","9:00 AM","Build 58 time")
                page.locator('[data-l1-unit="KG"]').click()
                for ident,value in {"packSize":"1","ea":"2","availableKg":"8.5","calcId":"Build 58 order"}.items():
                    select(page,ident).fill(value)
                select(page,"save").click()
                expect(page.locator("#savedList strong")).to_have_text("Build 58 order")
                select(page,"quickNotesLaunch").click()
                select(page,"quickNoteEditor").fill("Build 58 checklist")
                select_editor_text(page,"Build 58 checklist")
                page.locator('[data-format="checklist"]').click()
                select(page,"quickNoteEditor").get_by_role("checkbox").click()
                select(page,"quickNotes").locator('button[type="submit"]').click()
                select(page,"quickNotesClose").click()
                select(page,"homeShortcut").click()
                appearance_key = "production-calculator-quick-notes-appearance-v1"
                appearance = "light" if lang=="en" else "dark"
                page.evaluate("([key,value])=>localStorage.setItem(key,value)",[appearance_key,appearance])
                keys = [SAVED,PREF,"production-calculator-line1-draft","production-calculator-quick-notes-v1",appearance_key]
                storage = lambda: page.evaluate("keys=>keys.map(key=>localStorage.getItem(key))",keys)
                previous = storage()
                assert all(previous)
                state["root"] = ROOT
                page.evaluate("window.dispatchEvent(new Event('online'))")
                select(page,"updateNowBtn").click()
                expect(select(page,"whatsNewTitle")).to_have_text(
                    "Novedades · TEST Build 59" if lang=="es" else "What's New · TEST Build 59"
                )
                select(page,"whatsNewClose").click()
                page.wait_for_function("async ([old,key])=>navigator.serviceWorker.controller && (await caches.has(key)) && !(await caches.has(old))",
                                       arg=[CACHE58,BASE])
                assert storage()==previous
                context.set_offline(True)
                page.reload(wait_until="domcontentloaded",timeout=20000)
                open_line(page)
                expect(select(page,"prod-run-0-start")).to_have_value("6:30 AM")
                expect(select(page,"productionNet")).to_have_text("2.25 HR")
                page.locator("#savedList .load").click()
                expect(select(page,"availableKg")).to_have_value("8.5")
                expect(select(page,"totalKg")).to_have_text("8 KG")
                select(page,"productionDetails").locator("summary").click()
                expect(select(page,"productionNet")).to_have_text("2.25 HR")
                select(page,"quickNotesLaunch").click()
                note = select(page,"quickNotes").locator("article")
                expect(note).to_contain_text("Build 58 checklist")
                expect(note.get_by_role("checkbox")).to_have_attribute("aria-checked","true")
                expect(select(page,"quickNotes")).to_have_attribute("data-appearance",appearance)
                assert storage()==previous
                print(f"PASS Build 58 to 59 upgrade, storage and offline reopen ({lang})",flush=True)
        finally:
            state["root"] = ROOT


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium", default="/usr/bin/chromium")
    parser.add_argument("--screenshots", type=Path)
    parser.add_argument("--only", choices=("layout","persistence","smart","upgrade","checklist","formatting"))
    parser.add_argument("--webkit",action="store_true",help="Run the checklist regression on Playwright WebKit")
    args = parser.parse_args()
    if args.webkit and args.only not in (None,"checklist","formatting"):
        parser.error("--webkit supports --only checklist or formatting")
    if args.webkit and args.only is None:
        args.only = "checklist"
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as temp:
        cert, key = Path(temp) / 'cert.pem', Path(temp) / 'key.pem'
        run(['openssl','req','-x509','-nodes','-newkey','rsa:2048','-days','1',
             '-subj','/CN=localhost','-keyout',str(key),'-out',str(cert)],
            check=True, capture_output=True)
        tls = SSLContext(PROTOCOL_TLS_SERVER)
        tls.load_cert_chain(cert,key)
        state = {"root":ROOT}
        Quiet.state = state
        with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as server:
            server.socket = tls.wrap_socket(server.socket, server_side=True)
            Thread(target=server.serve_forever, daemon=True).start()
            url = f"https://127.0.0.1:{server.server_port}/"
            with sync_playwright() as pw:
                if args.only != "persistence":
                    launch = pw.webkit.launch if args.webkit else lambda: pw.chromium.launch(
                        executable_path=args.chromium,args=["--ignore-certificate-errors"])
                    with launch() as browser:
                        if args.only in (None,"layout"):
                            matrix(browser, url, args.screenshots)
                        if args.only in (None,"smart"):
                            smart_and_rich(browser,url,args.screenshots)
                        if args.only in (None,"upgrade"):
                            verify_upgrade(browser,url,state,temp)
                        if args.only in (None,"checklist"):
                            verify_checklist(browser,url)
                        if args.only in (None,"formatting"):
                            verify_note_formatting(browser,url)
                if args.only in (None,"persistence"):
                    lifecycle(pw, args.chromium, url, args.screenshots)
            server.shutdown()
