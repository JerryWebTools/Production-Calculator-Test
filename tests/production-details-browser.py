"""Exercise Build 70 on loopback with Playwright and Chromium."""
import argparse
import json
import io
import tarfile
from datetime import datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from socket import SHUT_RDWR
from ssl import PROTOCOL_TLS_SERVER, SSLContext
from subprocess import run
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PREF = "production-calculator-v23-preferences"
SAVED = "production-calculator-v22-saved"
BASE = "production-calculator-v26-test-build-73-phase1-2-v1"
UPGRADE_BASELINES = (
    (72, "4da093bab409dbce5e36469b93d5c30629ab9e3f", "production-calculator-v25-test-build-72-bulk-v1"),
    (71, "77af9912cd558477b0e692a3705bc6a6e4086e86", "production-calculator-v25-test-build-71-bulk-v1"),
    (70, "f4e5ace38d333d85129e2e2b2916d415de259330", "production-calculator-v25-test-build-70-bulk-v1"),
    (69, "a88fbdf026062b43d6926d1c594cccab524abdee", "production-calculator-v25-test-build-69-bulk-v1"),
    (68, "470a487208d4e0b6111915fa3ffa9d9164869257", "production-calculator-v25-test-build-68-standalone-v1"),
    (67, "9ad4b2f03ec8c7afdb7a4b88abf26feaeecdcf38", "production-calculator-v25-test-build-67-samples-v1"),
    (66, "d4536af5a5e72094be9b37305619fb1567fa087a", "production-calculator-v25-test-build-66-operator-review-v2"),
    (65, "67716f36ac932d87485bf6c36c17eeb72c2618ee", "production-calculator-v25-test-build-65-corrections-v1"),
    (64, "01f8ae96a3af00ed10b5d5e1b642ace669b9d7db", "production-calculator-v25-test-build-64-standardization-v1"),
    (63, "7f40c99261dfb97ded8fbb0a5ce47f57f73d8381", "production-calculator-v25-test-build-63-disclosures-v1"),
    (61, "307d95110c22c7662b1cf203cf2623313cbb0bd8", "production-calculator-v25-test-build-61-line4-v1"),
    (62, "d98520653b72b52ad8f2f9f57cc2ca5091956dbc", "production-calculator-v25-test-build-62-leg-v1"),
)


class Quiet(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):
        super().__init__(*args,directory=self.state["root"],**kwargs)

    def do_GET(self):
        if self.state.get("offline"):
            self.connection.shutdown(SHUT_RDWR)
            self.close_connection = True
            return
        super().do_GET()

    def copyfile(self, source, output):
        try:
            super().copyfile(source, output)
        except (BrokenPipeError, ConnectionResetError):
            # Update discovery and navigation may cancel an in-flight response.
            pass

    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header("Cache-Control","no-store")
        super().end_headers()


def select(page, ident):
    return page.locator("#" + ident)


def start(page, url, expected_build=73):
    page.goto(url)
    release = select(page, "whatsNewClose")
    if release.is_visible():
        expect(select(page, "whatsNewTitle")).to_contain_text(f"Build {expected_build}")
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


def open_production_operation(page, operation, line="3"):
    page.locator(f'[data-line="{line}"]').click()
    page.locator(f'[data-mode="{operation}"]').click()


def enter_production_order(page, operation, line="3", expected_total=None):
    unit=page.locator('#productionPackUnits [data-unit="KG"]')
    if unit.is_visible():
        unit.click()
    else:
        select(page, "packUnit").select_option("KG")
    select(page, "packSize").fill("10")
    select(page, "ea").fill("2")
    if operation == "pack":
        select(page, "extra").fill("1")
        choose_tare_unit(page, "KG")
        select(page, "tare").fill("0.250")
        select(page, "availableKg").fill("36")
    expect(select(page, "totalKg")).to_have_text(expected_total or ("36 KG" if operation == "pack" else "26 KG"))


def assert_production_dates(page):
    for period in page.locator(".productionPeriod").all():
        toggle = period.locator(".productionPeriodHead .prodDatesToggle")
        if toggle.get_attribute("aria-expanded") == "false":
            toggle.click()
        assert period.evaluate("""period=>{
          const box = selector => period.querySelector(selector).getBoundingClientRect();
          const [a, b] = ['start','finish'].map(side => {
            const time = box('[data-time="'+side+'"]');
            const date = box('[data-day="'+side+'"]');
            return Math.abs(time.left-date.left)<1 && time.bottom<date.top &&
              date.bottom<box('.prodComment').top;
          });
          return a && b;
        }""")
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth")


def verify_production_layout(browser, url, out, line):
    for theme in ("light", "dark"):
        for accent in ("blue", "red", "green", "yellow", "pink", "gray", "black"):
            for language in ("en", "es"):
                widths = (320, 375, 390, 414, 440, 844, 1280)
                width = widths[("blue", "red", "green", "yellow", "pink", "gray", "black").index(accent)]
                if accent=="blue" and language=="es":
                    width=390
                with browser.new_context(viewport={"width":width,"height":390 if width==844 else 844},
                                         is_mobile=width<=844,has_touch=width<=844,ignore_https_errors=True) as context:
                    seed_preferences(context,language,theme,accent)
                    page=context.new_page()
                    start(page,url)
                    es=language=="es"
                    assert page.evaluate("document.documentElement.dataset.quickAccent") == accent
                    assert page.evaluate("document.documentElement.dataset.theme") == theme
                    for operation in ("treat","pack"):
                        open_production_operation(page,operation,line)
                        enter_production_order(page,operation)
                        expect(select(page,"title")).to_have_text(
                            (f"Línea {line}" if es else f"Line {line}") + " · " +
                            (("Solo tratamiento" if es else "Treat Only") if operation=="treat" else
                             ("Tratar y empacar" if es else "Treat & Pack")))
                        panel=select(page,"productionDetails")
                        expect(panel).to_be_visible()
                        assert not panel.evaluate("el=>el.open")
                        assert panel.evaluate("el=>el.nextElementSibling.id==='packAll'")
                        select(page,"samplesToggle").click()
                        row=page.locator("#sampleRows .sample-row")
                        expect(row).to_have_count(1)
                        row.locator(".sampleUnit").select_option("G")
                        row.locator(".sampleWeight").fill("100")
                        expect(row.locator(".l1RowTotal strong")).to_have_text("0.100 KG")
                        assert row.locator(".l1RowTotal strong").evaluate("el=>getComputedStyle(el).whiteSpace==='nowrap' && el.scrollWidth<=el.clientWidth")
                        expect(select(page,"addSample")).to_contain_text("Agregar muestra" if es else "Add Sample")
                        row.locator(".removeSample").click()
                        if operation=="pack":
                            expect(select(page,"bagHeading")).to_have_text("Semilla neta / EA" if es else "Net Seed / EA")
                            expect(select(page,"fillKg")).to_have_text("10.201 KG" if line=="3" else "10.100 KG")
                            expect(select(page,"secondKg")).to_have_text("10.451 KG" if line=="3" else "10.350 KG")
                            expect(select(page,"packAllOutput")).to_contain_text("0.700 KG")
                            expect(select(page,"packAllOutput").locator(".packFormula")).to_be_visible()
                            select(page,"tare").fill("")
                            expect(select(page,"error")).to_contain_text("tara" if es else "bag tare")
                            expect(select(page,"totalKg")).to_have_text("—")
                            expect(select(page,"fillKg")).to_have_text("—")
                            select(page,"tare").fill("0.250")
                            expect(select(page,"totalKg")).to_have_text("36 KG")
                        else:
                            expect(select(page,"packAll")).to_be_visible()
                            expect(select(page,"tare")).to_be_hidden()
                        assert select(page,"guideSummary").evaluate("""el=>{
                          const card = el.closest('details');
                          const surface = getComputedStyle(el).backgroundColor;
                          return surface === 'rgba(0, 0, 0, 0)' &&
                            getComputedStyle(el.querySelector('strong')).color === getComputedStyle(card).color;
                        }""")
                        select(page,"guideSummary").click()
                        expect(select(page,"guideContent")).to_contain_text(f"Línea {line}" if es else f"Line {line}")
                        select(page,"guideSummary").click()
                        panel.locator("summary").click()
                        expect(panel.locator('[data-stage="run"] .productionStageHelp').first).to_contain_text(
                            ("última bolsa" if es else "final bag") if operation=="pack" else
                            ("toda la semilla" if es else "all seed"))
                        time_row(page,"run",0,"0600","0800","Build 61")
                        assert_production_dates(page)
                        expect(select(page,"productionNet")).to_have_text("2.00 HR")
                        assert panel.locator(".productionResults .qsSmallCards").evaluate("""el=>{
                          const [a,b,c,d]=[...el.children].map(node=>node.getBoundingClientRect());
                          return a.top===b.top && c.top===d.top && a.top<c.top && a.left===c.left && b.left===d.left;
                        }""")
                        expect(select(page,"metricPounds")).to_have_text("LIBRAS" if es else "POUNDS")
                        expect(select(page,"metricKilograms")).to_have_text("KILOGRAMOS" if es else "KILOGRAMS")
                        if operation=="pack":
                            assert select(page,"availableKg").get_attribute("placeholder")==("Ej. 2850" if es else "e.g. 2850")
                            assert page.locator("#extraPanel").evaluate("""el=>{
                              const rect=id=>el.querySelector('#'+id).getBoundingClientRect();
                              return rect('extra').height===44 &&
                                ['extraMinus','extraPlus'].every(id=>rect(id).height===44 && rect(id).width===44);
                            }""")
                        if line=="4":
                            expect(select(page,"productionOverpackStatus")).to_contain_text("1%")
                            select(page,"productionOverpack").fill("2")
                            expect(select(page,"productionOverpackStatus")).to_contain_text("Sobreempaque personalizado" if es else "Custom Overpack")
                            select(page,"productionOverpack").fill("")
                        if width<1000:
                            select(page,"samplesToggle").evaluate("""el=>scrollBy(0,el.getBoundingClientRect().top-innerHeight+54)""")
                            page.wait_for_function("""()=>{
                              const f=document.querySelector('#quickNotesLaunch');
                              if(getComputedStyle(f).visibility==='hidden')return !document.querySelector('#quickNotesShortcut').hidden;
                              const a=f.getBoundingClientRect(),b=document.querySelector('#samplesToggle').getBoundingClientRect();
                              return a.right<=b.left||a.left>=b.right||a.bottom<=b.top||a.top>=b.bottom;
                            }""")
                        if out and accent=="blue" and ((language,theme)==("en","light") or (language,theme)==("es","dark")):
                            if language=="en":
                                page.set_viewport_size({"width":390,"height":844})
                            page.screenshot(path=out/f"line{line}-{operation}-{language}-{theme}.png",full_page=True)
                            if language=="en":
                                page.set_viewport_size({"width":width,"height":844})
                        select(page,"homeShortcut").click()
                    print(f"PASS Line {line} both modes · {width}px {language} {theme} {accent}",flush=True)


