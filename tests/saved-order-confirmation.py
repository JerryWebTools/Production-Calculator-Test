"""Exercise the shared Saved Orders confirmation in the actual app."""

import argparse
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
LINE_ORDERS = "production-calculator-v22-saved"
QUICK_ORDERS = "production-calculator-quick-seed-saved-orders-v1"
LINE_DRAFT = "production-calculator-line1-draft"
QUICK_DRAFT = "production-calculator-quick-seed-draft-v1"
PREFERENCES = "production-calculator-v23-preferences"
STORAGE_KEYS = [LINE_ORDERS, QUICK_ORDERS, LINE_DRAFT, QUICK_DRAFT, PREFERENCES]
KEEP = "PO 53001 - Keep"
REMOVE = "PO 53002 - Delete"
COPY = {
    "en": (
        "Delete saved order?",
        "This order will be permanently deleted. This action cannot be undone.",
        "Cancel",
        "Delete Order",
    ),
    "es": (
        "¿Eliminar orden guardada?",
        "Esta orden se eliminará permanentemente. Esta acción no se puede deshacer.",
        "Cancelar",
        "Eliminar orden",
    ),
}


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def snapshot(page):
    return page.evaluate(
        "keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)]))",
        STORAGE_KEYS,
    )


def fill(page, fields):
    for selector, value in fields.items():
        page.locator(selector).fill(value)


def exercise_calculator(page, quick, language, screenshots, viewport_name):
    if quick:
        home_button = "#quickSeedHome"
        size_input, name_input, save_button = "#qsSize", "#qsOrderName", "#qsSaveOrder"
        rows, delete_button = "#qsSavedOrders .qsSavedItem", ".qsDeleteOrder"
        order_key, name_key = QUICK_ORDERS, "name"
        fields = {"#qsSize": "10", "#qsEa": "2", "#qsOver": "0", "#qsSamples": "0", "#qsChem": "0"}
        unit_button = '[data-qs-unit="KG"]'
    else:
        home_button = '[data-line="1"]'
        size_input, name_input, save_button = "#packSize", "#calcId", "#save"
        rows, delete_button = "#savedList .qsSavedItem", ".delete"
        order_key, name_key = LINE_ORDERS, "label"
        fields = {"#packSize": "10", "#ea": "2", "#l1OverCustom": "0", "#l1Regular": "0"}
        unit_button = '[data-l1-unit="KG"]'

    page.locator(home_button).click()
    page.locator(unit_button).click()
    fill(page, fields)
    saved_rows = page.locator(rows)
    for name in (KEEP, REMOVE):
        page.locator(name_input).fill(name)
        page.locator(save_button).click()
        expect(saved_rows.filter(has_text=name)).to_be_visible()

    # A different, unsaved value catches unexpected resets or loading the deleted order.
    fields[size_input] = "17.25"
    page.locator(size_input).focus()
    page.locator(size_input).fill(fields[size_input])
    expect(page.locator(size_input)).to_have_value(fields[size_input])
    before = snapshot(page)
    selected = saved_rows.filter(has_text=REMOVE)
    trigger = selected.locator(delete_button)
    title, warning, cancel, confirm = COPY[language]
    dialog = page.get_by_role("dialog", name=title, exact=True)
    cancel_button = dialog.get_by_role("button", name=cancel, exact=True)
    confirm_button = dialog.get_by_role("button", name=confirm, exact=True)

    trigger.click()
    expect(dialog).to_be_visible()
    expect(dialog).to_have_attribute("aria-describedby", "qsSavedConfirmText")
    expect(dialog.locator("#qsSavedConfirmName")).to_have_text(REMOVE)
    expect(dialog.locator("#qsSavedConfirmText")).to_have_text(warning)
    expect(dialog.locator(".qsSavedWarning")).to_be_visible()
    expect(cancel_button).to_be_focused()
    appearance = dialog.evaluate("""element => [
        ...[element, ...element.querySelectorAll('h2, .qsSavedWarning, button')].map(child => {
            const style = getComputedStyle(child);
            return [style.backgroundColor, style.color, style.borderColor, style.borderRadius];
        }),
        getComputedStyle(element, '::backdrop').backgroundColor,
    ]""")

    if screenshots and not quick and (viewport_name, language) in {("desktop", "en"), ("mobile", "es")}:
        page.screenshot(path=screenshots / f"line-1-delete-{viewport_name}-{language}.png")

    cancel_button.click()
    expect(dialog).to_be_hidden()
    expect(trigger).to_be_focused()
    expect(selected).to_be_visible()
    assert snapshot(page) == before, "Cancel changed saved orders, a draft, or preferences"

    trigger.click()
    expect(dialog).to_be_visible()
    page.keyboard.press("Escape")
    expect(dialog).to_be_hidden()
    expect(selected).to_be_visible()
    assert snapshot(page) == before, "Escape changed saved orders, a draft, or preferences"

    trigger.click()
    expect(dialog).to_be_visible()
    confirm_button.click()
    expect(dialog).to_be_hidden()
    expect(selected).to_have_count(0)
    expect(saved_rows.filter(has_text=KEEP)).to_be_visible()

    after = snapshot(page)
    expected_orders = [record for record in json.loads(before[order_key]) if record[name_key] != REMOVE]
    assert json.loads(after[order_key]) == expected_orders, "Confirm must remove only the selected order"
    for key in STORAGE_KEYS:
        if key != order_key:
            assert after[key] == before[key], f"Confirm changed unrelated storage: {key}"
    for selector, value in fields.items():
        expect(page.locator(selector)).to_have_value(value)

    page.reload()
    expect(page.locator("html")).to_have_attribute("lang", language)
    page.locator(home_button).click()
    expect(selected).to_have_count(0)
    expect(saved_rows.filter(has_text=KEEP)).to_be_visible()
    for selector, value in fields.items():
        expect(page.locator(selector)).to_have_value(value)
    assert snapshot(page) == after, "Reload changed orders, a draft, or preferences"

    page.reload()
    return appearance


