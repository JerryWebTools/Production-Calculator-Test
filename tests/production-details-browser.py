"""Exercise Build 57 on loopback with Playwright and Chromium."""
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
BASE = "production-calculator-v25-test-build-57-line1-v1"
BUILD56 = "45d57e81ab73fc56bfdeebecbbee94cbe3b6b129"
CACHE56 = "production-calculator-v25-test-build-56-line1-v1"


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
        expect(select(page, "whatsNewTitle")).to_contain_text("Build 57")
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
    widths = [320, 390, 440, 1280]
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
                    return a.left>=bounds.left && a.right<=b.left && b.right<=bounds.right;
                }""")
                date_toggle.click()
                select(page,"quickNotesLaunch").click()
                notes=select(page,"quickNotes")
                expect(notes.locator("#quickNotesSavedTitle")).to_have_text("Notas guardadas" if lang=="es" else "Saved Notes")
                assert notes.evaluate("el=>el.scrollWidth===el.clientWidth")
                expect(select(page,"quickNotesClose")).to_be_focused()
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


def verify_upgrade(browser,url,state,temp):
    baseline = Path(temp) / "build56"
    payload = run(["git","archive",BUILD56],cwd=ROOT,check=True,capture_output=True).stdout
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
                expect(select(page,"whatsNewTitle")).to_contain_text("Build 56")
                select(page,"whatsNewClose").click()
                page.wait_for_function("key=>navigator.serviceWorker.controller && caches.has(key)",arg=CACHE56)
                open_line(page)
                time_row(page,"run",0,"6:30 AM","9:00 AM","Build 56 time")
                page.locator('[data-l1-unit="KG"]').click()
                for ident,value in {"packSize":"1","ea":"2","availableKg":"8.5","calcId":"Build 56 order"}.items():
                    select(page,ident).fill(value)
                select(page,"save").click()
                expect(page.locator("#savedList strong")).to_have_text("Build 56 order")
                select(page,"quickNotesLaunch").click()
                select(page,"quickNotes").locator("textarea").fill("Build 56 plain note")
                select(page,"quickNotes").locator('button[type="submit"]').click()
                select(page,"quickNotesClose").click()
                select(page,"homeShortcut").click()
                keys = [SAVED,PREF,"production-calculator-line1-draft","production-calculator-quick-notes-v1"]
                storage = lambda: page.evaluate("keys=>keys.map(key=>localStorage.getItem(key))",keys)
                previous = storage()
                assert all(previous)
                state["root"] = ROOT
                page.evaluate("window.dispatchEvent(new Event('online'))")
                select(page,"updateNowBtn").click()
                expect(select(page,"whatsNewTitle")).to_have_text(
                    "Novedades · TEST Build 57" if lang=="es" else "What's New · TEST Build 57"
                )
                select(page,"whatsNewClose").click()
                page.wait_for_function("async ([old,key])=>navigator.serviceWorker.controller && (await caches.has(key)) && !(await caches.has(old))",
                                       arg=[CACHE56,BASE])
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
                expect(select(page,"quickNotes").locator("article")).to_contain_text("Build 56 plain note")
                assert storage()==previous
                print(f"PASS Build 56 to 57 upgrade, storage and offline reopen ({lang})",flush=True)
        finally:
            state["root"] = ROOT


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium", default="/usr/bin/chromium")
    parser.add_argument("--screenshots", type=Path)
    parser.add_argument("--only", choices=("layout","persistence","smart","upgrade"))
    args = parser.parse_args()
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
                    with pw.chromium.launch(executable_path=args.chromium,args=["--ignore-certificate-errors"]) as browser:
                        if args.only in (None,"layout"):
                            matrix(browser, url, args.screenshots)
                        if args.only in (None,"smart"):
                            smart_and_rich(browser,url,args.screenshots)
                        if args.only in (None,"upgrade"):
                            verify_upgrade(browser,url,state,temp)
                if args.only in (None,"persistence"):
                    lifecycle(pw, args.chromium, url, args.screenshots)
            server.shutdown()