def verify_line3_lifecycle(browser,url):
    with browser.new_context(viewport={"width":320,"height":844},is_mobile=True,has_touch=True,ignore_https_errors=True) as context:
        seed_preferences(context,"en","dark","yellow")
        page=context.new_page()
        start(page,url)
        page.wait_for_function("navigator.serviceWorker.controller")
        label="Ab23456789"*5
        open_production_operation(page,"treat")
        expect(select(page,"modeScreen")).to_be_hidden()
        expect(select(page,"quickSeed")).to_be_hidden()
        expect(page.locator("#calc .qsSavedPanel")).to_contain_text("0 orders")
        expect(select(page,"savedList")).to_have_text("No saved orders yet.")
        expect(select(page,"productionRegular")).to_be_visible()
        expect(select(page,"sampleRows")).to_be_hidden()
        page.locator('#productionPackUnits [data-unit="KG"]').click()
        expect(select(page,"pcField")).to_be_hidden()
        page.locator('#productionPackUnits [data-unit="KS"]').click()
        expect(select(page,"pcField")).to_be_visible()
        assert select(page,"pcField").evaluate("el=>Boolean(el.compareDocumentPosition(document.querySelector('#ea')) & 4)")
        page.locator('#productionPackUnits [data-unit="MS"]').click()
        expect(select(page,"pcField")).to_be_visible()
        enter_production_order(page,"treat")
        select(page,"productionDetails").locator("summary").click()
        time_row(page,"run",0,"0600","0800","Treat draft")
        select(page,"calcId").fill(label)
        select(page,"save").click()
        expect(page.locator("#calc .qsSavedPanel")).to_be_visible()

        page.locator('[data-mode="pack"]').click()
        expect(select(page,"prod-run-0-start")).to_have_value("")
        enter_production_order(page,"pack")
        select(page,"tare").fill("-1")
        select(page,"extra").fill("1.5")
        expect(select(page,"totalKg")).to_have_text("—")
        page.locator('[data-mode="treat"]').click()
        expect(select(page,"totalKg")).to_have_text("26 KG")
        expect(select(page,"rates")).not_to_contain_text("Chemical")
        expect(select(page,"error")).to_be_hidden()
        expect(select(page,"bagResults")).to_be_visible()
        expect(select(page,"extraPanel")).to_be_hidden()
        page.locator('[data-mode="pack"]').click()
        expect(select(page,"tare")).to_have_value("-1")
        expect(select(page,"extra")).to_have_value("1.5")
        select(page,"tare").fill("0.250")
        expect(select(page,"error")).to_contain_text("whole number")
        select(page,"extra").fill("1")
        expect(select(page,"totalKg")).to_have_text("36 KG")
        assert select(page,"totalKg").evaluate("el=>Boolean(el.compareDocumentPosition(document.querySelector('#bagResults')) & 4)")
        select(page,"productionDetails").locator("summary").click()
        time_row(page,"run",0,"0900","1200","Pack saved timing")
        page.locator('[data-add="run"]').click()
        time_row(page,"run",1,"1300","1400","Second period")
        page.locator('[data-add="down"]').click()
        assert_production_dates(page)
        select(page,"calcId").fill(label)
        select(page,"save").click()
        expect(page.locator("#savedList article")).to_have_count(2)
        assert page.evaluate("document.documentElement.scrollWidth===innerWidth")
        actions=page.locator("#savedList article").first.locator(".qsSavedActions")
        assert actions.evaluate("el=>[...el.children].every(b=>b.getBoundingClientRect().right<=innerWidth)")
        page.locator("#savedList article").first.locator("summary").click()
        expect(page.locator("#savedList article").first.locator("details")).to_contain_text("Fill Target Weight / EA")

        select(page,"calcId").fill(label.lower())
        select(page,"save").click()
        expect(select(page,"qsSavedConfirm")).to_be_visible()
        select(page,"qsSavedConfirmCancel").click()
        expect(page.locator("#savedList article")).to_have_count(2)
        select(page,"save").click()
        select(page,"qsSavedConfirmAccept").click()
        expect(page.locator("#savedList article")).to_have_count(2)

        select(page,"settingsBtn").click()
        select(page,"formulaSettings").click()
        select(page,"settingOver").fill("10")
        select(page,"settingChem").fill("2")
        select(page,"applySettings").click()
        select(page,"formulaSettingsConfirmAccept").click()
        expect(page.locator("#calc .qsSavedPanel")).to_be_visible()
        expect(select(page,"totalKg")).to_have_text("38 KG")
        expect(select(page,"fillKg")).to_have_text("11.220 KG")
        page.locator('[data-mode="treat"]').click()
        page.locator("#savedList article").filter(has_text="Treat & Pack").locator(".load").click()
        expect(page.locator('[data-mode="pack"]')).to_have_attribute("aria-pressed","true")
        expect(select(page,"rates")).to_contain_text("Saved rates")
        expect(select(page,"totalKg")).to_have_text("36 KG")
        expect(select(page,"fillKg")).to_have_text("10.201 KG")
        expect(select(page,"prod-run-0-start")).to_have_value("9:00 AM")
        expect(select(page,"prod-run-1-finish")).to_have_value("2:00 PM")
        expect(select(page,"prod-down-1-start")).to_have_value("")

        page.locator('[data-mode="treat"]').click()
        expect(select(page,"productionOverpack")).to_have_value("1")
        expect(select(page,"prod-run-0-start")).to_have_value("")
        expect(select(page,"totalKg")).to_have_text("26 KG")
        select(page,"productionReset").click()
        select(page,"qsCancelReset").click()
        expect(select(page,"packSize")).to_have_value("10")
        select(page,"productionReset").click()
        select(page,"qsConfirmReset").click()
        expect(select(page,"packSize")).to_have_value("")
        expect(select(page,"prod-run-0-start")).to_have_value("")
        expect(page.locator("#savedList article")).to_have_count(2)

        context.set_offline(True)
        page.reload(wait_until="domcontentloaded")
        open_production_operation(page,"pack")
        expect(select(page,"packSize")).to_have_value("")
        page.locator("#savedList article").filter(has_text="Treat & Pack").locator(".load").click()
        expect(select(page,"rates")).to_contain_text("Saved rates")
        expect(select(page,"availableKg")).to_have_value("36")
        expect(select(page,"totalKg")).to_have_text("36 KG")
        pack=page.locator("#savedList article").filter(has_text="Treat & Pack")
        pack.locator(".delete").click()
        select(page,"qsSavedConfirmCancel").click()
        expect(pack).to_have_count(1)
        pack.locator(".delete").click()
        select(page,"qsSavedConfirmAccept").click()
        expect(pack).to_have_count(0)
        expect(page.locator("#savedList article")).to_have_count(1)

        select(page,"settingsBtn").click()
        select(page,"prefLanguage").select_option("es",force=True)
        select(page,"back").click()
        expect(select(page,"title")).to_have_text("Línea 3 · Tratar y empacar")
        expect(page.locator('#calc [data-mode="pack"]')).to_have_text("Tratar y empacar")
        expect(select(page,"packSize")).to_have_value("10")
        expect(select(page,"rates")).to_contain_text("Tasas guardadas")
        select(page,"quickNotesLaunch").click()
        notes=select(page,"quickNotes")
        if notes.get_attribute("data-appearance")!="light":
            select(page,"quickNotesAppearance").click()
        editor=select(page,"quickNoteEditor")
        editor.fill("Build 60 unchecked")
        select_editor_text(page,"Build 60 unchecked")
        page.locator('[data-format="checklist"]').click()
        unchecked=editor.get_by_role("checkbox")
        expect(unchecked).to_have_css("background-color","rgb(255, 255, 255)")
        select(page,"quickNotes").locator('button[type="submit"]').click()
        saved_check=notes.locator("article").get_by_role("checkbox")
        expect(saved_check).to_have_css("background-color","rgb(255, 255, 255)")
        select(page,"quickNotesAppearance").click()
        expect(saved_check).to_have_css("background-color","rgb(11, 22, 39)")
        select(page,"quickNotesClose").click()
        page.evaluate("""key=>{
          const records=JSON.parse(localStorage.getItem(key));
          const legacy={...records[0],id:'line3-legacy',label:'Legacy Line 3',mode:'pack'};
          for(const field of ['inputs','over','chem','production'])delete legacy[field];
          localStorage.setItem(key,JSON.stringify([...records,legacy]));
        }""",SAVED)
        page.reload(wait_until="domcontentloaded")
        open_production_operation(page,"pack")
        page.locator("#savedList article").filter(has_text="Legacy Line 3").locator(".load").click()
        expect(select(page,"rates")).to_contain_text("tasas guardadas faltantes")
        expect(select(page,"totalKg")).to_have_text("27 KG")
        expect(select(page,"prod-run-0-start")).to_have_value("")
        select(page,"homeShortcut").click()
        page.locator('[data-line="4"]').click()
        expect(page.locator('#calc [data-mode="pack"]')).to_be_visible()
        select(page,"homeShortcut").click()
        open_line(page)
        expect(select(page,"l1Reset")).to_be_visible()
        expect(select(page,"productionOrderHeading")).to_be_hidden()
        assert page.locator("#calc").evaluate("el=>!el.classList.contains('productionLayout')")
        assert_production_dates(page)
        select(page,"homeShortcut").click()
        page.locator('[data-line="4"]').click()
        page.locator('[data-mode="pack"]').click()
        expect(select(page,"bagResults")).to_be_hidden()
        expect(select(page,"productionDetails")).to_be_visible()
        expect(select(page,"productionReset")).to_be_visible()
        enter_production_order(page,"pack")
        expect(select(page,"fillBag")).to_be_visible()
        expect(select(page,"bagHeading")).to_have_text("Semilla neta / EA")
        print("PASS Line 3 drafts, historical and legacy rates, isolated settings and layouts, timing, confirmations, offline and note contrast",flush=True)


