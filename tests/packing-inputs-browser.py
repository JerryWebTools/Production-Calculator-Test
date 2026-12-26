"""C14/C15: chemical and tare controls on production orders in Chromium."""
import argparse
import math
from http.server import ThreadingHTTPServer
from pathlib import Path
from runpy import run_path
from shutil import which
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
suite = run_path(str(Path(__file__).with_name("production-details-browser.py")))


def verify(page, url, line, lang, screenshots):
    spanish = lang == "es"
    get = lambda ident: page.locator("#" + ident)
    choose = lambda field, value: suite["choose_production_option"](page, field, value)

    def open_line():
        page.locator(f'[data-line="{line}"]').click()
        if line != "leg":
            page.locator('#calc [data-mode="pack"]').click()

    suite["start"](page, url)
    open_line()
    if line != "4":
        choose("crop", "normalCorn")
    chemical, tare = get("productionChemical"), get("tare")
    lb = page.locator('[data-tare-unit="LB"]')
    kg = page.locator('[data-tare-unit="KG"]')
    recommendation = get("productionChemicalRecommended")
    status = get("productionChemicalStatus")
    recommended = "0" if line == "4" else "1"
    expect(chemical).to_be_editable()
    expect(chemical).to_have_value("")
    expect(recommendation).to_have_text(("Recomendado: " if spanish else "Recommended: ") + recommended + "%")
    expect(get("productionChemicalExample")).to_contain_text("1.2")
    expect(status).to_be_hidden()
    expect(lb).to_have_attribute("aria-pressed", "true")
    expect(get("productionTareExample")).to_contain_text("0.250 LB")

    page.locator('#productionPackUnits [data-unit="KG"]').click()
    get("packSize").fill("10")
    get("ea").fill("2")
    expect(get("fillKg")).to_have_text("10.100 KG" if line == "4" else "10.201 KG")
    chemical.fill("1.8")
    expect(status).to_have_text("Peso del químico personalizado" if spanish else "Custom chemical weight")
    expect(get("fillKg")).to_have_text("10.282 KG")
    get("availableKg").fill("37")
    expect(get("packAllOutput")).to_contain_text("30.845 KG")
    chemical.fill("101")
    expect(chemical).to_have_attribute("aria-invalid", "true")
    expect(get("totalKg")).to_have_text("—")
    chemical.fill("0")
    expect(get("fillKg")).to_have_text("10.100 KG")
    expect(status).to_be_visible(visible=line != "4")
    chemical.fill("1.8")

    tare.fill("0.5")
    expect(get("secondKg")).to_have_text("10.509 KG")
    assert abs(chemical.bounding_box()["y"] - tare.bounding_box()["y"]) <= 1
    if screenshots:
        tare.blur()
        page.locator(".productionPackingFields").screenshot(
            path=screenshots / f"{line}-{lang}-lb.png", animations="disabled")
    kg.click()
    expect(kg).to_have_attribute("aria-pressed", "true")
    expect(tare).to_have_value("0.227")
    expect(get("productionTareExample")).to_contain_text("0.100 KG")
    expect(get("secondKg")).to_have_text("10.509 KG")
    if screenshots:
        page.locator(".productionPackingFields").screenshot(
            path=screenshots / f"{line}-{lang}-kg.png", animations="disabled")
    lb.click()
    expect(tare).to_have_value("0.5")
    kg.click()

    get("calcId").fill("C14 C15 conversion")
    get("save").click()
    expect(get("savedList")).to_contain_text("C14 C15 conversion")
    record = page.evaluate("key=>JSON.parse(localStorage.getItem(key))[0]", suite["SAVED"])
    assert record["chem"] == 1.8
    assert record["configuredChem"] == float(recommended)
    assert record["inputs"]["productionChemical"] == "1.8"
    assert record["inputs"]["tareUnit"] == "KG"
    assert math.isclose(record["tareKg"], 0.5 / 2.2046, rel_tol=1e-12)
    page.reload()
    open_line()
    expect(chemical).to_have_value("1.8")
    expect(kg).to_have_attribute("aria-pressed", "true")
    expect(tare).to_have_value("0.227")
    get("savedList").locator(".load").click()
    expect(chemical).to_have_value("1.8")
    expect(recommendation).to_contain_text(recommended + "%")
    expect(status).to_be_visible()
    expect(kg).to_have_attribute("aria-pressed", "true")
    expect(get("secondKg")).to_have_text("10.509 KG")
    lb.click()
    expect(tare).to_have_value("0.5")

    if line == "leg":
        choose("condition", "untreated")
        expect(chemical).to_be_hidden()
        expect(tare).to_be_visible()
        expect(get("fillKg")).to_have_text("10.100 KG")
        choose("condition", "treated")
        expect(chemical).to_have_value("1.8")
        expect(get("fillKg")).to_have_text("10.282 KG")
    else:
        page.locator('#calc [data-mode="treat"]').click()
        expect(chemical).to_be_hidden()
        expect(tare).to_be_hidden()
        page.locator('#calc [data-mode="pack"]').click()
        expect(chemical).to_have_value("1.8")
        expect(tare).to_have_value("0.5")

    chemical.fill("")
    expect(status).to_be_hidden()
    expect(get("fillKg")).to_have_text("10.100 KG" if line == "4" else "10.201 KG")
    # A new tare entry replaces the conversion basis, even if it matches a displayed value.
    kg.click()
    tare.fill("0.25")
    lb.click()
    expect(tare).to_have_value("0.551")
    expect(get("secondKg")).to_have_text("10.350 KG" if line == "4" else "10.451 KG")
    kg.click()
    get("productionReset").click()
    get("qsConfirmReset").click()
    expect(lb).to_have_attribute("aria-pressed", "true")
    expect(tare).to_have_value("0")
    expect(chemical).to_have_value("")
    expect(status).to_be_hidden()
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth")

    # Reopen a record without per-order chemical or raw tare conversion metadata.
    record["label"] = "Original saved order"
    record.pop("configuredChem")
    record.pop("tareConversion")
    for key in ("productionChemical", "tare", "tareUnit"):
        record["inputs"].pop(key)
    page.evaluate("([key, record])=>localStorage.setItem(key, JSON.stringify([record]))", [suite["SAVED"], record])
    page.reload()
    open_line()
    get("savedList").locator(".load").click()
    expect(chemical).to_have_value("")
    expect(recommendation).to_contain_text("1.8%")
    expect(kg).to_have_attribute("aria-pressed", "true")
    expect(get("secondKg")).to_have_text("10.509 KG")