def assert_line1_saved_layout(page, rows):
    assert page.evaluate(
        "document.documentElement.scrollWidth === document.documentElement.clientWidth"
    ), "Saved Orders caused horizontal page overflow"
    assert rows.evaluate_all("""rows => rows.every(row => {
        const bounds = row.getBoundingClientRect();
        const info = row.querySelector('.qsSavedInfo');
        const buttons = Array.from(row.querySelectorAll('.qsSavedActions button'));
        return info.scrollWidth <= info.clientWidth && buttons.length === 2 && buttons.every(button => {
            const rect = button.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0 && rect.left >= bounds.left && rect.right <= bounds.right;
        });
    })"""), "The saved name or Open and Delete actions extend outside their row"


def exercise_line1_saved_layout(page, language):
    home_button = page.locator('[data-line="1"]')
    home_button.click()
    page.locator('[data-l1-unit="KG"]').click()
    fill(page, {"#ea": "2", "#l1OverCustom": "0", "#l1Regular": "0"})
    name_input = page.locator("#calcId")
    expect(name_input).to_have_attribute("maxlength", "50")
    expect(name_input).to_have_attribute(
        "placeholder", "Orden (opcional)" if language == "es" else "Calculation ID (optional)"
    )
    assert name_input.evaluate("""input => {
        const style = getComputedStyle(input);
        const canvas = document.createElement('canvas').getContext('2d');
        canvas.font = getComputedStyle(input, '::placeholder').font || style.font;
        const contentWidth = input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        return canvas.measureText(input.placeholder).width <= contentWidth;
    }"""), "The Saved Orders placeholder is clipped"

    names = (KEEP, "PO " + "AB " * 15 + "12", "PO-" + "1234567890" * 4 + "1234567")
    assert len(names[1]) == len(names[2]) == 50
    rows = page.locator("#savedList .qsSavedItem")
    for size, name in enumerate(names, start=10):
        fill(page, {"#packSize": str(size), "#calcId": name, "#availableKg": f"{size}.125", "#l1OverCustom": "0.75"})
        page.locator("#save").click()
        expect(rows.filter(has_text=name).locator("strong")).to_have_text(name)

    assert_line1_saved_layout(page, rows)
    for size, name in enumerate(names, start=10):
        row = rows.filter(has_text=name)
        row.locator(".load").click()
        expect(page.locator("#packSize")).to_have_value(str(size))
        expect(name_input).to_have_value(name)
        expect(page.locator("#availableKg")).to_have_value(f"{size}.125")
        expect(page.locator("#l1OverCustom")).to_have_value("0.75")

    # Match IDs case-insensitively, but never replace without confirmation.
    before_replace = snapshot(page)[LINE_ORDERS]
    name_input.fill(names[-1].lower())
    page.locator("#save").click()
    replace = page.locator("#qsSavedConfirm")
    expect(replace).to_have_attribute("data-action", "replace")
    page.locator("#qsSavedConfirmCancel").click()
    assert snapshot(page)[LINE_ORDERS] == before_replace
    name_input.fill(names[-1])
    page.locator("#availableKg").fill("55.125")
    page.locator("#save").click()
    page.locator("#qsSavedConfirmAccept").click()
    expect(replace).to_be_hidden()
    expect(rows).to_have_count(3)
    rows.filter(has_text=names[-1]).locator(".load").click()
    expect(page.locator("#availableKg")).to_have_value("55.125")

    row = rows.filter(has_text=names[-1])
    delete = row.locator(".delete")
    row.locator(".load").focus()
    page.keyboard.press("Tab")
    expect(delete).to_be_focused()
    title, _, cancel, confirm = COPY[language]
    dialog = page.get_by_role("dialog", name=title, exact=True)
    before = snapshot(page)
    page.keyboard.press("Enter")
    expect(dialog.locator("#qsSavedConfirmName")).to_have_text(names[-1])
    dialog.get_by_role("button", name=cancel, exact=True).click()
    expect(delete).to_be_focused()
    assert snapshot(page) == before

    delete.click()
    dialog.get_by_role("button", name=confirm, exact=True).click()
    expect(row).to_have_count(0)
    expect(rows).to_have_count(2)
    expect(page.locator("#packSize")).to_have_value("12")
    page.reload()
    home_button.click()
    expect(rows.locator("strong")).to_have_text([names[1], names[0]])
    assert_line1_saved_layout(page, rows)

    # A pre-Build 55 record has no input snapshot. Loading it must clear
    # inventory left in the active draft and retain the record's calculation.
    page.evaluate("""([key, name]) => {
        const orders = JSON.parse(localStorage.getItem(key));
        delete orders.find(order => order.label === name).inputs;
        localStorage.setItem(key, JSON.stringify(orders));
    }""", [LINE_ORDERS, names[0]])
    page.reload()
    home_button.click()
    rows.filter(has_text=names[0]).locator(".load").click()
    expect(page.locator("#availableKg")).to_have_value("")
    expect(page.locator("#packSize")).to_have_value("10")
    name_input.fill("")
    page.locator("#save").click()
    expect(rows.locator("strong").first).to_have_text("Cálculo 3" if language == "es" else "Calculation 3")