def verify_line4_lifecycle(browser, url):
    with browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,ignore_https_errors=True) as context:
        seed_preferences(context,"en","dark","blue")
        page=context.new_page()
        start(page,url)
        get=lambda name:select(page,name)
        records=page.locator("#savedList article")
        page.wait_for_function("navigator.serviceWorker.controller")
        open_production_operation(page,"treat","4")
        enter_production_order(page,"treat","4")
        get("productionOverpack").fill("0")
        expect(get("productionOverpackStatus")).to_have_text("Custom Overpack")
        expect(get("totalKg")).to_have_text("25 KG")
        get("productionOverpack").fill("101")
        expect(get("error")).to_contain_text("0 to 100")
        expect(get("totalKg")).to_have_text("—")
        get("productionOverpack").fill("0")
        get("productionDetails").locator("summary").click()
        time_row(page,"run",0,"0600","0830","Treat")
        expect(get("productionNet")).to_have_text("2.25 HR")
        get("calcId").fill("USC shared ID")
        get("save").click()
        expect(get("savedCount")).to_have_text("1 order")
        get("settingsBtn").click()
        get("prefLanguage").select_option("es",force=True)
        get("back").click()
        expect(get("savedCount")).to_have_text("1 orden")
        get("settingsBtn").click()
        get("prefLanguage").select_option("en",force=True)
        get("back").click()

        page.locator('[data-mode="pack"]').click()
        expect(get("productionOverpack")).to_have_value("0")
        expect(get("prod-run-0-start")).to_have_value("")
        enter_production_order(page,"pack","4",expected_total="35 KG")
        get("tare").fill("-1")
        get("extra").fill("1.5")
        expect(get("totalKg")).to_have_text("—")
        page.locator('[data-mode="treat"]').click()
        expect(get("totalKg")).to_have_text("25 KG")
        expect(get("error")).to_be_hidden()
        expect(get("tare")).to_be_hidden()
        page.locator('[data-mode="pack"]').click()
        expect(get("tare")).to_have_value("-1")
        expect(get("extra")).to_have_value("1.5")
        get("tare").fill("0.250")
        get("extra").fill("1")
        choose_production_option(page, "crop", "beans")
        get("productionOverpack").fill("2")
        get("productionDetails").locator("summary").click()
        time_row(page,"run",0,"0600","1000","Pack")
        get("productionEdit").click()
        get("productionManual").fill("0.5")
        page.locator(".productionBreakForm button[type=submit]").click()
        expect(get("productionNet")).to_have_text("3.50 HR")
        expect(get("fillKg")).to_have_text("10.200 KG")
        get("calcId").fill("USC shared ID")
        get("save").click()
        expect(records).to_have_count(2)
        get("settingsBtn").click()
        get("prefLanguage").select_option("es",force=True)
        get("back").click()
        expect(get("savedCount")).to_have_text("2 órdenes")
        get("settingsBtn").click()
        get("prefLanguage").select_option("en",force=True)
        get("back").click()
        get("calcId").fill("usc shared id")
        get("save").click()
        expect(get("qsSavedConfirm")).to_be_visible()
        get("qsSavedConfirmCancel").click()
        expect(records).to_have_count(2)
        get("save").click()
        get("qsSavedConfirmAccept").click()
        expect(records).to_have_count(2)

        get("settingsBtn").click()
        get("formulaSettings").click()
        get("settingOver").fill("10")
        get("settingChem").fill("2")
        get("applySettings").click()
        get("formulaSettingsConfirmAccept").click()
        expect(page.locator("#calc .qsSavedPanel")).to_be_visible()
        expect(get("fillKg")).to_have_text("10.404 KG")
        record=records.filter(has_text="Treat & Pack")
        record.locator(".load").click()
        expect(get("productionOverpack")).to_have_value("2")
        expect(get("fillKg")).to_have_text("10.200 KG")
        expect(get("prod-run-0-finish")).to_have_value("10:00 AM")
        expect(get("productionNet")).to_have_text("3.50 HR")
        expect(get("availableKg")).to_have_value("36")

        page.locator('[data-mode="treat"]').click()
        expect(get("productionOverpack")).to_have_value("2")
        expect(get("totalKg")).to_have_text("26 KG")
        expect(get("prod-run-0-finish")).to_have_value("")
        get("productionReset").click()
        get("qsConfirmReset").click()
        expect(get("productionOverpack")).to_have_value("")
        expect(get("packSize")).to_have_value("")
        expect(records).to_have_count(2)

        page.evaluate("""key=>{
          const items=JSON.parse(localStorage.getItem(key));
          const legacy={...items[0],id:'usc-legacy',label:'USC legacy'};
          delete legacy.over; delete legacy.chem; delete legacy.configuredChem;
          delete legacy.inputs; delete legacy.production;
          items.push(legacy);
          localStorage.setItem(key,JSON.stringify(items));
        }""",SAVED)
        context.set_offline(True)
        page.reload(wait_until="domcontentloaded")
        open_production_operation(page,"pack","4")
        expect(get("packSize")).to_have_value("")
        records.filter(has_text="Treat & Pack").filter(has_not_text="USC legacy").locator(".load").click()
        expect(get("productionOverpack")).to_have_value("2")
        expect(get("fillKg")).to_have_text("10.200 KG")
        expect(get("prod-run-0-finish")).to_have_value("10:00 AM")
        records.filter(has_text="USC legacy").locator(".load").click()
        expect(get("rates")).to_contain_text("Missing saved rates")
        expect(get("fillKg")).to_have_text("11.220 KG")
        expect(get("prod-run-0-start")).to_have_value("")
        print("PASS Line 4 active order, operation-local IDs, custom and historical rates, saved timing, legacy fallback and offline",flush=True)


def enter_leg_order(page, condition="treated"):
    get=lambda name: select(page,name)
    choose_production_option(page, "condition", condition)
    unit=page.locator('#productionPackUnits [data-unit="KG"]')
    if unit.is_visible():
        unit.click()
    else:
        get("packUnit").select_option("KG")
    choose_tare_unit(page, "KG")
    for ident,value in {"packSize":"10","ea":"2","tare":"0.250","availableKg":"25.3"}.items():
        get(ident).fill(value)
    expect(get("totalKg")).to_have_text("26 KG")


def choose_tare_unit(page, unit):
    button = page.locator(f'#productionTareUnits [data-tare-unit="{unit}"]')
    if button.is_visible():
        button.click()
    else:
        select(page, "tareUnit").select_option(unit)


def choose_production_option(page, field, value):
    group = "productionCropChoices" if field == "crop" else "productionConditionChoices"
    button = page.locator(f'#{group} [data-choice="{value}"]')
    if button.is_visible():
        button.click()
    else:
        select(page, field).select_option(value)


def open_leg(page):
    page.locator('[data-line="leg"]').click()


def verify_leg_layout(browser, url, out):
    palette=("blue","red","green","yellow","pink","gray","black")
    for theme in ("light","dark"):
        for width,accent in zip((320,375,390,414,440,844,1280),palette):
            for language in ("en","es"):
                with browser.new_context(viewport={"width":width,"height":390 if width==844 else 844},
                                         is_mobile=width<=844,has_touch=width<=844,ignore_https_errors=True) as context:
                    seed_preferences(context,language,theme,accent)
                    page=context.new_page()
                    get=lambda name: select(page,name)
                    start(page,url)
                    open_leg(page)
                    es=language=="es"
                    expect(get("title")).to_have_text("Leg · Solo empaque" if es else "Leg · Pack Only")
                    expect(get("modeScreen")).to_be_hidden()
                    expect(get("extraPanel")).to_be_hidden()
                    expect(get("condition")).to_be_visible()
                    enter_leg_order(page)
                    expect(get("fillKg")).to_have_text("10.201 KG")
                    expect(get("secondKg")).to_have_text("10.451 KG")
                    expect(get("packAllOutput")).to_contain_text("1 EA")
                    expect(get("packAllOutput")).to_contain_text("10.099 KG")
                    expect(get("availableKg").locator("..")).to_contain_text("tratada" if es else "Treated")
                    choose_production_option(page, "condition", "untreated")
                    expect(get("fillKg")).to_have_text("10.100 KG")
                    expect(get("packAllOutput")).to_contain_text("2 EA")
                    expect(get("packAllOutput")).to_contain_text("0.100 KG")
                    expect(get("availableKg").locator("..")).to_contain_text("sin tratar" if es else "Untreated")
                    if out and (language,theme,accent)==("es","dark","blue"):
                        page.set_viewport_size({"width":390,"height":844})
                        page.evaluate("document.activeElement.blur();scrollTo(0,0)")
                        page.screenshot(path=out/"leg-untreated-es-dark-blue.png",full_page=True,animations="disabled")
                    choose_production_option(page, "condition", "treated")
                    if out and (language,theme,accent)==("es","dark","blue"):
                        page.evaluate("document.activeElement.blur();scrollTo(0,0)")
                        page.screenshot(path=out/"leg-treated-es-dark-blue.png",full_page=True,animations="disabled")
                    get("samplesToggle").click()
                    expect(page.locator("#sampleRows .sample-row")).to_have_count(1)
                    page.locator(".sampleUnit").select_option("G")
                    page.locator(".sampleWeight").fill("250")
                    weight=page.locator(".l1RowTotal strong")
                    expect(weight).to_have_text("0.250 KG")
                    assert weight.evaluate("el=>el.scrollWidth<=el.clientWidth")
                    get("productionOverpack").fill("2")
                    expect(get("productionOverpackStatus")).to_have_text("Sobreempaque personalizado" if es else "Custom Overpack")
                    expect(get("fillKg")).to_have_text("10.302 KG")
                    expect(get("productionFormulaBox")).to_contain_text("10.302 KG/EA")
                    expect(get("metricKilograms")).to_have_text("KILOGRAMOS" if es else "KILOGRAMS")
                    expect(get("metricPounds")).to_have_text("LIBRAS" if es else "POUNDS")

                    panel=get("productionDetails")
                    assert not panel.evaluate("el=>el.open")
                    assert panel.evaluate("el=>el.nextElementSibling.id==='packAll'")
                    panel.locator("summary").click()
                    expect(panel.locator('[data-stage="run"] .productionStageHelp').first).to_contain_text("tiempo de empaque" if es else "packing run")
                    time_row(page,"run",0,"0600","0830")
                    assert_production_dates(page)
                    expect(get("productionNet")).to_have_text("2.25 HR")
                    assert panel.locator(".productionResults .qsSmallCards").evaluate("""el=>{
                      const [a,b,c,d]=[...el.children].map(node=>node.getBoundingClientRect());
                      return a.top===b.top && c.top===d.top && a.top<c.top && a.left===c.left && b.left===d.left;
                    }""")
                    get("guideSummary").click()
                    expect(get("guideContent")).to_contain_text("Solo empaque" if es else "Pack Only")
                    assert get("guideSummary").evaluate("""el=>getComputedStyle(el).backgroundColor==='rgba(0, 0, 0, 0)' &&
                        getComputedStyle(el.querySelector('strong')).color===getComputedStyle(el.closest('details')).color""")
                    get("guideSummary").click()
                    get("calcId").fill("Leg visual " + "W"*38)
                    get("save").click()
                    expect(get("savedCount")).to_have_text("1 orden" if es else "1 order")
                    page.locator("#savedList summary").click()
                    assert page.evaluate("document.documentElement.scrollWidth===innerWidth")
                    assert page.locator(".qsSavedActions").evaluate("el=>[...el.children].every(b=>b.getBoundingClientRect().right<=innerWidth)")
                    if width<1000:
                        get("samplesToggle").evaluate("el=>scrollBy(0,el.getBoundingClientRect().top-innerHeight+54)")
                        page.wait_for_function("""()=>{
                          const f=document.querySelector('#quickNotesLaunch');
                          if(getComputedStyle(f).visibility==='hidden')return !document.querySelector('#quickNotesShortcut').hidden;
                          const a=f.getBoundingClientRect(),b=document.querySelector('#samplesToggle').getBoundingClientRect();
                          return a.right<=b.left||a.left>=b.right||a.bottom<=b.top||a.top>=b.bottom;
                        }""")
                    if out and (language,theme,accent) in (("en","light","blue"),("es","dark","yellow")):
                        page.set_viewport_size({"width":390,"height":844})
                        page.evaluate("document.activeElement.blur();scrollTo(0,0)")
                        page.screenshot(path=out/f"leg-{language}-{theme}.png",full_page=True,animations="disabled")
                        panel.locator(".productionResults").screenshot(path=out/f"leg-timing-{language}-{theme}.png",animations="disabled")
        print(f"PASS Leg both seed conditions, all seven accents and both languages in {theme}",flush=True)


