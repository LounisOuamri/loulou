"""Tests fonctionnels. Installer Playwright et Chromium, puis lancer python tests/test_site.py."""
from playwright.sync_api import sync_playwright
import shutil
import sys

url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8080/"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    for width in (390, 1440):
        page = browser.new_page(viewport={"width": width, "height": 900}, is_mobile=width < 600)
        page.set_default_timeout(15000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        # Vérifier aussi le repli typographique quand les images externes sont indisponibles.
        page.route("**/*", lambda route: route.abort() if route.request.resource_type=="image" else route.continue_())
        page.goto(url)
        total = page.evaluate("films.length")
        movies = page.evaluate("films.filter(f => !f.type).length")
        assert page.evaluate("featured.length===moviesOnly.length && new Set(featured).size===moviesOnly.length && featured.every(f=>!f.type)")
        page.click("#rotation")
        page.evaluate("showSlide(0)")
        assert page.inner_text("#count") == f"{total} titres"
        assert page.evaluate("""() => {
            const seen = new Set();
            let last;
            for (const film of journal) {
                if (film.saga && film.saga === last?.saga) {
                    if (film.year < last.year) return false;
                } else if (film.saga) {
                    if (seen.has(film.saga)) return false;
                    seen.add(film.saga);
                }
                last = film;
            }
            return seen.size > 0 && journal.length === films.length &&
              new Set(journal).size === films.length;
        }""")
        page.fill("#query","Star Wars")
        assert page.locator(".caption strong").first.inner_text() == "Star Wars IV: A New Hope"
        assert page.locator(".card").count() >= 11
        page.fill("#query","")
        assert page.evaluate("new Set(films.map(f => f.id)).size === films.length")
        assert page.evaluate("films.every(f => f.rating === null || (f.rating >=0 && f.rating<=10))")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.click("#next")
        assert page.evaluate("current === 1 && feature.textContent === filmTitle(featured[1])")
        page.click("#details")
        assert page.evaluate("document.getElementById('dialog-title').textContent === filmTitle(featured[1])")
        page.keyboard.press("Escape")
        page.fill("#query","batman")
        count = page.inner_text("#count")
        page.click("#filters")
        page.select_option("#sort","rating")
        assert page.inner_text("#count") == count
        assert page.locator(".card").count() >= 3
        page.fill("#query","les evades")
        assert "Shawshank" in page.inner_text(".caption")
        page.select_option("#genre","Animation")
        assert page.is_visible("#empty")
        page.click("#reset")
        page.click("#list")
        page.click("#more")
        assert page.locator(".rows .card").count() >= 72
        page.fill("#query","Interstellar")
        page.click('[data-id="tt0816692"]')
        page.select_option("#personal","8.5")
        assert not page.locator("#favorite, a[href='#favoris']").count()
        assert page.locator(".synopsis p").inner_text().strip()
        page.keyboard.press("Escape")
        page.reload()
        page.fill("#query","Interstellar")
        page.click('[data-id="tt0816692"]')
        assert page.input_value("#personal") == "8.5"
        page.keyboard.press("Escape")
        page.click('nav a[href="#statistiques"]')
        page.wait_for_selector("#metrics strong")
        assert str(movies) == page.locator("#metrics strong").first.inner_text()
        page.click('nav a[href="#collection"]')
        page.wait_for_function("page === 'collection' && results.length === films.length")
        assert page.input_value("#sort") == "rating"
        assert page.evaluate("results.every((f,i)=> i===0 || (results[i-1].rating??-1)>=(f.rating??-1))")
        assert not page.evaluate("document.querySelector('#filters').classList.contains('active')")
        page.click("#filters")
        page.select_option("#sort", "")
        assert page.evaluate("results.every((f,i)=>f===journal[i])")
        page.click("#reset")
        assert page.input_value("#sort") == "rating"
        page.click("#filters")
        page.click("#grid")
        assert page.inner_text("#count") == f"{total} titres"
        page.click("#en")
        assert page.inner_text("#count") == f"{total} titles"
        assert page.locator("html").get_attribute("lang") == "en"
        assert "full movies" in page.inner_text(".intro").lower()
        page.click(".brand")
        page.wait_for_selector("#home")
        page.click("#next")
        page.click("#list")
        page.click("#filters")
        page.select_option("#genre","Science-fiction")
        page.select_option("#sort","title")
        page.fill("#query","Interstellar")
        page.click("#fr")
        assert page.inner_text("#count") == "1 titre"
        page.click("#en")
        assert page.input_value("#genre") == "Science-fiction"
        previous=page.evaluate("() => {window.oldDocument=true; return $('scene').dataset.id}")
        page.click(".brand img")
        page.wait_for_function("!window.oldDocument && document.querySelector('#scene')?.dataset.id")
        page.wait_for_url("**#accueil")
        assert page.evaluate("performance.getEntriesByType('navigation')[0].type==='reload'")
        assert page.evaluate("$('scene').dataset.id") != previous
        assert page.evaluate("Number(personalRatings.tt0816692)") == 8.5
        page.wait_for_function("document.querySelector('#query').value === ''")
        assert page.evaluate("current===0 && feature.textContent===filmTitle(featured[0])")
        assert page.is_hidden("#panel")
        assert page.locator("#grid").get_attribute("aria-pressed") == "true"
        assert page.inner_text("#count") == f"{total} titles"
        page.fill("#query", "batman")
        page.click(".brand")
        assert page.input_value("#query") == ""
        page.click("#details")
        assert "My rating on this device" in page.inner_text("dialog")
        page.keyboard.press("Escape")
        page.evaluate("scrollTo(0,720)")
        page.wait_for_selector("#top")
        page.click("#top")
        page.wait_for_function("scrollY === 0")
        page.wait_for_selector("#top",state="hidden")
        page.click('nav a[href="#statistiques"]')
        page.wait_for_selector("#metrics strong")
        assert "Average" in page.inner_text("#metrics")
        page.click(".brand")
        page.wait_for_selector("#home")
        page.reload()
        assert page.inner_text("#count") == f"{total} titles"
        page.click("#fr")
        assert page.inner_text("#count") == f"{total} titres"
        assert not errors, errors
        page.close()
        print("OK",width)
