"""Reprise de la collection, raccourci du quiz et économie de données."""
from pathlib import Path
import json
import shutil
import sys

from playwright.sync_api import sync_playwright, expect

url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8080/"
root = Path(__file__).resolve().parents[1]
rows = json.loads((root / "data/films.js").read_text().split("=", 1)[1].strip().rstrip(";"))
for row in rows:
    film = row["id"]
    html = (root / "film" / (film + ".html")).read_text()
    assert 'property="og:title"' in html and 'property="og:image"' in html
    assert f"#film/{film}" in html and f"/film/{film}.html" in html
    if row.get("still"):
        assert f'property="og:image" content="{row["still"]}"' in html
        assert "James Bond" not in html and "null" not in html
    else:
        assert film == "bond" or f"/poster/medium/{film}/img.jpg" in html

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    ctx = browser.new_context(viewport={"width":390,"height":840}, service_workers="block",
                              reduced_motion="reduce", is_mobile=True)
    ctx.add_init_script("Object.defineProperty(navigator, 'connection', {value:{saveData:true}})")
    images, errors = [], []
    def mock(route):
        if route.request.resource_type == "image":
            images.append(route.request.url)
            route.fulfill(content_type="image/svg+xml",
                          body='<svg xmlns="http://www.w3.org/2000/svg" width="210" height="315"/>')
        else:
            route.continue_()
    ctx.route("**/*", mock)
    ctx.on("weberror", lambda e: errors.append(str(e)))
    tab = ctx.new_page()
    tab.set_default_timeout(12000)
    tab.goto(url, wait_until="domcontentloaded")
    tab.wait_for_selector("#scene img")
    tab.click("#quickQuiz")
    expect(tab.locator("[data-choice]")).to_have_count(3)
    tab.keyboard.press("Escape")
    expect(tab.locator("#home")).to_be_visible()
    assert len([i for i in images if "/background/" in i]) <= 5
    assert not any("/medium/" in i for i in images)
    images.clear()
    tab.click('nav a[href="#collection"]')
    tab.wait_for_function("page==='collection' && document.querySelector('#results img[src]')?.naturalWidth")
    assert 2 <= len([i for i in images if "/poster/" in i]) <= 10, len(images)
    assert tab.locator('#results img[data-src]').count() > 23
    tab.click("#filters")
    tab.select_option("#genre", "Action")
    tab.select_option("#minimum","6")
    tab.select_option("#sort","year")
    tab.fill("#query","action")
    tab.locator("#query").blur()
    expect(tab.locator("#query")).to_have_value("action")
    tab.click("#filters")
    tab.evaluate("$('more').click()")
    assert tab.locator("#results .card").count() == 72
    tab.evaluate("""() => {
        const card = $('results').children[40];
        window.scrollTo(0, card.getBoundingClientRect().top + scrollY - 136);
    }""")
    anchor = tab.locator("#results .card").nth(40).get_attribute("data-id")
    card = '#results [data-id="' + anchor + '"]'
    tab.wait_for_selector(card + ' img[src]')
    pos = tab.evaluate("scrollY")
    tab.reload(wait_until="domcontentloaded")
    tab.evaluate("document.fonts.ready")
    print("scroll",pos,tab.evaluate("scrollY"))
    assert abs(tab.evaluate("scrollY") - pos) <= 2
    assert tab.input_value("#query") == "action" and tab.input_value("#sort") == "year"
    assert tab.input_value("#genre") == "Action" and tab.input_value("#minimum") == "6"
    assert tab.locator("#results .card").count() == 72
    tab.goto(url+"#accueil")
    expect(tab.locator("#stripAction")).to_have_text("Reprendre")
    tab.close()
    tab = ctx.new_page()
    tab.set_viewport_size({"width":1280,"height":840})
    tab.goto(url+"#collection",wait_until="domcontentloaded")
    tab.evaluate("document.fonts.ready")
    expect(tab.locator(card)).to_be_in_viewport()
    assert tab.input_value("#query") == "action"
    tab.locator(".brand").evaluate("el=>el.click()")
    expect(tab.locator("#home")).to_be_visible()
    tab.click('nav a[href="#collection"]')
    expect(tab.locator("#query")).to_have_value("")
    expect(tab.locator("#sort")).to_have_value("rating")
    assert tab.evaluate("scrollY===0")
    tab.goto(url+"film/tt0816692.html?lang=en",wait_until="commit")
    expect(tab.locator("#dialog-title")).to_have_text("Interstellar")
    expect(tab.locator("html")).to_have_attribute("lang","en")
    assert not errors,errors
    ctx.close()
    browser.close()
    print("Reprise, quiz depuis l'accueil, économie de données et aperçus OK")
