"""Vérifier les transitions, le défilement et l’historique sur mobile et ordinateur."""
import shutil
import sys
from playwright.sync_api import sync_playwright, expect

url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8080/"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    for width in (390, 1366):
        tab = browser.new_page(viewport={"width": width, "height": 820},
                               is_mobile=width < 500, service_workers="block")
        tab.set_default_timeout(15000)
        errors = []
        tab.on("pageerror", lambda error: errors.append(str(error)))
        tab.route("**/*", lambda r: r.abort() if r.request.resource_type == "image" else r.continue_())
        tab.goto(url, wait_until="domcontentloaded")
        tab.wait_for_selector("#feature")
        tab.evaluate("""() => {
            window.offsets = [];
            window.effects = [];
            addEventListener("scroll", () => offsets.push(scrollY));
            document.addEventListener("animationstart", e => {
                if (e.animationName.startsWith("focus-")) effects.push(e.animationName);
            });
        }""")

        def settled(name, y=0):
            tab.wait_for_function("name => page === name && !activeTransition", arg=name)
            expect(tab.locator("nav [aria-current]")).to_have_attribute("href", "#" + name)
            assert tab.evaluate("y => Math.abs(scrollY - y) <= 1 && document.documentElement.scrollWidth <= innerWidth",y), tab.evaluate("scrollY")
            assert not errors, errors

        tab.click('nav a[href="#collection"]')
        settled("collection")
        # Le fragment ne doit pas faire défiler la grille de l’accueil avant son remplacement.
        assert tab.evaluate("offsets.every(y => y === 0)")
        if tab.evaluate("!!document.startViewTransition"):
            assert tab.evaluate("effects.includes('focus-in') && effects.includes('focus-out')")
        tab.go_back()
        settled("accueil")
        tab.go_forward()
        settled("collection")
        tab.evaluate("scrollTo(0, 700)")
        tab.wait_for_selector("#top")
        # Éviter que l'automatisation recentre l'en-tête avant le clic.
        tab.locator('nav a[href="#accueil"]').evaluate("el=>el.click()")
        settled("accueil")
        tab.evaluate("""async () => {
            for (const name of ['collection','statistiques','accueil','statistiques','collection']) {
                document.querySelector('nav a[href="#' + name + '"]').click();
                await new Promise(resolve => setTimeout(resolve, 32));
            }
        }""")
        settled("collection", 700)
        assert tab.evaluate("results.every((f,i) => !i || sorts.rating(results[i-1],f)<=0)")
        tab.emulate_media(reduced_motion="reduce")
        tab.evaluate("effects.length=0")
        tab.click('nav a[href="#accueil"]')
        settled("accueil")
        tab.focus(".skip")
        tab.keyboard.press("Enter")
        settled("collection")
        expect(tab.locator("#catalogue")).to_be_focused()
        assert tab.evaluate("effects.length===0 && routeAnimations.size===0")
        tab.emulate_media(reduced_motion="no-preference")
        tab.evaluate("document.startViewTransition=undefined")
        tab.click('nav a[href="#accueil"]')
        settled("accueil")
        tab.unroute_all(behavior="wait")
        tab.close()
        print("Navigation OK", width)
    browser.close()
