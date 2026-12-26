"""Compare equivalent calculator flows in Chromium using the same order."""
import argparse
from decimal import Decimal, ROUND_CEILING
from http.server import ThreadingHTTPServer
from pathlib import Path
from runpy import run_path
from shutil import which
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
shared = run_path(str(Path(__file__).with_name("production-details-browser.py")))
Quiet = shared["Quiet"]
seed_preferences = shared["seed_preferences"]
start = shared["start"]
choose = shared["choose_production_option"]

FLOWS = (
    ("quick-treat", "quick", "treat"), ("line1", "1", "treat"),
    ("line3-treat", "3", "treat"), ("line4-treat", "4", "treat"),
    ("quick-both", "quick", "both"), ("line3-pack", "3", "pack"),
    ("line4-pack", "4", "pack"), ("quick-pack", "quick", "pack"),
    ("leg-untreated", "leg", "untreated"), ("leg-treated", "leg", "treated"),
)


def exercise(page, url, line, mode, lang):
    es = lang == "es"
    start(page, url)
    quick = line == "quick"
    packing = mode != "treat"
    get = lambda name: page.locator("#" + name)
    if quick:
        get("quickSeedHome").click()
        page.locator(f'[data-qs-operation="{mode}"]').click()
        page.locator('[data-qs-unit="KS"]').click()
        fields = {"qsSize": "25", "qsPc": "2500", "qsEa": "2", "qsOver": "1", "qsSamples": "5"}
        if packing:
            fields.update(qsChem="1" if mode == "both" else "0", qsTare="0.25")
        guide, breakdown = get("qsGuideDetails"), get("qsBreakdownDetails")
        total, pounds = get("qsTotalKg"), get("qsTotalLb")
        pack = page.locator("#quickSeed .qsPackAllPanel")
        available = get("qsAvailable")
        expect(get("qsTareField")).to_be_visible() if packing else expect(get("qsTareField")).to_be_hidden()
    else:
        page.locator(f'[data-line="{line}"]').click()
        if line in ("3", "4"):
            page.locator(f'#calc [data-mode="{mode}"]').click()
            if packing:
                choose(page, "crop", "normalCorn" if line == "3" else "peas")
                expect(get("extra")).to_have_value("0")
        if line == "leg":
            choose(page, "condition", mode)
            choose(page, "crop", "normalCorn" if mode == "treated" else "peas")
        unit = '[data-l1-unit="KS"]' if line == "1" else '#productionPackUnits [data-unit="KS"]'
        page.locator(unit).click()
        fields = {"packSize": "25", "pc": "2500", "ea": "2"}
        if packing:
            shared["choose_tare_unit"](page, "KG")
            fields["tare"] = "0.25"
        guide, breakdown = get("standaloneGuide"), page.locator("#calc details:has(> #breakdown)")
        total, pounds = get("totalKg"), get("totalLb")
        pack, available = get("packAll"), get("availableKg")
        expect(get("tareField")).to_be_visible() if packing else expect(get("tareField")).to_be_hidden()
    for field, value in fields.items():
        get(field).fill(value)

    factor = Decimal("2.2046")
    material = Decimal("10") / factor * Decimal("1.01")
    if line == "leg" and mode == "treated":
        material *= Decimal("1.01")
    expected_kg = (material * 2 + 5).to_integral_value(rounding=ROUND_CEILING)
    expect(total).to_have_text(f"{expected_kg} KG")
    expect(pounds).to_have_text(f"{expected_kg * factor:.2f} LB")

    if quick:
        expect(get("qsSeedWithOverCard")).to_be_visible(visible=not packing)
        expect(get("qsFillCard")).to_be_visible(visible=packing)
        expect(get("qsGrossCard")).to_be_visible(visible=packing)
    elif line != "1":
        expect(get("productionOverpack")).to_be_editable(editable=line != "3")
        expect(get("productionOverpack")).to_have_css("background-color", "rgb(11, 23, 42)")
        expect(get("productionCropChoices")).to_be_visible(visible=packing)
        expect(get("crop")).to_be_hidden()
        if line == "leg":
            expect(page.locator(f'#productionConditionChoices [data-choice="{mode}"]')).to_have_attribute("aria-pressed", "true")
        expect(get("productionChemicalField")).to_be_visible(visible=mode in ("pack", "treated"))
        expect(get("bagResults")).to_be_visible()
        expect(get("secondBag")).to_be_visible(visible=packing)
        if packing and line in ("3", "4"):
            assert get("extraPanel").evaluate("el=>el.previousElementSibling.classList.contains('productionTotalCard')")
            get("extraPlus").click()
            expect(total).to_have_text(f"{(material * 3 + 5).to_integral_value(rounding=ROUND_CEILING)} KG")
            get("extraMinus").click()
            expect(total).to_have_text(f"{expected_kg} KG")
        if packing:
            get("tare").fill("0")
            expect(get("secondBag")).to_be_hidden()
            get("tare").fill("0.25")
        get("samplesToggle").click()
        assert get("samplesBody").evaluate("el=>el.parentElement.previousElementSibling.classList.contains('productionSampleControls')")
        row = page.locator("#sampleRows .sample-row").first
        row.locator(".sampleWeight").fill("0.5")
        guide.locator("summary").click()
        expect(guide).to_contain_text("1 muestra =" if es else "1 sample =")
        guide.locator("summary").click()
        row.locator(".removeSample").click()
        get("samplesToggle").click()

    for panel in (guide, breakdown):
        panel.locator("summary").click()
        expect(panel.locator("summary .qsInfoIcon")).to_be_visible()
    expect(guide.locator(".guideMath").first).to_contain_text("÷ 2.2046")
    expect(guide.locator(".guideFinal")).to_contain_text(f"{expected_kg} KG")
    expect(guide.locator(".guideIntro")).to_contain_text("(algunos números" if es else "(some numbers")
    expect(guide.locator(".guideStepTitle").filter(
        has_text="peso bruto de la bolsa" if es else "gross bag weight")).to_have_count(int(packing))
    breakdown_titles = breakdown.locator("h3").all_text_contents()
    assert len(breakdown_titles) == 4
    assert breakdown_titles[0] == ("Detalles de la orden" if es else "Order Details")
    if not packing:
        expect(guide).not_to_contain_text("peso del químico" if es else "chemical weight")
        expect(breakdown).not_to_contain_text("tara" if es else "tare", ignore_case=True)
    available.fill("20")
    available.blur()
    expect(pack.locator(".qsPackAllEa")).to_have_text("3 EA")
    expect(pack.locator(".packFormula")).to_contain_text("Fórmula de cálculo" if es else "Calculation Formula")
    expect(pack.locator(".qsPackAllMini").filter(
        has_text="Semilla restante" if es else "Remaining Seed")).to_contain_text(f"{20 - 5 - material * 3:.3f} KG")
    if not packing:
        expect(pack.locator(".qsPackAllHero .qsPackAllStatus")).to_have_text("Semilla antes del químico" if es else "Seed before chemical")
    fill_card = pack.locator(".qsPackAllMini").filter(
        has=page.get_by_text("Peso total de llenado" if es else "Total Fill Weight", exact=True))
    used_card = pack.locator(".qsPackAllMini").filter(
        has=page.get_by_text("Semilla utilizada en bolsas" if es else "Seed Used for Bags", exact=True))
    added_chemical = (quick and mode == "both") or (line == "3" and mode == "pack")
    expect(fill_card).to_be_visible(visible=packing)
    expect(used_card).to_be_visible(visible=not packing or added_chemical)
    if packing:
        fill = material * 3 * (Decimal("1.01") if added_chemical else 1)
        expect(fill_card.locator("strong")).to_have_text(f"{fill:.3f} KG")
    expect(pack).to_contain_text("Bolsa adicional posible" if es else "Extra bag possible")
    if not quick:
        get("productionDetails").locator("summary").click()
        expect(get("productionDetails")).to_contain_text("Tiempo de línea detenida" if es else "Downtime")
        get("productionDetails").locator("summary").click()
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
    titles = guide.locator(".guideStepTitle strong").all_text_contents()
    signature = guide.locator(".guideStep").first.evaluate(
        """el => ['padding','borderRadius','backgroundColor'].map(k => getComputedStyle(el)[k])"""
    )
    if not quick and line != "1":
        assert pounds.evaluate("el => el.getBoundingClientRect().top") > total.evaluate(
            "el => el.getBoundingClientRect().top")
    return titles, signature, guide, pack


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--screenshots", type=Path)
    parser.add_argument("--chromium", default=which("chromium"))
    args = parser.parse_args()
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)
    Quiet.state = {"root": ROOT, "offline": False}
    with ThreadingHTTPServer(("127.0.0.1", 0), Quiet) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{server.server_port}/"
        try:
            with sync_playwright() as driver, driver.chromium.launch(executable_path=args.chromium) as browser:
                for lang, theme, width, accent in (("es", "dark", 390, "blue"), ("en", "light", 1280, "yellow")):
                    profiles = {}
                    for name, line, mode in FLOWS:
                        with browser.new_context(viewport={"width": width, "height": 844}) as context:
                            seed_preferences(context, lang, theme, accent)
                            page = context.new_page()
                            titles, style, guide, pack = exercise(page, url, line, mode, lang)
                            profiles[name] = (titles, style)
                            if args.screenshots and lang == "es":
                                results = page.locator("#quickSeed .qsResultPanel" if line == "quick" else "#calc .result")
                                results.screenshot(path=args.screenshots / f"{name}-results.png", animations="disabled")
                                if line != "quick":
                                    get_order = page.locator("#calc > div").first
                                    if line != "1":
                                        page.locator("#samplesToggle").click()
                                    get_order.screenshot(path=args.screenshots / f"{name}-order.png", animations="disabled")
                                if pack is not None:
                                    pack.screenshot(path=args.screenshots / f"{name}-pack-all.png", animations="disabled")
                    for name in ("quick-treat", "line3-treat", "line4-treat"):
                        assert profiles[name] == profiles["line1"], (name, profiles[name], profiles["line1"])
                    for name in ("line3-pack", "line4-pack", "quick-pack"):
                        assert profiles[name] == profiles["quick-both"], (name, profiles[name], profiles["quick-both"])
                    assert all(style == profiles["line1"][1] for _, style in profiles.values())
                    print(f"PASS {len(profiles)} equivalent flows · {lang} / {theme} / {width}px / {accent}", flush=True)
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