def verify_quick_seed(page, url, lang):
    spanish = lang == "es"
    get = lambda ident: page.locator("#" + ident)
    choose_operation = lambda mode: page.locator(f'[data-qs-operation="{mode}"]').click()
    lb = page.locator('[data-qs-tare-unit="LB"]')
    kg = page.locator('[data-qs-tare-unit="KG"]')
    chemical, tare = get("qsChem"), get("qsTare")
    recommendation, custom = get("qsChemRecommended"), get("qsChemStatus")
    gross = get("qsGrossKg")
    expected_gross = "10.227 KG"
    orders_key = "production-calculator-quick-seed-saved-orders-v1"

    def enter(field, value):
        field.focus()
        field.fill(value)
        expect(field).to_have_value(value)

    suite["start"](page, url)
    get("quickSeedHome").click()
    expect(lb).to_have_attribute("aria-pressed", "true")
    expect(get("qsTareHelp")).to_have_text("Ejemplo: 0.250 LB" if spanish else "Example: 0.250 LB")
    expect(chemical).to_be_editable()
    expect(recommendation).to_contain_text("1%")
    expect(get("qsChemHelp")).to_contain_text("1.2%")
    expect(custom).to_be_hidden()
    page.locator('[data-qs-unit="KG"]').click()
    for field, value in (("qsSize", "10.0006"), ("qsEa", "2"), ("qsOver", "0"), ("qsSamples", "0")):
        enter(get(field), value)
    expect(get("qsTotalKg")).to_have_text("—")
    enter(chemical, "1")
    expect(custom).to_be_hidden()
    enter(chemical, "1.8")
    expect(custom).to_have_text("Peso del químico personalizado" if spanish else "Custom chemical weight")
    expect(get("qsFillKg")).to_have_text("10.181 KG")
    enter(chemical, "101")
    expect(chemical).to_have_attribute("aria-invalid", "true")
    expect(get("qsTotalKg")).to_have_text("—")
    enter(chemical, "0")
    enter(tare, "0.5")
    expect(gross).to_have_text(expected_gross)
    kg.click()
    expect(kg).to_have_attribute("aria-pressed", "true")
    expect(tare).to_have_value("0.227")
    expect(get("qsTareHelp")).to_have_text("Ejemplo: 0.100 KG" if spanish else "Example: 0.100 KG")
    # Using the rounded input as the weight here would display 10.228 KG.
    expect(gross).to_have_text(expected_gross)
    expect(get("qsTareRounding")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
    get("qsOrderName").fill("Converted Quick Seed tare")
    get("qsSaveOrder").click()
    expect(get("qsSavedOrders")).to_contain_text("Converted Quick Seed tare")

    page.reload()
    get("quickSeedHome").click()
    expect(kg).to_have_attribute("aria-pressed", "true")
    expect(gross).to_have_text(expected_gross)
    enter(tare, "0.4")
    enter(chemical, "1.8")
    get("qsSavedOrders").get_by_role("button", name="Abrir" if spanish else "Open").click()
    expect(chemical).to_have_value("0")
    expect(custom).to_be_visible()
    expect(tare).to_have_value("0.227")
    expect(gross).to_have_text(expected_gross)
    lb.click()
    expect(tare).to_have_value("0.5")
    expect(gross).to_have_text(expected_gross)
    choose_operation("pack")
    expect(recommendation).to_contain_text("0%")
    expect(custom).to_be_hidden()
    expect(gross).to_have_text(expected_gross)
    enter(chemical, "101")
    enter(tare, "invalid")
    choose_operation("treat")
    expect(chemical).to_be_hidden()
    expect(tare).to_be_hidden()
    expect(get("qsTotalKg")).to_have_text("21 KG")
    choose_operation("both")
    expect(chemical).to_have_value("101")
    expect(tare).to_have_value("invalid")
    expect(get("qsTotalKg")).to_have_text("—")
    kg.click()
    get("qsReset").click()
    get("qsConfirmReset").click()
    expect(lb).to_have_attribute("aria-pressed", "true")
    expect(tare).to_have_value("")
    expect(chemical).to_have_value("")

    # Pre-C15 saved Quick Seed orders stored tare in KG without a unit field.
    page.evaluate("""key => {
        const [order] = JSON.parse(localStorage.getItem(key));
        delete order.tareUnit;
        delete order.tareBasis;
        order.fields.qsTare = '0.250';
        localStorage.setItem(key, JSON.stringify([order]));
    }""", orders_key)
    page.reload()
    get("quickSeedHome").click()
    get("qsSavedOrders").get_by_role("button", name="Abrir" if spanish else "Open").click()
    expect(kg).to_have_attribute("aria-pressed", "true")
    expect(tare).to_have_value("0.250")
    expect(gross).to_have_text("10.251 KG")
    lb.click()
    expect(tare).to_have_value("0.551")
    expect(gross).to_have_text("10.251 KG")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--screenshots", type=Path)
    parser.add_argument("--chromium", default=which("chromium"))
    parser.add_argument("--quick-seed", action="store_true")
    args = parser.parse_args()
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)
    server_class = suite["Quiet"]
    server_class.state = {"root": ROOT, "offline": False}
    with ThreadingHTTPServer(("127.0.0.1", 0), server_class) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{server.server_port}/"
        try:
            with sync_playwright() as driver, driver.chromium.launch(executable_path=args.chromium) as browser:
                profiles = (("es", "dark", "blue", 390), ("en", "light", "yellow", 1280))
                if args.quick_seed:
                    profiles += (("es", "dark", "blue", 320),)
                for lang, theme, accent, width in profiles:
                    for line in (("Quick Seed",) if args.quick_seed else ("3", "4", "leg")):
                        with browser.new_context(viewport={"width": width, "height": 900}) as context:
                            suite["seed_preferences"](context, lang, theme, accent)
                            page = context.new_page()
                            errors = []
                            page.on("pageerror", lambda error: errors.append(str(error)))
                            if args.quick_seed:
                                verify_quick_seed(page, url, lang)
                            else:
                                verify(page, url, line, lang, args.screenshots)
                            assert not errors, errors
                            print(f"PASS C14/C15 {line} {lang} {width}px", flush=True)
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
