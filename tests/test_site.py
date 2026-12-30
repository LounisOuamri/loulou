"""Tests fonctionnels. Installer Playwright et Chromium, puis lancer python tests/test_site.py."""
from playwright.sync_api import sync_playwright
import shutil
import sys

url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8080/"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    for width in (390, 1440):
        page = browser.new_page(viewport={"width": width, "height": 900}, is_mobile=width < 600)
        page.set_default_timeout(5000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        # Vérifier aussi le repli typographique quand les images externes sont indisponibles.
        page.route("**/*", lambda route: route.abort() if route.request.resource_type=="image" else route.continue_())
        page.goto(url)
        assert page.inner_text("#count") == "492 titres"
        assert page.evaluate("new Set(films.map(f => f.id)).size === films.length")
        assert page.evaluate("films.every(f => f.rating === null || (f.rating >=0 && f.rating<=10))")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.click("#next")
        assert page.inner_text("#feature").lower() == "inception"
        page.click("#details")
        assert "Nolan" in page.inner_text("dialog")
        page.keyboard.press("Escape")
        page.fill("#query","batman")
        count = page.inner_text("#count")
        page.click("#filters")
        page.select_option("#sort","rating")
        assert page.inner_text("#count") == count
        assert page.locator(".card").count() == 1
        page.fill("#query","les evades")
        assert "Shawshank" in page.inner_text(".caption")
        page.select_option("#genre","Animation")
        assert page.is_visible("#empty")
        page.click("#reset")
        page.click("#list")
        page.click("#more")
        assert page.locator(".rows .card").count()==72
        page.click('[data-id="tt0816692"]')
        page.select_option("#personal","8.5")
        page.click("#favorite")
        page.keyboard.press("Escape")
        page.click('nav a[href="#favoris"]')
        page.wait_for_selector("#local")
        assert page.inner_text("#count") == "1 titre"
        page.reload()
        page.click(".card")
        assert page.input_value("#personal") == "8.5"
        page.click("#favorite")
        page.keyboard.press("Escape")
        page.wait_for_selector("#empty")
        page.click('nav a[href="#statistiques"]')
        page.wait_for_selector("#metrics strong")
        assert "489" in page.inner_text("#metrics")
        page.click('nav a[href="#collection"]')
        page.click("#grid")
        assert page.inner_text("#count") == "492 titres"
        assert not errors, errors
        page.close()
        print("OK",width)
