"""Carte, filtres et gestes des fiches sans dépendance aux serveurs d’images."""
import shutil
import sys
from playwright.sync_api import expect, sync_playwright

base = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8080/"


def swipe(page, dx, dy):
    page.locator(".sheet h2").evaluate("""(el,[dx,dy])=>{
      for (const [type,ratio] of [['touchstart',0],['touchmove',0.5],['touchend',1]]) {
        const t=new Touch({identifier:9,target:el,clientX:160+dx*ratio,clientY:250+dy*ratio});
        el.dispatchEvent(new TouchEvent(type,{touches:type==='touchend'?[]:[t],
          changedTouches:[t],bubbles:true}));
      }
    }""", [dx, dy])


def run(browser, width):
    page = browser.new_page(viewport={"width": width, "height": 825}, has_touch=True,
                            is_mobile=width < 600, service_workers="block", reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(14000)
    page.route("**/*", lambda r: r.abort() if r.request.resource_type == "image" else r.continue_())
    page.goto(base + "#statistiques", wait_until="domcontentloaded")
    page.wait_for_selector("#atlasCanvas [data-origin]")
    assert page.evaluate("""() => {
      const keys=[...new Set(moviesOnly.flatMap(productionOrigins))];
      const shown=new Set(Array.from(document.querySelectorAll('#atlas [data-origin]'),n=>n.dataset.origin));
      return keys.every(key=>shown.has(key)) && keys.length===$('originPicker').options.length &&
        document.documentElement.scrollWidth<=innerWidth;
    }""")
    # Une traversée incorrecte de l’antiméridien tracerait la Russie sur toute la carte.
    assert page.locator('[data-origin="Russia"]').evaluate("el=>el.getBBox().width<800")
    page.locator('[data-origin="Algeria"]').tap()
    expect(page.locator("#originPicker")).to_have_value("Algeria")
    count = page.evaluate("moviesOnly.filter(f=>productionOrigins(f).includes('Algeria')).length")
    expect(page.locator("#originPreview strong")).to_contain_text(str(count))
    page.click("#zoomIn")
    expect(page.locator("#zoomReset")).to_have_text("2×")
    page.select_option("#originPicker", "Monaco")
    expect(page.locator(".chosen[data-origin=Monaco]")).to_be_visible()
    page.click("#zoomReset")
    page.select_option("#originPicker", "Algeria")
    page.tap("#originFilms")
    expect(page.locator(".selection-grid .card")).to_have_count(count)
    ids = page.locator(".selection-grid .card").evaluate_all("els=>els.map(el=>el.dataset.id)")
    assert {"tt18558434", "tt0856282", "dz-hocine-visa", "dz-migriya-fi-douarna", "dz-les-expulses"} <= set(ids)
    page.locator(".selection-grid .card").first.tap()
    if width < 600:
        assert page.evaluate("dialog.scrollWidth<=dialog.clientWidth+1")
        swipe(page, 18, -110)
        expect(page.locator(".sheet")).to_have_attribute("data-film", ids[0])
        swipe(page, -98, 7)
        expect(page.locator(".sheet")).to_have_attribute("data-film", ids[1])
        swipe(page, 105, 0)
        expect(page.locator(".sheet")).to_have_attribute("data-film", ids[0])
        page.tap(".sheet-nav [data-step='-1']")
        expect(page.locator(".sheet")).to_have_attribute("data-film", ids[-1])
    page.click(".selection-back")
    expect(page.locator(".selection-grid .card")).to_have_count(len(ids))
    page.keyboard.press("Escape")
    page.click("#en")
    expect(page.locator("#atlas-title")).to_contain_text("Cinema around the world")
    expect(page.locator("#originPicker")).to_have_value("Algeria")
    page.click("nav a[href='#collection']")
    expect(page.locator("#moreTools")).to_be_hidden()
    expect(page.locator("#openCompare")).to_be_visible()
    assert not errors, errors
    page.unroute_all(behavior="wait")
    page.close()
    print("Carte et fiches OK", width)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    for width in (320, 1320):
        run(browser, width)
    # Une réponse opaque ne passe en cache qu’après décodage par le navigateur.
    ctx = browser.new_context(reduced_motion="reduce")
    ctx.route("https://images.metahub.space/**", lambda route: route.fulfill(
        content_type="image/svg+xml", body='<svg xmlns="http://www.w3.org/2000/svg" width="500" height="250"/>'))
    page = ctx.new_page()
    page.goto(base + "#statistiques", wait_until="domcontentloaded")
    page.wait_for_function("navigator.serviceWorker.controller!==null", timeout=25000)
    page.evaluate("detail(byId.get('tt0816692'))")
    page.wait_for_function("async()=>!!(await caches.match(hdBackground('tt0816692')))", timeout=18000)
    ctx.set_offline(True)
    page.reload(wait_until="domcontentloaded")
    page.wait_for_selector("#atlasCanvas [data-origin]")
    page.evaluate("detail(byId.get('tt0816692'))")
    page.wait_for_function("document.querySelector('.panorama')?.naturalWidth===500")
    ctx.close()
    print("Carte et panorama hors ligne OK")
    browser.close()