def verify_leg_lifecycle(browser,url):
    with browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,ignore_https_errors=True) as context:
        seed_preferences(context,"en","dark","blue")
        page=context.new_page()
        start(page,url)
        get=lambda name: select(page,name)
        rows=page.locator("#savedList article")
        page.wait_for_function("navigator.serviceWorker.controller")
        open_leg(page)
        enter_leg_order(page,"untreated")
        get("productionOverpack").fill("0")
        expect(get("totalKg")).to_have_text("25 KG")
        get("productionOverpack").fill("101")
        expect(get("error")).to_contain_text("0 to 100")
        expect(get("totalKg")).to_have_text("—")
        get("productionOverpack").fill("2")
        get("productionDetails").locator("summary").click()
        time_row(page,"run",0,"0600","0830","Packing test")
        get("productionEdit").click()
        get("productionManual").fill("0.5")
        page.locator(".productionBreakForm button[type=submit]").click()
        expect(get("productionNet")).to_have_text("2.00 HR")
        get("calcId").fill("Packing test")
        get("save").click()
        expect(rows).to_have_count(1)

        choose_production_option(page, "condition", "treated")
        get("calcId").fill("packing test")
        get("save").click()
        expect(get("qsSavedConfirm")).to_be_visible()
        get("qsSavedConfirmCancel").click()
        expect(rows).to_have_count(1)
        get("save").click()
        get("qsSavedConfirmAccept").click()
        expect(rows).to_have_count(1)
        expect(rows.first).to_contain_text("packing test")
        choose_production_option(page, "condition", "untreated")
        get("save").click()
        get("qsSavedConfirmAccept").click()
        expect(rows.first).to_contain_text("Untreated")
        get("settingsBtn").click()
        get("formulaSettings").click()
        get("settingOver").fill("6")
        get("settingChem").fill("5")
        get("applySettings").click()
        get("formulaSettingsConfirmAccept").click()
        expect(get("title")).to_have_text("Leg · Pack Only")
        expect(page.locator("#calc .qsSavedPanel")).to_be_visible()
        rows.locator(".load").click()
        expect(get("condition")).to_have_value("untreated")
        expect(get("productionOverpack")).to_have_value("2")
        expect(get("availableKg")).to_have_value("25.3")
        expect(get("prod-run-0-finish")).to_have_value("8:30 AM")
        expect(get("productionNet")).to_have_text("2.00 HR")
        choose_production_option(page, "condition", "treated")
        expect(get("fillKg")).to_have_text("10.302 KG")
        get("productionOverpack").fill("")
        expect(get("fillKg")).to_have_text("10.201 KG")
        get("productionOverpack").fill("2")
        choose_production_option(page, "condition", "untreated")
        get("back").click()
        expect(get("home")).to_be_visible()
        open_leg(page)
        expect(get("condition")).to_have_value("untreated")
        expect(get("prod-run-0-finish")).to_have_value("8:30 AM")

        page.evaluate("""key=>{
          const records=JSON.parse(localStorage.getItem(key));
          const legacy={...records[0],id:'leg-older',label:'Older untreated Leg'};
          delete legacy.configuredChem; delete legacy.configuredOver; delete legacy.production;
          legacy.inputs = {};
          localStorage.setItem(key,JSON.stringify([...records,legacy]));
        }""",SAVED)
        context.set_offline(True)
        page.reload(wait_until="domcontentloaded")
        open_leg(page)
        expect(get("condition")).to_have_value("untreated")
        expect(get("productionOverpack")).to_have_value("2")
        rows.filter(has_text="Older untreated Leg").locator(".load").click()
        expect(get("prod-run-0-start")).to_have_value("")
        expect(get("fillKg")).to_have_text("10.200 KG")
        choose_production_option(page, "condition", "treated")
        expect(get("rates")).to_contain_text("Missing saved rates")
        expect(get("fillKg")).to_have_text("10.710 KG")
        existing=rows.filter(has_text="Older untreated Leg")
        existing.locator(".delete").click()
        get("qsSavedConfirmCancel").click()
        expect(rows).to_have_count(2)
        get("productionReset").click()
        get("qsConfirmReset").click()
        expect(get("condition")).to_have_value("treated")
        expect(get("productionOverpack")).to_have_value("")
        expect(get("packSize")).to_have_value("")
        expect(rows).to_have_count(2)
        existing.locator(".delete").click()
        get("qsSavedConfirmAccept").click()
        expect(rows).to_have_count(1)
        get("quickNotesLaunch").click()
        get("quickNoteEditor").fill("Leg offline check")
        get("quickNotes").locator('button[type="submit"]').click()
        expect(get("quickNotes").locator("article")).to_contain_text("Leg · Pack Only")
        expect(get("quickNotes").locator("article")).to_contain_text("Leg offline check")
        print("PASS Leg draft, custom overpack, historical and fallback rates, duplicate IDs, timing, saved records, Quick Notes and offline",flush=True)