def exercise_line1_reference_panel(page, screenshots):
    page.locator('[data-line="1"]').click()
    panel = page.locator("#calc .qsSavedPanel")
    root = page.locator("#calc")
    expect(root.get_by_role("group", name="Tipo de semilla")).to_be_visible()
    expect(root.get_by_role("group", name="Seleccionar unidad")).to_be_visible()
    expect(panel.get_by_role("heading", name="Órdenes guardadas")).to_be_visible()
    expect(panel.locator("#savedCount")).to_have_text("0 órdenes")
    expect(panel.get_by_label("Nombre o número de orden (opcional)")).to_be_visible()
    expect(panel.locator("#savedList")).to_have_text("Todavía no hay órdenes guardadas.")
    assert panel.locator(".qsSaveRow").evaluate("""row => {
        const name = row.querySelector('input').getBoundingClientRect();
        const save = row.querySelector('button').getBoundingClientRect();
        return name.top === save.top && name.bottom === save.bottom;
    }"""), "Name input and Save button should be aligned"
    expect(page.locator("#saved")).to_be_hidden()
    if screenshots:
        panel.screenshot(path=screenshots / "line-1-empty-orders-es-dark-blue.png")

    fill(page, {"#packSize": "10", "#pc": "2500", "#ea": "2"})
    assert page.locator("#pc").evaluate("""el =>
        Boolean(el.compareDocumentPosition(document.querySelector('#ea')) &
            Node.DOCUMENT_POSITION_FOLLOWING)""")
    page.locator('[data-l1-unit="KG"]').click()
    expect(page.locator("#pc")).to_be_hidden()
    expect(page.locator("#totalKg")).to_have_text("26 KG")
    page.locator("details:has(> #breakdown) summary").click()
    expect(page.locator("#breakdown")).not_to_contain_text("Conteo de semillas (PC)")
    expect(page.locator("#bagResults")).to_be_hidden()

    page.locator("#samplesToggle").click()
    row = page.locator("#sampleRows .sample-row").first
    row.locator(".sampleUnit").select_option("KS")
    row.locator(".sampleWeight").fill("2")
    expect(page.locator("#pc")).to_be_visible()
    expect(page.locator("#pc")).to_have_value("2500")
    expect(page.locator("#breakdown")).to_contain_text("Conteo de semillas (PC)")
    row.locator(".sampleUnit").select_option("KG")
    row.locator(".sampleWeight").fill("0.5")
    row.locator(".sampleQty").fill("2")
    expect(page.locator("#pc")).to_be_hidden()
    expect(page.locator("#totalKg")).to_have_text("27 KG")
    expect(page.locator("#productionDetails")).to_be_visible()
    page.locator("#availableKg").fill("40")
    expect(page.locator("#packAllOutput")).to_contain_text("3 EA")
    fill(page, {"#calcId": "PO-10264"})
    page.locator("#save").click()
    expect(panel.locator("#savedCount")).to_have_text("1 orden")
    expect(panel.get_by_role("button", name="Abrir")).to_be_visible()
    if screenshots:
        panel.screenshot(path=screenshots / "line-1-saved-orders-es-dark-blue.png")
        page.locator("details:has(> #breakdown) summary").click()
        page.evaluate("window.scrollTo({top:0,behavior:'instant'})")
        page.screenshot(path=screenshots / "line-1-order-es-dark-blue.png",
                        full_page=True, animations="disabled")

    page.locator("#homeShortcut").click()
    page.locator('[data-line="3"]').click()
    page.locator('[data-mode="treat"]').click()
    expect(page.locator("#calc.line3Layout .qsSavedPanel #savedList")).to_be_visible()
    page.locator("#homeShortcut").click()
    page.locator('[data-line="1"]').click()
    expect(panel.locator("#savedList strong")).to_have_text("PO-10264")
    expect(panel.locator("#savedCount")).to_have_text("1 orden")
    print("PASS Line 1 unified Saved Orders, conditional PC, samples and Pack All · 390px es dark/blue",
          flush=True)


