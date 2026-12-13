"""Exercise Build 56 on loopback with Playwright and Chromium."""
import argparse
import json
from datetime import datetime
from functools import partial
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
BASE = "production-calculator-v25-test-build-56-line1-v1"


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def select(page, ident):
    return page.locator("#" + ident)


def start(page, url):
    page.goto(url)
    release = select(page, "whatsNewClose")
    if release.is_visible():
        expect(select(page, "whatsNewTitle")).to_contain_text("Build 56")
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
        assert page.evaluate("document.body.clientHeight + 44 <= window.innerHeight")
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
            expect(notes.locator("textarea")).to_be_focused()
            notes.locator("textarea").fill("Home test note")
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
            notes.locator("textarea").fill("Line context test note")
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
            notes.locator("textarea").fill("<b>Edited offline</b>")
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


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium", default="/usr/bin/chromium")
    parser.add_argument("--screenshots", type=Path)
    parser.add_argument("--only", choices=("layout","persistence"))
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
        with ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=ROOT)) as server:
            server.socket = tls.wrap_socket(server.socket, server_side=True)
            Thread(target=server.serve_forever, daemon=True).start()
            url = f"https://127.0.0.1:{server.server_port}/"
            with sync_playwright() as pw:
                if args.only != "persistence":
                    with pw.chromium.launch(executable_path=args.chromium) as browser:
                        matrix(browser, url, args.screenshots)
                if args.only != "layout":
                    lifecycle(pw, args.chromium, url, args.screenshots)
            server.shutdown()