def verify_upgrade(browser, url, state, temp, source_build, source_sha, source_cache):
    baseline = Path(temp) / f"build{source_build}"
    payload = run(["git","archive",source_sha],cwd=ROOT,check=True,capture_output=True).stdout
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
                expect(select(page,"whatsNewTitle")).to_contain_text(f"Build {source_build}")
                select(page,"whatsNewClose").click()
                page.wait_for_function("key=>navigator.serviceWorker.controller && caches.has(key)",arg=source_cache)
                open_line(page)
                time_row(page,"run",0,"6:30 AM","9:00 AM",f"Build {source_build} time")
                page.locator('[data-l1-unit="KG"]').click()
                for ident,value in {"packSize":"1","ea":"2","availableKg":"8.5","calcId":f"Build {source_build} order"}.items():
                    select(page,ident).fill(value)
                select(page,"save").click()
                expect(page.locator("#savedList strong")).to_have_text(f"Build {source_build} order")
                select(page,"quickNotesLaunch").click()
                if source_build >= 71:
                    select(page,"notesFolders").click()
                    select(page,"folderName").fill("Upgrade folder")
                    select(page,"folderCreate").click()
                    select(page,"notesFolders").click()
                    select(page,"notesNew").click()
                    select(page,"notesMenuLabel").click()
                    select(page,"notesFolder").select_option(label="Upgrade folder")
                    select(page,"notesTagEntry").fill("upgrade-tag")
                    select(page,"notesTagAdd").click()
                    select(page,"notesMenuLabel").click()
                select(page,"quickNoteEditor").fill(f"Build {source_build} checklist")
                select_editor_text(page,f"Build {source_build} checklist")
                page.locator('[data-format="checklist"]').click()
                select(page,"quickNoteEditor").get_by_role("checkbox").click()
                select(page,"quickNotes").locator('button[type="submit"]').click()
                select(page,"quickNotesClose").click()
                select(page,"homeShortcut").click()
                open_production_operation(page,"pack")
                enter_production_order(page,"pack")
                if source_build >= 66:
                    select(page,"productionRegular").fill("5.5")
                    select(page,"samplesToggle").click()
                    page.locator("#sampleRows .sampleWeight").fill("0.2")
                    select(page,"samplesToggle").click()
                    expect(select(page,"totalKg")).to_have_text("36 KG")
                select(page,"calcId").fill(f"Build {source_build} Line 3")
                select(page,"save").click()
                expect(select(page,"savedList")).to_contain_text(f"Build {source_build} Line 3")
                select(page,"homeShortcut").click()
                open_production_operation(page,"pack","4")
                enter_production_order(page,"pack","4")
                select(page,"uscOverpack" if source_build == 61 else "productionOverpack").fill("2")
                select(page,"calcId").fill(f"Build {source_build} USC")
                select(page,"save").click()
                expect(select(page,"savedList")).to_contain_text(f"Build {source_build} USC")
                select(page,"homeShortcut").click()
                open_leg(page)
                enter_leg_order(page,"treated")
                select(page,"calcId").fill(f"Build {source_build} Leg")
                select(page,"save").click()
                expect(select(page,"savedList")).to_contain_text(f"Build {source_build} Leg")
                select(page,"homeShortcut").click()
                quick_name = f"Build {source_build} Quick Seed"
                if source_build >= 65:
                    select(page,"quickSeedHome").click()
                    page.locator('[data-qs-unit="KG"]').click()
                    if source_build >= 66:
                        page.locator('[data-qs-tare-unit="KG"]').click()
                    for ident,value in {"qsSize":"10","qsEa":"2","qsOver":"1","qsChem":"1",
                                        "qsSamples":"0","qsTare":"0.250","qsAvailable":"30",
                                        "qsOrderName":quick_name}.items():
                        select(page,ident).fill(value)
                    expect(select(page,"qsGrossKg")).to_have_text("10.451 KG")
                    select(page,"qsSaveOrder").click()
                    expect(select(page,"qsSavedOrders")).to_contain_text(quick_name)
                    select(page,"homeShortcut").click()
                if source_build >= 67:
                    page.locator('[data-line="standalone"]').click()
                    if source_build >= 68:
                        page.locator('#productionPackUnits [data-unit="KG"]').click()
                    else:
                        select(page,"packUnit").select_option("KG")
                    choose_tare_unit(page,"KG")
                    for ident,value in {"packSize":"10","ea":"2","tare":"0.250",
                                        "availableKg":"36","calcId":f"Build {source_build} Standalone"}.items():
                        select(page,ident).fill(value)
                    expect(select(page,"totalKg")).to_have_text("26 KG")
                    expect(select(page,"secondKg")).to_have_text("10.451 KG")
                    select(page,"save").click()
                    expect(select(page,"savedList")).to_contain_text(f"Build {source_build} Standalone")
                    select(page,"homeShortcut").click()
                appearance_key = "production-calculator-quick-notes-appearance-v1"
                appearance = "light" if lang=="en" else "dark"
                page.evaluate("([key,value])=>localStorage.setItem(key,value)",[appearance_key,appearance])
                settings_key = "production-calculator-v22-settings"
                page.evaluate("key=>localStorage.setItem(key,JSON.stringify({'3|spinach|commercial':{over:1.5,chem:0}}))",settings_key)
                keys = [SAVED,PREF,"production-calculator-line1-draft","production-calculator-quick-notes-v1",appearance_key,settings_key]
                if source_build >= 65:
                    keys.append("production-calculator-quick-seed-saved-orders-v1")
                if source_build >= 71:
                    keys.append("production-calculator-quick-notes-folders-v1")
                storage = lambda: page.evaluate("keys=>keys.map(key=>localStorage.getItem(key))",keys)
                keys.append("production-calculator-whats-new-v2.5-test-build-" + str(source_build))
                previous = storage()
                assert all(previous)
                draft_keys = ["production-calculator-line3-active-order-v2" if source_build >= 70 else "production-calculator-line3-draft-v1-pack"]
                if source_build >= 62:
                    draft_keys.extend(("production-calculator-line4-active-order-v2" if source_build >= 70 else "production-calculator-line4-draft-v1-pack", "production-calculator-leg-draft-v1-pack"))
                if source_build >= 65:
                    draft_keys.append("production-calculator-quick-seed-draft-v1")
                if source_build == 69:
                    draft_keys.extend(f"production-calculator-line{line}-draft-v1-treat" for line in ("3","4"))
                drafts = lambda: page.evaluate("keys=>keys.map(key=>localStorage.getItem(key))", draft_keys)
                previous_drafts = drafts()
                assert all(previous_drafts)
                if source_build == 69:
                    legacy = dict(zip(draft_keys, map(json.loads, previous_drafts)))
                    records = json.loads(previous[0])
                    for line,label in (("3","Line 3"),("4","USC")):
                        prefix = f"production-calculator-line{line}"
                        assert legacy[f"{prefix}-draft-v1-pack"]["fields"]["packSize"] == "10"
                        assert legacy[f"{prefix}-draft-v1-treat"]["fields"]["packSize"] == ""
                        order = next(record for record in records if record["label"] == f"Build 69 {label}")
                        assert order["mode"] == "pack" and order["packSize"] == 10
                        assert page.evaluate("key=>localStorage.getItem(key)", f"{prefix}-active-order-v2") is None
                state["root"] = ROOT
                page.evaluate("window.dispatchEvent(new Event('online'))")
                expect(select(page,"updateBanner")).to_be_visible()
                expect(select(page,"updateNowBtn")).to_have_text(
                    "Actualizar ahora" if lang=="es" else "Update Now"
                )
                with page.expect_navigation(wait_until="load"):
                    select(page,"updateNowBtn").click()
                expect(select(page,"whatsNewTitle")).to_have_text(
                    "Novedades · TEST Build 73" if lang=="es" else "What's New · TEST Build 73"
                )
                expect(select(page,"whatsNewItems")).to_contain_text(
                    "órdenes" if lang=="es" else "orders"
                )
                expect(page.locator(".whatsNewVersion")).to_contain_text("v2.6 TEST · Build 73")
                select(page,"whatsNewClose").click()
                page.wait_for_function("""async ([old,key]) => {
                    const controller = navigator.serviceWorker.controller;
                    const registration = await navigator.serviceWorker.getRegistration();
                    return controller?.state === 'activated' && registration?.active === controller &&
                        (await caches.has(key)) && !(await caches.has(old));
                }""", arg=[source_cache,BASE])
                assert storage()==previous
                assert drafts()==previous_drafts
                # Disconnect the origin while keeping the installed worker and
                # browser profile. The cache must serve the new navigation.
                state["offline"]=True
                context.set_offline(True)
                if source_build >= 67:
                    response=page.reload(wait_until="domcontentloaded",timeout=20000)
                    assert response and response.from_service_worker
                    assert not page.evaluate("navigator.onLine")
                    expect(page).to_have_title("Prod Calc TEST · v2.6")
                else:
                    release_page=page
                    page=context.new_page()
                    page.goto(url,wait_until="domcontentloaded",timeout=20000)
                    release_page.close()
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
                expect(note).to_contain_text(f"Build {source_build} checklist")
                note.locator('[data-action="edit"]').click()
                expect(select(page,"quickNoteEditor").get_by_role("checkbox")).to_have_attribute("aria-checked","true")
                if source_build >= 71:
                    select(page,"notesMenuLabel").click()
                    expect(select(page,"notesFolder")).to_have_value(page.locator('#notesFolder option').filter(has_text='Upgrade folder').get_attribute('value'))
                    expect(select(page,"notesTagsList").locator('input')).to_have_value('upgrade-tag')
                    select(page,"notesMenuLabel").click()
                expect(select(page,"quickNotes")).to_have_attribute("data-appearance",appearance)
                assert storage()==previous
                select(page,"quickNotesClose").click()
                select(page,"homeShortcut").click()
                assert drafts()==previous_drafts
                if source_build == 69:
                    # The populated packing draft takes priority over the blank treating draft.
                    page.locator('[data-line="3"]').click()
                    expect(select(page,"packSize")).to_have_value("10")
                    page.locator("#savedList article").filter(has_text="Build 69 Line 3").locator(".load").click()
                    expect(page.locator('#calc [data-mode="pack"]')).to_have_attribute("aria-pressed","true")
                else:
                    open_production_operation(page,"pack")
                expect(select(page,"packSize")).to_have_value("10")
                expect(select(page,"availableKg")).to_have_value("36")
                if source_build >= 66:
                    expect(select(page,"productionRegular")).to_have_value("5.5")
                    expect(select(page,"samplesToggle")).to_have_text("Editar muestras" if lang=="es" else "Edit samples")
                if source_build != 69:
                    page.locator("#savedList .load").click()
                expect(select(page,"totalKg")).to_have_text("36 KG")
                expect(select(page,"fillKg")).to_have_text("10.201 KG")
                expect(select(page,"availableKg")).to_have_value("36")
                if source_build >= 66:
                    expect(select(page,"productionRegular")).to_have_value("5.5")
                    expect(page.locator("#sampleRows .sampleWeight")).to_have_value("0.2")
                select(page,"homeShortcut").click()
                open_production_operation(page,"pack","4")
                page.locator("#savedList .load").click()
                expect(select(page,"totalKg")).to_have_text("36 KG")
                expect(select(page,"fillKg")).to_have_text("10.200 KG")
                expect(select(page,"productionOverpack")).to_have_value("2")
                expect(select(page,"prod-run-0-start")).to_have_value("")
                select(page,"homeShortcut").click()
                open_leg(page)
                page.locator("#savedList .load").click()
                expect(select(page,"totalKg")).to_have_text("26 KG")
                expect(select(page,"fillKg")).to_have_text("10.201 KG")
                expect(select(page,"condition")).to_have_value("treated")
                expect(select(page,"prod-run-0-start")).to_have_value("")
                if source_build >= 65:
                    select(page,"homeShortcut").click()
                    select(page,"quickSeedHome").click()
                    expect(page.locator('[data-qs-tare-unit="KG"]')).to_have_attribute("aria-pressed","true")
                    expect(select(page,"qsGrossKg")).to_have_text("10.451 KG")
                    select(page,"qsSavedOrders").get_by_role("button",name="Abrir" if lang=="es" else "Open").click()
                    expect(select(page,"qsChem")).to_have_value("1")
                    expect(select(page,"qsTare")).to_have_value("0.250")
                    expect(select(page,"qsAvailable")).to_have_value("30")
                    expect(select(page,"qsGrossKg")).to_have_text("10.451 KG")
                if source_build >= 67:
                    select(page,"homeShortcut").click()
                    page.locator('[data-line="standalone"]').click()
                    order=page.locator("#savedList article").filter(has_text=f"Build {source_build} Standalone")
                    order.locator(".load").click()
                    expect(select(page,"totalKg")).to_have_text("26 KG")
                    expect(select(page,"secondKg")).to_have_text("10.451 KG")
                    expect(select(page,"tare")).to_have_value("0.250")
                    expect(select(page,"tareUnit")).to_have_value("KG")
                    expect(select(page,"availableKg")).to_have_value("36")
                    expect(page.locator("#packAll .qsPackAllEa")).to_have_text("3 EA")
                assert storage()==previous
                if source_build == 69:
                    # Active Leg and Quick Seed drafts may be rewritten on open.
                    # The original Line 3/4 per-operation records stay intact.
                    for key,before,after in zip(draft_keys,previous_drafts,drafts()):
                        if key in {f"production-calculator-line{line}-draft-v1-{mode}"
                                   for line in ("3","4") for mode in ("treat","pack")}:
                            assert before == after, key
                print(f"PASS Build {source_build} to 73 upgrade, storage and offline reopen ({lang})",flush=True)
        finally:
            state["root"] = ROOT
            state["offline"] = False