def run(browser, url, screenshots):
    viewports = {
        "desktop": {"viewport": {"width": 1280, "height": 900}},
        "mobile": {"viewport": {"width": 390, "height": 844}, "is_mobile": True, "has_touch": True},
    }
    for name, options in viewports.items():
        theme, accent = ("dark", "blue") if name == "desktop" else ("light", "yellow")
        for language in COPY:
            # An existing production order in the shared store must survive Line 1 deletion.
            unrelated = {"id": "existing-line-3-order", "line": "3", "label": "Existing Line 3 order"}
            storage_state = {
                "cookies": [],
                "origins": [{
                    "origin": url,
                    "localStorage": [{"name": LINE_ORDERS, "value": json.dumps([unrelated])}],
                }],
            }
            context = browser.new_context(**options, service_workers="block", storage_state=storage_state)
            try:
                page = context.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(url)
                page.locator("#whatsNewClose").click()
                page.locator("#settingsBtn").click()
                page.locator("#prefLanguage").select_option(language)
                page.locator(f'[data-theme-choice="{theme}"]').click()
                page.locator(f'[data-color-choice="{accent}"]').click()
                page.locator("#prefsBack").click()

                quick_style = exercise_calculator(page, True, language, screenshots, name)
                line_style = exercise_calculator(page, False, language, screenshots, name)
                assert quick_style == line_style, "Line 1 differs from Quick Seed confirmation styling"
                assert not errors, errors
                print(f"PASS {name} {language} ({theme}/{accent}): Quick Seed and Line 1", flush=True)
            finally:
                context.close()

    for language in COPY:
        with browser.new_context(
            viewport={"width": 320, "height": 720},
            is_mobile=True, has_touch=True, service_workers="block",
        ) as context:
            page = context.new_page()
            page.goto(url)
            page.locator("#whatsNewClose").click()
            page.locator("#settingsBtn").click()
            page.locator("#prefLanguage").select_option(language)
            page.locator("#prefsBack").click()
            exercise_line1_saved_layout(page, language)
            print(f"PASS 320px {language}: Line 1 Saved Orders layout", flush=True)

    with browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True,
                             has_touch=True, service_workers="block") as context:
        page = context.new_page()
        page.goto(url)
        page.locator("#whatsNewClose").click()
        page.locator("#settingsBtn").click()
        page.locator("#prefLanguage").select_option("es")
        page.locator('[data-theme-choice="dark"]').click()
        page.locator('[data-color-choice="blue"]').click()
        page.locator("#prefsBack").click()
        exercise_line1_reference_panel(page, screenshots)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium", default=which("chromium"), help="Path to Chromium")
    parser.add_argument("--screenshots", type=Path, help="Optional directory for review screenshots")
    args = parser.parse_args()
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)

    handler = partial(QuietHandler, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(executable_path=args.chromium)
                print(f"Chromium {browser.version}", flush=True)
                run(browser, f"http://127.0.0.1:{server.server_port}", args.screenshots)
                browser.close()
        finally:
            server.shutdown()
            thread.join()


if __name__ == "__main__":
    main()
