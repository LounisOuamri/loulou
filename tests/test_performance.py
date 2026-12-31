"""Stabilité de l’accueil, affiches et chargement des fiches, sans mesure de temps fragile."""
import shutil
import sys
from playwright.sync_api import sync_playwright, expect

base = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8080/"


def verify(browser, width, height, dpr):
    touch = width < 1200
    page = browser.new_page(viewport={"width": width, "height": height},
                            is_mobile=touch, has_touch=touch, device_scale_factor=dpr,
                            service_workers="block", reduced_motion="reduce")
    errors, scripts, posters = [], [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""Object.defineProperty(navigator, "connection",
      {value: {effectiveType:"4g", downlink:10, saveData:false}})""")

    def intercept(route):
        url = route.request.url
        if "/data/synopses.js" in url:
            scripts.append(url)
        if route.request.resource_type != "image":
            return route.continue_()
        if "/poster/" in url:
            posters.append(url)
        route.fulfill(content_type="image/svg+xml",
                      body='<svg xmlns="http://www.w3.org/2000/svg" width="320" height="480"/>')

    page.route("**/*", intercept)
    page.goto(base, wait_until="domcontentloaded")
    page.evaluate("document.fonts.ready")
    assert page.evaluate("""()=>{
        const cards = [featured.find(f=>f.title==="Interstellar"),
            featured.reduce((a,b)=>a.title.length>b.title.length?a:b),
            featured.find(f=>!f.trailer),featured.find(f=>f.trailer)];
        const sizes = cards.map(f=>{
            showSlide(featured.indexOf(f));
            return [hero.offsetHeight, $("details").getBoundingClientRect().top];
        });
        return sizes.every(([h,y])=>h===sizes[0][0] && Math.abs(y-sizes[0][1])<=1)
            && document.documentElement.scrollWidth<=innerWidth;
    }""")
    assert not scripts
    posters.clear()
    page.click('nav a[href="#collection"]')
    page.wait_for_function("page==='collection' && $('results').querySelector('img')?.naturalWidth")
    assert not scripts
    assert page.locator('#results img[data-src]').count() > 0
    # Vérifier le choix de la résolution pour une carte, indépendamment du tirage de la bannière.
    path = page.locator("#results .card img").first.get_attribute("src")
    other = path.replace("/medium/", "/small/") if "/medium/" in path else path.replace("/small/", "/medium/")
    assert path in posters and other not in posters
    page.evaluate("""()=>{
        detail(byId.get("tt0816692"));
        detail(byId.get("tt1375666"));
    }""")
    expect(page.locator(".sheet")).to_have_attribute("data-film", "tt1375666")
    expect(page.locator(".synopsis:not([aria-busy]) p")).to_be_visible()
    assert page.evaluate("""()=> document.querySelector(".synopsis p").textContent ===
        window.synopses.tt1375666[0]""")
    if touch:
        page.locator('.sheet-nav [data-step="1"]').tap()
        expect(page.locator(".sheet")).not_to_have_attribute("data-film", "tt1375666")
    assert len(scripts) == 1
    assert not errors, errors
    page.unroute_all(behavior="wait")
    page.close()
    print("Bannière, images et fiches OK", width)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    for size in [(390, 844, 3), (820, 1180, 2), (1024, 768, 2), (1440, 900, 1)]:
        verify(browser, *size)
    browser.close()