def verify_calculation_disclosures(browser, url):
    flows = (
        ("1", "treat", 5),
        ("3", "treat", 5), ("3", "pack", 7),
        ("4", "treat", 5), ("4", "pack", 7),
        ("leg", "treated", 7), ("leg", "untreated", 6),
    )
    profiles = (
        (390, 844, "en", "dark", "blue"),
        (440, 880, "es", "light", "yellow"),
        (1280, 900, "en", "light", "black"),
        (1280, 900, "es", "dark", "red"),
    )
    for width, height, language, theme, accent in profiles:
        es = language == "es"
        notice = (
            "Ingresa los datos de la orden para calcular."
            if es else "Enter order details to calculate."
        )
        headings = (
            ("Desglose del cálculo", "¿Cómo se calculó?")
            if es else ("Calculation Breakdown", "How Was This Calculated?")
        )
        for line, operation, steps in flows:
            label = f"{line}/{operation} {width}px {language} {theme} {accent}"
            with browser.new_context(
                viewport={"width": width, "height": height},
                is_mobile=width < 1000, has_touch=width < 1000,
                ignore_https_errors=True,
            ) as context:
                seed_preferences(context, language, theme, accent)
                page = context.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                try:
                    exercise_calculation_disclosures(
                        page, url, line, operation, steps, notice, headings, es
                    )
                    assert not errors, errors
                except Exception as error:
                    raise AssertionError(f"Disclosure regression failed: {label}") from error
            print(f"PASS disclosure lifecycle · {label}", flush=True)


def exercise_calculation_disclosures(page, url, line, operation, steps, notice, headings, es):
    def open_order():
        if line in ("3", "4"):
            open_production_operation(page, operation, line)
        else:
            page.locator(f'[data-line="{line}"]').click()
        if line == "leg":
            choose_production_option(page, "condition", operation)

    breakdown = select(page, "breakdown")
    guide = select(page, "guideContent")
    panels = (page.locator("details:has(> #breakdown)"), select(page, "standaloneGuide"))
    bodies = (breakdown, guide)
    total = select(page, "totalKg")
    size = select(page, "packSize")
    quantity = select(page, "ea")
    tare = select(page, "tare")
    pack_path = line == "leg" or operation == "pack"

    def open_disclosures():
        for panel, heading in zip(panels, headings):
            summary = panel.locator("summary")
            expect(summary).to_be_visible()
            expect(summary.locator("strong")).to_have_text(heading)
            # Match approved shared icons and placement before saving.
            expect(summary.locator("svg")).to_be_visible()
            assert panel.evaluate("""el =>
                (el.compareDocumentPosition(document.querySelector('#save')) &
                    Node.DOCUMENT_POSITION_FOLLOWING) !== 0""")
            if not panel.evaluate("el => el.open"):
                summary.click()
            expect(panel).to_have_js_property("open", True)

    def expect_notice():
        open_disclosures()
        for body in bodies:
            expect(body).to_be_visible()
            expect(body).to_have_text(notice)
        expect(breakdown.locator(".detailrow")).to_have_count(0)
        expect(guide.locator(".guideStep")).to_have_count(0)

    def expect_details():
        open_disclosures()
        expect(breakdown.locator(".detailrow").first).to_be_visible()
        expect(breakdown).to_contain_text(total.inner_text())
        expect(guide.locator(".guideStep")).to_have_count(steps)
        expect(guide.locator(".guideStep").first).to_be_visible()
        expect(guide.locator(".guideInput .guideRow").filter(
            has_text="Tamaño de empaque" if es else "Pack size").locator("strong")).to_have_text("10 KG")
        expect(guide.locator(".guideInput .guideRow").filter(
            has_text="Cantidad de la orden" if es else "Order quantity").locator("strong")).to_have_text("2 EA")
        expect(guide.locator(".guideFinal")).to_contain_text(total.inner_text())
        if line == "leg":
            condition = {
                ("treated", False): "Treated", ("untreated", False): "Untreated",
                ("treated", True): "Tratada", ("untreated", True): "Sin tratar",
            }[operation, es]
            for body in bodies:
                expect(body).to_contain_text(condition)

    start(page, url)
    open_order()
    expect(total).to_have_text("—")
    expect_notice()  # Fresh order, with the default saved-draft-free fields.

    # Keyboard toggling should also work in the empty state.
    summary = select(page, "guideSummary")
    summary.focus()
    summary.press("Enter")
    expect(panels[1]).to_have_js_property("open", False)
    expect(guide).to_be_hidden()
    summary.press("Enter")
    expect_notice()

    unit = '[data-l1-unit="KG"]' if line == "1" else '#productionPackUnits [data-unit="KG"]'
    page.locator(unit).click()
    size.fill("10")
    expect_notice()  # Quantity is still missing.
    if pack_path:
        tare.fill("0.250")
    quantity.fill("2")
    expect(total).to_have_text("26 KG")
    expect_details()

    # Invalidate a previously valid result with both disclosures still open.
    invalid = select(page, "extra") if operation == "pack" else tare if line == "leg" else size
    previous = invalid.input_value()
    invalid.fill("" if line == "leg" else "0.5" if operation == "pack" else "0")
    expect(total).to_have_text("—")
    expect_notice()
    invalid.fill(previous)
    expect(total).to_have_text("26 KG")
    expect_details()

    if line == "1":
        # An incomplete sample still permits a preliminary Line 1 total.
        select(page, "samplesToggle").click()
        sample = page.locator("#sampleRows .sampleWeight").first
        page.locator("#sampleRows .sampleQty").first.fill("2")
        sample.fill("0.5")
        expect_details()
        sample.fill("")
        expect(total).to_have_text("26 KG")
        expect_notice()
        page.locator("#sampleRows .removeSample").first.click()
        expect_details()

    select(page, "calcId").fill("Disclosure regression")
    select(page, "save").click()
    saved = page.locator("#savedList .load")
    expect(saved).to_be_visible()
    select(page, "l1Reset" if line == "1" else "productionReset").click()
    select(page, "qsConfirmReset").click()
    expect(total).to_have_text("—")
    expect_notice()

    # Reopen from persistent storage after navigating away and reloading.
    select(page, "homeShortcut").click()
    page.reload()
    open_order()
    expect_notice()
    saved.click()
    if line == "leg":
        expect(select(page, "condition")).to_have_value(operation)
    expect(total).to_have_text("26 KG")
    expect_details()



