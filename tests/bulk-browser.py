"""Build 69 Bulk Line rendered workflow and review captures."""
import argparse
from http.server import ThreadingHTTPServer
from pathlib import Path
from runpy import run_path
from shutil import which
from ssl import PROTOCOL_TLS_SERVER, SSLContext
from subprocess import run
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import expect, sync_playwright

suite = run_path(str(Path(__file__).with_name("production-details-browser.py")))


def verify(page, url, language, screenshots):
    spanish = language == "es"
    get = lambda ident: page.locator("#" + ident)
    choose = lambda group, value: page.locator(
        f'[data-bulk-choice="{group}"][data-choice="{value}"]').click()
    total = get("bulkOutput").locator(".qsTotalNumber")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))

    def capture(name):
        assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
        if screenshots and spanish:
            page.screenshot(path=screenshots / f"build69-bulk-{name}-es.png",
                            full_page=True, animations="disabled")

    suite["start"](page,url)
    page.locator('[data-line="bulk"]').click()
    expect(get("title")).to_have_text("Línea a granel · Solo empaque" if spanish else "Bulk Line · Pack Only")
    expect(get("productionDetails")).to_be_visible()
    expect(get("bulkChoice-crop").locator("button")).to_have_count(6)
    expect(get("bulkChem")).to_be_hidden()
    expect(get("bulkEa")).to_be_hidden()
    expect(get("bulkOverHelp")).to_contain_text("0%")
    expect(get("bulkSave")).to_be_disabled()
    expect(get("bulkBreakdownDetails").locator("summary")).to_have_text(
        "Desglose del cálculo" if spanish else "Calculation Breakdown")
    expect(get("bulkGuideDetails").locator("summary")).to_have_text(
        "¿Cómo se calculó?" if spanish else "How Was This Calculated?")

    get("bulkPoWeight").fill("35400")
    expect(total).to_have_text("35,405.000 KG")
    expect(get("bulkOutput")).to_contain_text("35 EA")
    expect(get("bulkOutput")).to_contain_text("400.000 KG")
    get("bulkAvailable").fill("35405")
    expect(get("bulkAllOutput")).to_contain_text("35 EA")
    expect(get("bulkAllOutput")).to_contain_text("400.000 KG")
    expect(get("bulkAllOutput")).to_contain_text("suficiente" if spanish else "Enough stock")
    allocation = get("bulkAllOutput").locator(".detailrow").filter(
        has_text="Asignado al parcial" if spanish else "Allocated to the required PO partial")
    expect(allocation).to_contain_text("400.000 KG / 400.000 KG")
    get("bulkAvailable").fill("35305")
    expect(allocation).to_contain_text("300.000 KG / 400.000 KG")
    get("bulkAvailable").fill("36005")
    expect(get("bulkAllOutput").locator(".qsPackAllEa")).to_have_text("36 EA")
    expect(get("bulkAllOutput").locator(".qsSmallCards .qsSmallNumber").first).to_have_text("0.000 KG")
    expect(allocation).to_contain_text("400.000 KG / 400.000 KG")
    get("bulkAvailable").fill("35405")
    get("bulkGuideDetails").locator("summary").click()
    expect(get("bulkGuide").locator(".guideNum")).to_have_text(["1","2","3","4"])
    capture("chicharos-exportacion")
    get("bulkGuideDetails").locator("summary").click()

    choose("type","domestic")
    choose("basis","per")
    expect(get("bulkChem")).to_be_visible()
    expect(get("bulkChem")).to_have_attribute("placeholder","0")
    get("bulkEa").fill("25")
    expect(get("bulkSize")).to_have_value("2000")
    expect(total).to_have_text("22,930.000 KG")
    expect(get("bulkOutput")).not_to_contain_text("Contenedor parcial" if spanish else "Partial Tote")
    get("bulkAvailable").fill("22930")
    expect(get("bulkAllOutput").locator(".qsPackAllEa")).to_have_text("25 EA")
    get("bulkOver").fill("0")
    expect(total).to_have_text("22,705.000 KG")
    get("bulkOver").fill("")
    get("bulkChem").fill("2")
    expect(total).to_have_text("23,380.000 KG")
    choose("condition","untreated")
    expect(get("bulkChem")).to_be_hidden()
    expect(total).to_have_text("22,930.000 KG")
    choose("condition","treated")
    expect(get("bulkChem")).to_have_value("2")
    get("bulkChem").fill("")

    get("bulkSamplesToggle").click()
    expect(get("bulkSamplesToggle")).to_have_text("Ocultar muestras" if spanish else "Hide samples")
    row = get("bulkSampleRows").locator(".sample-row")
    row.locator(".sampleQty").fill("2")
    row.locator(".sampleWeight").fill("0.5")
    get("bulkSamplesDone").click()
    expect(get("bulkSamplesToggle")).to_have_text("Editar muestras" if spanish else "Edit samples")
    expect(total).to_have_text("22,931.000 KG")
    get("bulkAvailable").fill("22931")
    get("productionDetails").locator("summary").click()
    suite["time_row"](page,"run",0,"7:00 AM","9:00 AM","Bulk")
    expect(get("productionNet")).to_have_text("1.75 HR")
    get("productionDetails").locator("summary").click()
    get("bulkOrderName").fill("Bulk 69 EA")
    get("bulkSave").click()
    expect(get("bulkSavedOrders")).to_contain_text("Bulk 69 EA")
    capture("nacional-tratada-ea")

    page.wait_for_function("navigator.serviceWorker.controller")
    page.context.set_offline(True)
    page.reload(wait_until="domcontentloaded")
    page.locator('[data-line="bulk"]').click()
    expect(total).to_have_text("22,931.000 KG")
    expect(get("prod-run-0-finish")).to_have_value("9:00 AM")
    page.context.set_offline(False)
    get("bulkSamplesToggle").click()
    row.locator(".removeSample").click()
    get("bulkSamplesDone").click()
    expect(get("bulkSamplesToggle")).to_have_text("+ Agregar muestra" if spanish else "+ Add sample")
    get("bulkSavedOrders").locator("[data-bulk-open]").click()
    expect(total).to_have_text("22,931.000 KG")
    expect(get("bulkSamplesToggle")).to_have_text("Editar muestras" if spanish else "Edit samples")
    get("bulkSamplesToggle").click()
    row.locator(".removeSample").click()
    get("bulkSamplesDone").click()
    get("bulkSavedOrders").locator("[data-bulk-delete]").click()
    get("qsSavedConfirmCancel").click()
    expect(get("bulkSavedOrders")).to_contain_text("Bulk 69 EA")
    get("bulkReset").click()
    get("qsCancelReset").click()
    expect(total).to_have_text("22,930.000 KG")
    choose("basis","total")
    choose("poUnit","LB")
    choose("preset","2500")
    get("bulkPoWeight").fill("5100")
    expect(get("bulkEa")).to_be_hidden()
    expect(get("bulkOutput")).to_contain_text("2 EA")
    expect(get("bulkOutput")).to_contain_text("46.000 KG")
    get("bulkSize").fill("2600")
    expect(get("bulkOutput")).to_contain_text("2 EA")
    expect(get("bulkOutput")).to_contain_text("1 EA")
    choose("basis","per")
    expect(get("bulkSize")).to_have_value("2000")
    expect(get("bulkEa")).to_have_value("25")

    choose("crop","normalCorn")
    choose("basis","equal")
    get("bulkDistributionWeight").fill("11547")
    expect(get("bulkPackAll")).to_be_hidden()
    expect(get("bulkOver")).to_be_hidden()
    expect(get("bulkChem")).to_be_hidden()
    expect(get("bulkEa")).to_be_hidden()
    expect(get("bulkSize")).to_be_hidden()
    expect(page.locator("[data-bulk-option]")).to_have_count(5)
    expect(total).to_have_text("16 EA × 721.000 KG")
    expect(get("bulkOutput")).to_contain_text("6.000 KG")
    expect(get("bulkGuide").locator(".guideNum")).to_have_text(["1","2","3"])
    expect(page.locator('[data-bulk-option="16"]')).to_have_css("color","rgb(21, 32, 51)")
    capture("maiz-distribucion")
    page.locator("[data-bulk-option]").nth(1).click()
    expect(total).to_have_text("17 EA × 678.500 KG")
    expect(get("bulkOutput")).to_contain_text("7.500 KG")

    choose("basis","per")
    expect(get("bulkPc")).to_be_visible()
    assert get("bulkPcField").evaluate(
        "el=>!!(el.compareDocumentPosition(document.querySelector('#bulkEa')) & Node.DOCUMENT_POSITION_FOLLOWING)")
    expect(get("bulkSize")).to_have_value("5")
    get("bulkEa").fill("2")
    expect(get("bulkSave")).to_be_disabled()
    get("bulkPc").fill("3896")
    expect(total).to_have_text("1,181.000 KG")
    get("bulkAvailable").fill("1181")
    expect(get("bulkAllOutput").locator(".qsPackAllEa")).to_have_text("2 EA")
    get("bulkGuideDetails").locator("summary").click()
    expect(get("bulkGuide")).to_contain_text("10.000 MS")
    capture("maiz-5ms")
    get("bulkGuideDetails").locator("summary").click()

    choose("crop","beans")
    choose("unit","TL")
    get("bulkSize").fill("2.5")
    get("bulkEa").fill("2")
    expect(get("bulkPc")).to_be_hidden()
    expect(total).to_have_text("2,297.000 KG")
    get("bulkAvailable").fill("2297")
    expect(get("bulkAllOutput").locator(".qsPackAllEa")).to_have_text("2 EA")
    get("bulkOrderName").fill("Q-Bit TL")
    get("bulkSave").click()
    get("bulkGuideDetails").locator("summary").click()
    expect(get("bulkGuide")).to_contain_text("2.5 TL × 1,000 ÷ 2.2046")
    capture("q-bit-tl")

    get("settingsBtn").click()
    expect(get("formulaSettings")).to_be_hidden()
    get("prefLanguage").select_option("en" if spanish else "es")
    get("prefsBack").click()
    expect(get("bulkCalc")).to_be_visible()
    expect(total).to_have_text("2,297.000 KG")
    get("bulkReset").click()
    get("qsConfirmReset").click()
    expect(get("bulkSave")).to_be_disabled()
    expect(get("bulkSavedOrders")).to_contain_text("Q-Bit TL")
    get("homeShortcut").click()
    page.locator('[data-line="leg"]').click()
    expect(get("productionDetails")).to_be_visible()
    expect(get("productionDetails").locator("xpath=..")).to_have_attribute("id","calc")
    assert not errors, errors
    print(f"PASS Build 69 Bulk modes, samples, timing, persistence, offline and translation ({language})",flush=True)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--chromium",default=which("chromium"))
    parser.add_argument("--screenshots",type=Path)
    args=parser.parse_args()
    if args.screenshots:
        args.screenshots.mkdir(parents=True,exist_ok=True)
    server=suite["Quiet"]
    server.state={"root":suite["ROOT"],"offline":False}
    with TemporaryDirectory() as temp,ThreadingHTTPServer(("127.0.0.1",0),server) as http:
        cert,key=Path(temp)/"cert.pem",Path(temp)/"key.pem"
        run(["openssl","req","-x509","-nodes","-newkey","rsa:2048","-days","1",
             "-subj","/CN=localhost","-keyout",str(key),"-out",str(cert)],check=True,capture_output=True)
        tls=SSLContext(PROTOCOL_TLS_SERVER)
        tls.load_cert_chain(cert,key)
        http.socket=tls.wrap_socket(http.socket,server_side=True)
        Thread(target=http.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as pw,pw.chromium.launch(executable_path=args.chromium,
                                                            args=["--ignore-certificate-errors"]) as browser:
                for language in ("es","en"):
                    with browser.new_context(viewport={"width":390 if language=="es" else 320,"height":844},
                                             is_mobile=True,has_touch=True,ignore_https_errors=True) as context:
                        suite["seed_preferences"](context,language,"dark","blue")
                        verify(context.new_page(),f"https://127.0.0.1:{http.server_port}/",language,args.screenshots)
        finally:
            http.shutdown()


if __name__=="__main__":
    main()
