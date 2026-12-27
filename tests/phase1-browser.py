"""Rendered Phase 1 navigation, shared order, and converter acceptance."""
import argparse
from pathlib import Path
from runpy import run_path
from shutil import which

from playwright.sync_api import expect, sync_playwright

bulk = run_path(str(Path(__file__).with_name("bulk-browser.py")))
suite = bulk["suite"]


def verify(page, url, es, screenshots):
    get = lambda key: page.locator("#" + key)
    error_messages = []
    page.on("pageerror", lambda error: error_messages.append(str(error)))

    def capture(name):
        assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
        if es and screenshots:
            page.screenshot(path=screenshots / (name + ".png"),full_page=False,animations="disabled")

    suite["start"](page,url,expected_build=72)
    nav=get("globalNav")
    expect(nav.locator("button")).to_have_count(4)
    expect(nav).to_have_css("position","fixed")
    expect(nav.locator("button")).to_have_text(["Volver","Inicio","Notas","Configuración"] if es else
                                             ["Back","Home","Notes","Settings"])
    assert 50<=nav.bounding_box()["height"]<=56
    expect(page.locator('[data-line="bulk"] small')).to_have_text("Solo empaque · TEST" if es else "Pack Only · TEST")
    capture("fase1-navegacion-inicio-es")
    page.locator('[data-line="bulk"]').click()
    expect(get("title")).to_have_text("Bulk Line · Solo empaque" if es else "Bulk Line · Pack Only")
    expect(get("bulkBreakdownDetails")).to_be_visible()
    expect(get("bulkGuideDetails")).to_be_visible()
    get("bulkGuideDetails").locator("summary").click()
    expect(get("bulkGuide")).to_contain_text("calcular" if es else "calculate")
    get("bulkPoWeight").fill("2000")
    expect(get("bulkOutput").locator(".qsTotalNumber")).to_have_text("2,005 KG")
    bulk_heading = get("bulkOrderPanel").locator("h2").inner_text()
    bulk_input = get("bulkSamples").evaluate(
        "el => [getComputedStyle(el).backgroundColor, getComputedStyle(el).fontSize]")
    if es and screenshots:
        get("bulkOrderPanel").screenshot(path=screenshots / "fase1-orden-bulk-exportacion-es.png")
    pos=nav.bounding_box()["y"]
    page.evaluate("window.scrollTo(0,document.body.scrollHeight)")
    assert nav.bounding_box()["y"]==pos
    assert get("bulkSavedPanel").bounding_box()["y"]+get("bulkSavedPanel").bounding_box()["height"]<=pos
    get("quickNotesLaunch").click()
    expect(get("quickNotes")).to_be_visible()
    get("quickNotesClose").click()
    get("bulkQuickShortcut").click()
    get("unitOpen").click()
    get("settingsBtn").click()
    get("settingsBtn").click()
    get("back").click()
    expect(get("quickFloatDialog")).to_be_visible()
    expect(get("unitPanel")).to_be_visible()
    get("back").click()
    expect(get("unitPanel")).to_be_hidden()
    get("back").click()
    expect(get("quickFloatDialog")).to_be_hidden()
    expect(get("bulkPoWeight")).to_have_value("2000")
    get("homeShortcut").click()
    page.locator('[data-line="standalone"]').click()
    expect(get("title")).to_have_text("Standalone · Solo empaque" if es else "Standalone · Pack Only")
    expect(get("productionDetails")).to_be_visible()
    choose = suite["choose_production_option"]
    choose(page,"crop","peas")
    choose(page,"condition","untreated")
    page.locator('#productionPackUnits [data-unit="KG"]').click()
    for field,value in (("packSize","1000"),("ea","2"),("productionOverpack","0"),("productionRegular","5")):
        get(field).fill(value)
    expect(get("totalKg")).to_have_text("2,005 KG")
    expect(get("productionOrderHeading").locator("h2")).to_have_text(bulk_heading)
    assert get("productionRegular").evaluate(
        "el => [getComputedStyle(el).backgroundColor, getComputedStyle(el).fontSize]") == bulk_input
    expect(get("productionChemicalField")).to_be_hidden()
    expect(get("tare")).to_be_visible()
    if es and screenshots:
        get("productionOrderHeading").locator("xpath=..").screenshot(
            path=screenshots / "fase1-orden-standalone-sin-tratar-es.png")
    if es:
        page.set_viewport_size({"width":440,"height":844})
        assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
        page.set_viewport_size({"width":390,"height":844})
    get("homeShortcut").click()
    page.locator('[data-line="leg"]').click()
    expect(get("title")).to_have_text("Leg · Solo empaque" if es else "Leg · Pack Only")
    get("homeShortcut").click()

    for line in ("3","4"):
        # An existing destination draft must never overwrite the active order.
        page.evaluate("""line=>{
          for(const [m,size] of [['treat','777'],['pack','888']]){
           localStorage.setItem('production-calculator-line'+line+'-draft-v1-'+m,
            JSON.stringify({fields:{packSize:size,packUnit:'KG',ea:'1'}}));
          }
        }""",line)
        page.locator(f'[data-line="{line}"]').click()
        expect(get("packSize")).to_have_value("777")
        page.locator('#calc [data-mode="pack"]').click()
        expect(get("packSize")).to_have_value("777")
        page.locator('#productionPackUnits [data-unit="KS"]').click()
        for field,value in (("packSize","100"),("pc","4500"),("ea","300"),
                            ("productionRegular","5.5"),("productionChemical","0.7"),("tare","0.5")):
            get(field).fill(value)
        get("extra").fill("2")
        get("samplesToggle").click()
        page.locator("#sampleRows .sampleWeight").fill("0.2")
        get("samplesToggle").click()
        original=get("totalKg").inner_text()
        assert original!="—"
        page.locator('#calc [data-mode="treat"]').click()
        expect(get("packSize")).to_have_value("100")
        expect(get("pc")).to_have_value("4500")
        expect(get("ea")).to_have_value("300")
        expect(get("productionRegular")).to_have_value("5.5")
        expect(get("totalKg")).to_have_text("3,060 KG")
        expect(get("tare")).to_be_hidden()
        expect(get("productionChemical")).to_be_hidden()
        expect(get("extra")).to_be_hidden()
        if line=="4":
            page.evaluate("window.scrollTo(0,0)")
            capture("fase1-linea4-solo-tratamiento-es")
        page.locator('#calc [data-mode="pack"]').click()
        expect(get("productionChemical")).to_have_value("0.7")
        expect(get("tare")).to_have_value("0.5")
        expect(get("extra")).to_have_value("2")
        expect(get("totalKg")).to_have_text(original)
        if line=="4":
            page.evaluate("window.scrollTo(0,0)")
            capture("fase1-linea4-tratar-y-empacar-es")
        get("pc").fill("")
        page.locator('#calc [data-mode="treat"]').click()
        expect(get("pc")).to_have_value("")
        expect(get("totalKg")).to_have_text("—")
        assert page.evaluate(
           "line=>JSON.parse(localStorage.getItem('production-calculator-line'+line+'-draft-v1-pack')).fields.packSize==='888'",line)
        page.wait_for_function("navigator.serviceWorker.controller")
        page.context.set_offline(True)
        page.reload(wait_until="domcontentloaded")
        page.locator(f'[data-line="{line}"]').click()
        expect(get("packSize")).to_have_value("100")
        page.locator('#calc [data-mode="pack"]').click()
        expect(get("productionChemical")).to_have_value("0.7")
        expect(get("pc")).to_have_value("")
        page.context.set_offline(False)
        get("productionReset").click()
        assert nav.evaluate("""el=>{
          const {x,y,width,height}=el.getBoundingClientRect();
          return !!document.elementFromPoint(x+width/2,y+height/2).closest('#qsResetConfirm');
        }""")
        get("qsConfirmReset").click()
        page.locator('#calc [data-mode="treat"]').click()
        expect(get("packSize")).to_have_value("")
        get("homeShortcut").click()
        page.evaluate("""line=>{
          localStorage.removeItem('production-calculator-line'+line+'-active-order-v2');
          localStorage.removeItem('production-calculator-line'+line+'-draft-v1-treat');
        }""",line)
        page.locator(f'[data-line="{line}"]').click()
        expect(page.locator('#calc [data-mode="pack"]')).to_have_attribute("aria-pressed","true")
        expect(get("packSize")).to_have_value("888")
        get("homeShortcut").click()

    get("quickHome").click()
    page.locator('#quick [data-key="7"]').click()
    expect(get("quickNumber")).to_have_text("7")
    capture("fase1-calculadora-conversor-desactivado-es")
    get("converterToggle").click()
    capture("fase1-calculadora-conversor-activado-es")
    get("quickHistoryOpen").click()
    expect(get("clearHistory")).to_be_visible()
    get("back").click()
    get("unitOpen").click()
    expect(get("unitPanel")).to_be_visible()
    get("seedOpen").click()
    get("seedAmount").fill("1000")
    get("seedFrom").select_option("KG")
    expect(get("seedLb")).to_have_text("2,204.6")
    get("back").click()
    expect(get("seedPanel")).to_be_hidden()
    expect(get("unitPanel")).to_be_hidden()
    expect(get("quickNumber")).to_have_text("7")
    get("percentOpen").click()
    get("back").click()
    expect(get("percentPanel")).to_be_hidden()
    get("settingsBtn").click()
    get("prefLanguage").select_option("en" if es else "es")
    get("back").click()
    expect(get("quickNumber")).to_have_text("7")
    assert not error_messages,error_messages
    print(f"PASS Phase 1 names, navigation, order and Seed Converter ({'es' if es else 'en'})",flush=True)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--screenshots",type=Path)
    args=parser.parse_args()
    if args.screenshots:
        args.screenshots.mkdir(parents=True,exist_ok=True)
    # Reuse the existing local HTTPS server setup without browser UI or external requests.
    from ssl import PROTOCOL_TLS_SERVER, SSLContext
    from subprocess import run
    from tempfile import TemporaryDirectory
    from threading import Thread
    from http.server import ThreadingHTTPServer
    server=suite["Quiet"]
    server.state={"root":suite["ROOT"],"offline":False}
    with TemporaryDirectory() as tmp,ThreadingHTTPServer(("127.0.0.1",0),server) as http:
        cert,key=Path(tmp)/"c.pem",Path(tmp)/"k.pem"
        run(["openssl","req","-x509","-nodes","-newkey","rsa:2048","-days","1","-subj","/CN=localhost",
             "-keyout",str(key),"-out",str(cert)],check=True,capture_output=True)
        tls=SSLContext(PROTOCOL_TLS_SERVER)
        tls.load_cert_chain(cert,key)
        http.socket=tls.wrap_socket(http.socket,server_side=True)
        Thread(target=http.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as pw,pw.chromium.launch(executable_path=which("chromium"),
                                                            args=["--ignore-certificate-errors"]) as browser:
                for es,width,theme,accent in [(True,390,"dark","blue"),(False,1280,"light","yellow")]:
                    with browser.new_context(viewport={"width":width,"height":844},ignore_https_errors=True,
                                             is_mobile=es,has_touch=es) as context:
                        suite["seed_preferences"](context,"es" if es else "en",theme,accent)
                        verify(context.new_page(),f"https://127.0.0.1:{http.server_port}/",es,args.screenshots)
        finally:
            http.shutdown()


if __name__=="__main__":
    main()