def verify_quick_seed_modes(browser, url, screenshots):
    modes = ("treat", "both", "pack")
    units = (("KS", "25", "15 KG"), ("MS", ".025", "15 KG"),
             ("KG", "10", "26 KG"), ("LB", "22", "26 KG"))
    for language, width in (("en", 1280), ("es", 390)):
        es = language == "es"
        with browser.new_context(viewport={"width": width, "height": 844},
                                 is_mobile=es, has_touch=es, ignore_https_errors=True) as context:
            seed_preferences(context, language, "light" if es else "dark", "yellow" if es else "blue")
            page = context.new_page()
            get = lambda ident: select(page, ident)

            def enter(ident, value):
                field = get(ident)
                field.focus()
                field.fill(value)
                expect(field).to_have_value(value)

            start(page, url)
            get("quickSeedHome").click()
            root = get("quickSeed")
            expect(root.get_by_role("group", name="Modo de operación" if es else "Operation Mode")).to_be_visible()
            expect(root.get_by_role("group", name="Seleccionar unidad" if es else "Select Unit")).to_be_visible()
            enter("qsEa", "2")
            enter("qsOver", "1")
            enter("qsSamples", "5")
            enter("qsAvailable", "40")

            for mode in modes:
                root.locator(f'[data-qs-operation="{mode}"]').click()
                packing = mode != "treat"
                if packing:
                    enter("qsChem", "1" if mode == "both" else "0")
                    root.locator('[data-qs-tare-unit="KG"]').click()
                    enter("qsTare", "0.250" if mode == "both" else "")
                for ident in ("qsChem", "qsTare"):
                    expect(get(ident)).to_be_visible() if packing else expect(get(ident)).to_be_hidden()
                    expect(get(ident)).to_be_enabled() if packing else expect(get(ident)).to_be_disabled()
                for unit, size, total in units:
                    root.locator(f'[data-qs-unit="{unit}"]').click()
                    enter("qsSize", size)
                    if unit in ("KS", "MS"):
                        expect(get("qsPc")).to_be_visible()
                        assert get("qsPc").evaluate("""el => Boolean(
                            el.compareDocumentPosition(document.querySelector('#qsEa')) &
                                Node.DOCUMENT_POSITION_FOLLOWING)""")
                        enter("qsPc", "0")
                        expect(get("qsError")).to_be_visible()
                        enter("qsPc", "2500")
                    else:
                        expect(get("qsPc")).to_be_hidden()
                        expect(get("qsPc")).to_be_disabled()
                    expect(get("qsTotalKg")).to_have_text(total)
                    expect(get("qsError")).to_be_hidden()
                    expect(get("qsPackAllEa")).not_to_have_text("—")
                (expect(get("qsFillCard")).to_be_visible() if packing
                 else expect(get("qsFillCard")).to_be_hidden())
                (expect(get("qsPackAllFillCard")).to_be_visible() if packing
                 else expect(get("qsPackAllFillCard")).to_be_hidden())
                (expect(get("qsGrossCard")).to_be_visible() if mode == "both"
                 else expect(get("qsGrossCard")).to_be_hidden())
                if mode == "both":
                    expect(get("qsChem")).to_have_accessible_name(
                        "Peso del químico (%)" if es else "Chemical Weight (%)")
                root.locator('[data-qs-unit="KG"]').click()
                enter("qsSize", "10")
                if mode == "both":
                    expect(get("qsFillKg")).to_have_text("10.201 KG")
                    expect(get("qsGrossKg")).to_have_text("10.451 KG")
                if mode == "pack":
                    expect(get("qsFillKg")).to_have_text("10.100 KG")
                if screenshots:
                    page.evaluate("window.scrollTo({top:0, behavior:'instant'})")
                    page.screenshot(path=screenshots / f"quick-seed-{mode}-{language}-{width}.png",
                                    full_page=True, animations="disabled")
                if mode == "treat":
                    get("qsGuideDetails").locator("summary").click()
                    expect(get("qsGuide").locator(".guideStep")).to_have_count(5)
                    expect(get("qsGuide").locator(".guideStep").last).to_contain_text("26 KG")
                    get("qsGuideDetails").locator("summary").click()

            # Use real mode switching to retain bad packing values without
            # validating them on an order where they are inapplicable.
            for ident, value in (("qsTare", "invalid"), ("qsChem", "1")):
                enter(ident, value)
            expect(get("qsError")).to_be_visible()
            expect(get("qsTotalKg")).to_have_text("—")
            enter("qsChem", "invalid")
            root.locator('[data-qs-unit="KS"]').click()
            enter("qsPc", "invalid")
            root.locator('[data-qs-unit="KG"]').click()
            root.locator('[data-qs-operation="treat"]').click()
            expect(get("qsTotalKg")).to_have_text("26 KG")
            expect(get("qsPackAllEa")).to_have_text("3 EA")
            get("qsBreakdownDetails").locator("summary").click()
            expect(get("qsBreakdown")).to_contain_text("26.000 KG / 57.32 LB")
            enter("qsOrderName", "Quick Seed mode fixture")
            get("qsSaveOrder").click()
            page.reload()
            get("quickSeedHome").click()
            get("qsSavedOrders").get_by_role("button", name="Abrir" if es else "Open").click()
            expect(get("qsTotalKg")).to_have_text("26 KG")
            root.locator('[data-qs-operation="pack"]').click()
            for ident in ("qsTare", "qsChem"):
                expect(get(ident)).to_have_value("invalid")
            expect(get("qsError")).to_be_visible()
            enter("qsChem", "0")
            enter("qsTare", "0")
            expect(get("qsTotalKg")).to_have_text("26 KG")
            expect(get("qsGrossCard")).to_be_hidden()
            get("qsQuickShortcut").click()
            expect(get("quick")).to_be_visible()
            get("quickExit").click()
            expect(root).to_be_visible()
            expect(get("qsTotalKg")).to_have_text("26 KG")
            get("settingsBtn").click()
            get("prefLanguage").select_option("en" if es else "es")
            get("back").click()
            expect(get("qsChem")).to_have_accessible_name(
                "Chemical Weight (%)" if es else "Peso del químico (%)")
            expect(get("qsTotalKg")).to_have_text("26 KG")
            print(f"PASS Quick Seed modes, all 4 units, validation and saved reopen · {language}/{width}px",
                  flush=True)

    for theme in ("dark", "light"):
        for accent in ("blue", "red", "green", "yellow", "pink", "gray", "black"):
            for language in ("en", "es"):
                for width in (390, 1280):
                    with browser.new_context(viewport={"width": width, "height": 844},
                                             is_mobile=width < 500, has_touch=width < 500,
                                             service_workers="block", ignore_https_errors=True) as context:
                        seed_preferences(context, language, theme, accent)
                        page = context.new_page()
                        start(page, url)
                        select(page, "quickSeedHome").click()
                        for mode in modes:
                            page.locator(f'[data-qs-operation="{mode}"]').click()
                            assert page.evaluate("""([mode, theme, accent]) => {
                                const get = id => document.getElementById(id);
                                const shown = id => get(id).checkVisibility();
                                const css = document.documentElement.dataset;
                                return css.theme === theme && css.quickAccent === accent &&
                                    document.documentElement.scrollWidth === innerWidth &&
                                    shown('qsSize') && shown('qsEa') && shown('qsSamples') &&
                                    shown('qsAvailable') && shown('qsBreakdownDetails') &&
                                    shown('qsGuideDetails') &&
                                    shown('qsChem') === (mode !== 'treat') &&
                                    shown('qsTare') === (mode !== 'treat') &&
                                    shown('qsFillCard') === (mode !== 'treat') &&
                                    get('qsTotalKg').getBoundingClientRect().top <
                                        get('qsNetKg').getBoundingClientRect().top &&
                                    (accent !== 'yellow' ||
                                        getComputedStyle(get('qsTotalHeading')).color === 'rgb(17, 24, 39)');
                            }""", [mode, theme, accent]), (mode, theme, accent, language, width)
            print(f"PASS Quick Seed appearance · {theme}/{accent} · EN/ES at 390 and 1280px", flush=True)


def verify_po_weight(browser, url):
    cases = (
        ("single box", "8", (("12", "2"),), "10.0 KG", ("8.0 KG", "2.0 KG"), None),
        ("multiple boxes", "12", (("9", "1"), ("7", "2")), "13.0 KG", ("4.0 KG", "1.0 KG"), None),
        ("exact required weight", "13", (("9", "1"), ("7", "2")), "13.0 KG", ("5.0 KG", "0.0 KG"), None),
        ("insufficient inventory", "15", (("9", "1"), ("7", "2")), "13.0 KG", (), "Short 2.0 KG / 4.4 LB"),
        ("remaining boxes excluded", "8", (("9", "1"), ("7", "2")), "13.0 KG", ("8.0 KG", "0.0 KG"), None),
        ("tare and display rounding", "9.5", (("10.24", "0.66"),), "9.5 KG", ("9.5 KG", "0.0 KG"), None),
        ("missing tare", "8", (("12", ""),), "", (), "Each entered box needs valid Gross and Tare"),
        ("tare exceeds gross", "8", (("2", "3"),), "", (), "Tare cannot exceed Gross"),
        ("nonnumeric gross", "8", (("bad", "1"),), "", (), "Each entered box needs valid Gross and Tare"),
        ("negative tare", "8", (("12", "-1"),), "", (), "Each entered box needs valid Gross and Tare"),
    )
    with browser.new_context(ignore_https_errors=True) as context:
        page = context.new_page()
        start(page, url)
        select(page, "boxSplitHome").click()
        for name, required, weights, total, allocation, error in cases:
            select(page, "splitReset").click()
            select(page, "splitConfirmReset").click()
            select(page, "splitTarget").fill(required)
            for index, (gross, tare) in enumerate(weights):
                inputs = page.locator("#splitRows .splitRow").nth(index).locator("input")
                inputs.nth(0).fill(gross)
                if tare:
                    inputs.nth(1).fill(tare)
                    inputs.nth(1).blur()
            results = select(page, "splitResults")
            if total:
                expect(select(page, "splitTotal").locator(".splitTotalKg")).to_have_text(total)
            else:
                expect(select(page, "splitTotal")).to_be_empty()
            expect(results.locator(".splitCards .number")).to_have_text(list(allocation))
            if error:
                expect(results.locator(".error")).to_contain_text(error)
            if name == "multiple boxes":
                expect(results).to_contain_text("Box 2")
                expect(results).to_contain_text("Gross on scale: 6.0 KG")
                expect(results).to_contain_text("Return Gross: 3.0 KG")
            if name == "remaining boxes excluded":
                expect(results).to_contain_text("Additional boxes after the PO is filled")
            if name == "tare and display rounding":
                inputs = page.locator("#splitRows .splitRow").first.locator("input")
                expect(inputs.nth(0)).to_have_value("10.2")
                expect(inputs.nth(1)).to_have_value("0.7")
                expect(results).to_contain_text("Gross on scale: 10.2 KG")
            print(f"PASS PO Weight · {name}", flush=True)


def verify_samples_and_chemical(browser, url, screenshots):
    for lang in ("en", "es"):
        es = lang == "es"
        add, edit, hide = (("+ Agregar muestra", "Editar muestras", "Ocultar muestras") if es else
                           ("+ Add sample", "Edit samples", "Hide samples"))
        for line in ("1", "3", "4", "leg", "standalone"):
            with browser.new_context(viewport={"width":390,"height":844},
                                     service_workers="block",ignore_https_errors=True) as context:
                seed_preferences(context, lang, "dark", "blue")
                page = context.new_page()
                start(page, url)
                get = lambda name: select(page,name)
                page.locator(f'[data-line="{line}"]').click()
                dual = line in ("3","4")
                toggle = get("samplesToggle")
                unit = '[data-l1-unit="KG"]' if line == "1" else '#productionPackUnits [data-unit="KG"]'

                def order():
                    if page.locator(unit).is_visible():
                        page.locator(unit).click()
                    else:
                        get("packUnit").select_option("KG")
                    get("packSize").fill("10")
                    get("ea").fill("1")

                order()
                if dual:
                    page.locator('[data-mode="pack"]').click()
                    order()
                    get("productionRegular").fill("5.5")
                    if line == "4":
                        get("productionOverpack").fill("0")
                    expect(get("totalKg")).to_have_text("16 KG")

                if line in ("3","4","leg","standalone"):
                    helper = get("productionChemicalExample")
                    if line == "4":
                        for crop in ("peas","beans"):
                            choose_production_option(page, "crop", crop)
                            expect(helper).to_have_text("Ejemplos: 0% sin tratar" if es else "Examples: 0% untreated")
                    else:
                        for crop, rate in (("normalCorn","1%"),("shrunkenCorn","1.2%")):
                            choose_production_option(page, "crop", crop)
                            expect(helper).to_contain_text(rate)
                            expect(helper).to_contain_text("0%")
                        if screenshots and es and line == "3":
                            get("productionChemicalField").screenshot(path=screenshots / "build67-line3-es-chemical.png")

                expect(toggle).to_have_text(add)
                if screenshots and es and line == "4":
                    toggle.screenshot(path=screenshots / "build67-line4-es-add.png")
                toggle.click()
                expect(toggle).to_have_text(hide)
                expect(toggle).to_have_attribute("aria-expanded","true")
                page.locator("#sampleRows .sampleWeight").fill("0.2")
                if screenshots and es and line == "4":
                    toggle.screenshot(path=screenshots / "build67-line4-es-hide.png")
                toggle.click()
                expect(toggle).to_have_text(edit)

                if dual:
                    page.locator('[data-mode="treat"]').click()
                    expect(get("productionRegular")).to_have_value("5.5")
                    expect(get("totalKg")).to_have_text("16 KG")
                    expect(toggle).to_have_text(edit)
                    if line == "4":
                        expect(get("productionOverpack")).to_have_value("0")
                        if screenshots and es:
                            page.locator(".productionSampleControls").screenshot(path=screenshots / "build67-line4-es-mode-and-edit.png")
                    page.locator('[data-mode="pack"]').click()
                    expect(get("productionRegular")).to_have_value("5.5")
                    expect(toggle).to_have_text(edit)

                get("calcId").fill("C16 sample order")
                get("save").click()
                expect(get("savedList")).to_contain_text("C16 sample order")
                toggle.click()
                page.locator("#sampleRows .removeSample").click()
                expect(toggle).to_have_text(hide)
                toggle.click()
                expect(toggle).to_have_text(add)
                get("savedList").locator(".load").click()
                expect(toggle).to_have_text(edit)
                expect(page.locator("#sampleRows .sampleWeight")).to_have_value("0.2")

                if line in ("3","4","leg","standalone"):
                    get("productionReset").click()
                    get("qsConfirmReset").click()
                elif line == "1":
                    get("l1Reset").click()
                    get("qsConfirmReset").click()
                else:
                    get("reset").click()
                expect(toggle).to_have_text(add)
                print(f"PASS C16–C18 {line} ({lang})",flush=True)


def verify_standalone(browser, url, screenshots):
    for lang in ("es", "en"):
        es = lang == "es"
        with browser.new_context(viewport={"width":390,"height":844},
                                 is_mobile=True,has_touch=True,ignore_https_errors=True) as context:
            seed_preferences(context,lang,"dark","blue")
            page = context.new_page()
            get = lambda ident: select(page,ident)
            start(page,url)
            page.locator('[data-line="standalone"]').click()
            expect(get("title")).to_have_text("Standalone · Solo empaque" if es else "Standalone · Pack Only")
            expect(get("subtitle")).to_have_text("Solo empaque" if es else "Pack Only")
            expect(get("productionCropChoices").locator("button")).to_have_count(6)
            expect(page.locator(".productionSeedChoices button")).to_have_count(2)
            expect(get("extraPanel")).to_be_hidden()
            expect(get("standaloneGuide")).to_be_visible()
            get("standaloneGuide").locator("summary").click()
            expect(get("guideContent")).to_contain_text("Ingresa los datos" if es else "Enter order details")
            breakdown = page.locator("#calc details:has(> #breakdown)")
            breakdown.locator("summary").click()
            expect(get("breakdown")).to_contain_text("Ingresa los datos" if es else "Enter order details")
            assert get("pcField").evaluate("el=>!!(el.compareDocumentPosition(document.querySelector('#ea')) & Node.DOCUMENT_POSITION_FOLLOWING)")
            expect(get("pc")).to_be_visible()
            page.locator('#productionPackUnits [data-unit="KG"]').click()
            expect(get("pc")).to_be_hidden()
            for ident,value in (("packSize","10"),("ea","2"),("productionRegular","5.5")):
                get(ident).fill(value)
            expect(get("productionOverpack")).to_have_value("")
            get("productionOverpack").fill("1")
            get("samplesToggle").click()
            page.locator("#sampleRows .sampleWeight").fill("0.2")
            page.locator(".l1Done").click()
            expect(get("samplesToggle")).to_have_text("Editar muestras" if es else "Edit samples")
            expect(page.locator('[data-tare-unit="LB"]')).to_have_attribute("aria-pressed","true")
            get("tare").fill("0.5")
            choose_tare_unit(page,"KG")
            expect(get("tare")).to_have_value("0.227")
            choose_tare_unit(page,"LB")
            expect(get("tare")).to_have_value("0.5")
            get("productionChemical").fill("1.8")
            expect(get("productionChemicalStatus")).to_be_visible()
            expect(get("fillKg")).to_have_text("10.282 KG")
            expect(get("secondKg")).to_have_text("10.509 KG")
            expect(get("totalKg")).to_have_text("27 KG")
            get("availableKg").fill("36.1")
            expect(get("packAll").locator(".qsPackAllEa")).to_have_text("2 EA")
            expect(get("packAll").locator(".qsPackAllStatus")).to_have_text("Semilla tratada" if es else "Treated seed")
            expect(get("packAllOutput")).to_contain_text("9.836 KG")
            expect(get("packAllOutput")).to_contain_text("20.564 KG")
            get("productionDetails").locator("summary").click()
            time_row(page,"run",0,"7:00 AM","9:00 AM","Manual")
            expect(get("productionNet")).to_have_text("1.75 HR")
            get("calcId").fill("ST-68-T")
            get("save").click()
            expect(get("savedList")).to_contain_text("ST-68-T")
            if screenshots and es:
                page.screenshot(path=screenshots/"build68-standalone-tratada-es.png",full_page=True,animations="disabled")

            get("productionChemical").fill("101")
            expect(get("totalKg")).to_have_text("—")
            choose_production_option(page,"condition","untreated")
            expect(get("productionChemical")).to_be_hidden()
            expect(get("fillKg")).to_have_text("10.100 KG")
            expect(get("totalKg")).to_have_text("26 KG")
            expect(get("packAll").locator(".qsPackAllEa")).to_have_text("3 EA")
            expect(get("packAll").locator(".qsPackAllStatus")).to_have_text("Semilla sin tratar" if es else "Untreated seed")
            expect(get("packAllOutput")).to_contain_text("0.100 KG")
            expect(get("guideContent")).not_to_contain_text("peso del químico" if es else "chemical weight",ignore_case=True)
            get("calcId").fill("ST-68-U")
            get("save").click()
            expect(get("savedList")).to_contain_text("ST-68-U")
            if screenshots and es:
                page.screenshot(path=screenshots/"build68-standalone-sin-tratar-es.png",full_page=True,animations="disabled")
            assert page.evaluate("document.documentElement.scrollWidth === innerWidth")

            page.reload()
            page.locator('[data-line="standalone"]').click()
            expect(get("condition")).to_have_value("untreated")
            expect(get("productionRegular")).to_have_value("5.5")
            get("savedList").locator("article").filter(has_text="ST-68-T").locator(".load").click()
            expect(get("productionChemical")).to_have_value("1.8")
            expect(get("tare")).to_have_value("0.5")
            expect(get("totalKg")).to_have_text("27 KG")
            expect(get("prod-run-0-finish")).to_have_value("9:00 AM")
            page.evaluate("""key=>{
                const records=JSON.parse(localStorage.getItem(key));
                const old={...records.find(row=>row.label==='ST-68-T'),id:'old-st',label:'ST-legacy',tareKg:0.25};
                for(const field of ['inputs','configuredChem','configuredOver','tareConversion','production'])delete old[field];
                localStorage.setItem(key,JSON.stringify([...records,old]));
            }""",SAVED)
            page.reload()
            page.locator('[data-line="standalone"]').click()
            get("savedList").locator("article").filter(has_text="ST-legacy").locator(".load").click()
            expect(get("tareUnit")).to_have_value("KG")
            expect(get("tare")).to_have_value("0.250")
            expect(get("secondKg")).to_have_text("10.532 KG")
            get("productionReset").click()
            get("qsConfirmReset").click()
            expect(get("tareUnit")).to_have_value("LB")
            expect(get("samplesToggle")).to_have_text("+ Agregar muestra" if es else "+ Add sample")
            expect(get("savedList")).to_contain_text("ST-legacy")

            fixed = ("Ejemplos: 1% maíz normal · 1.2% maíz shrunken · 0% sin tratar" if es else
                     "Examples: 1% normal corn · 1.2% shrunken corn · 0% untreated")
            for line in ("standalone","3","4","leg"):
                get("homeShortcut").click()
                page.locator(f'[data-line="{line}"]').click()
                if line in ("3","4"):
                    page.locator('[data-mode="pack"]').click()
                for crop,rate in ((("peas","0%"),("beans","0%")) if line=="4" else
                                  (("normalCorn","1%"),("shrunkenCorn","1.2%"),("other","0%"))):
                    choose_production_option(page,"crop",crop)
                    expect(get("productionChemicalRecommended")).to_contain_text(rate)
                    expect(get("productionChemicalExample")).to_have_text(
                        ("Ejemplos: 0% sin tratar" if es else "Examples: 0% untreated") if line=="4" else fixed)
            print(f"PASS Standalone packing and fixed C18 references ({lang})",flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium", default=which("chromium"),
                        help="Chromium executable (defaults to system Chromium or Playwright Chromium)")
    parser.add_argument("--screenshots", type=Path)
    parser.add_argument("--only", choices=("layout","persistence","smart","upgrade","checklist","formatting","line3","line3-lifecycle","line4","line4-lifecycle","leg","leg-lifecycle","disclosures","quick-seed","po-weight","samples-modes","standalone"))
    parser.add_argument("--upgrade-from", type=int, choices=[item[0] for item in UPGRADE_BASELINES],
                        help="Run just one source build with --only upgrade")
    parser.add_argument("--webkit",action="store_true",help="Run the checklist regression on Playwright WebKit")
    args = parser.parse_args()
    if args.upgrade_from is not None and args.only != "upgrade":
        parser.error("--upgrade-from requires --only upgrade")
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
                        if args.only in (None,"standalone"):
                            verify_standalone(browser, url, args.screenshots)
                        if args.only in (None,"samples-modes"):
                            verify_samples_and_chemical(browser, url, args.screenshots)
                        if args.only in (None,"quick-seed"):
                            verify_quick_seed_modes(browser, url, args.screenshots)
                        if args.only in (None,"po-weight"):
                            verify_po_weight(browser,url)
                        if args.only in (None,"disclosures"):
                            verify_calculation_disclosures(browser,url)
                        if args.only in (None,"layout"):
                            matrix(browser, url, args.screenshots)
                        if args.only in (None,"smart"):
                            smart_and_rich(browser,url,args.screenshots)
                        if args.only in (None,"upgrade"):
                            for baseline in UPGRADE_BASELINES:
                                if args.upgrade_from in (None, baseline[0]):
                                    verify_upgrade(browser, url, state, temp, *baseline)
                        if args.only in (None,"line3"):
                            verify_production_layout(browser,url,args.screenshots,"3")
                        if args.only in (None,"line3","line3-lifecycle"):
                            verify_line3_lifecycle(browser,url)
                        if args.only in (None,"line4"):
                            verify_production_layout(browser,url,args.screenshots,"4")
                        if args.only in (None,"line4","line4-lifecycle"):
                            verify_line4_lifecycle(browser,url)
                        if args.only in (None,"leg"):
                            verify_leg_layout(browser,url,args.screenshots)
                        if args.only in (None,"leg","leg-lifecycle"):
                            verify_leg_lifecycle(browser,url)
                        if args.only in (None,"checklist"):
                            verify_checklist(browser,url)
                        if args.only in (None,"formatting"):
                            verify_note_formatting(browser,url)
                if args.only in (None,"persistence"):
                    lifecycle(pw, args.chromium, url, args.screenshots)
            server.shutdown()
