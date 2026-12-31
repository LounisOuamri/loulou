"""Recherche, découverte, filmographie, visuels HD et quiz par niveau."""
import sys
import shutil
from playwright.sync_api import sync_playwright, expect

url = sys.argv[1] if len(sys.argv)>1 else "http://127.0.0.1:8080/"
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which("chromium"))
    p=browser.new_page(viewport={"width":390,"height":844}, is_mobile=True,
                       service_workers="block",reduced_motion="reduce")
    p.set_default_timeout(13000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    if "127.0.0.1" in url:
        p.route("**/*",lambda r:r.fulfill(content_type="image/svg+xml",body='<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="660"/>') if r.request.resource_type=="image" else r.continue_())
    p.goto(url,wait_until="domcontentloaded")
    p.wait_for_selector("#scene img[src*='/medium/']")
    p.click("#random")
    p.wait_for_selector(".panorama[src*='/medium/']")
    p.keyboard.press("Escape")
    p.fill("#query","thriller américain des années 2000")
    assert p.evaluate("results.length>0 && results.every(f=>f.year>=2000 && f.year<=2009 && f.genres.includes('Thriller') && origins[f.id].includes('United States'))")
    p.fill("#query","American thrillers from the 2000s under 2 hours")
    assert p.evaluate("results.length && results.every(f=>f.minutes<120 && f.year>=2000 && f.year<2010)")
    p.fill("#query","Interstellar")
    p.locator("#results .card").first.click()
    p.wait_for_selector(".portrait img")
    p.locator("[data-person='Christopher Nolan']").click()
    assert p.locator(".selection-grid .card").count()>2
    p.click(".return-film")
    p.keyboard.press("Escape")
    p.fill("#query","")
    p.click("#mood")
    p.click("[data-feel='3']")
    p.select_option("#moodGenre","Action")
    p.select_option("#moodTime","120")
    p.click("#findFilm")
    assert p.evaluate("byId.get($('pickDetails').dataset.id).minutes<=120 && byId.get($('pickDetails').dataset.id).genres.includes('Action')")
    p.click("#pickDetails")
    p.click(".selection-back")
    expect(p.locator("#pickDetails")).to_be_visible()
    p.keyboard.press("Escape")
    p.click("#quickQuiz")
    for level in ("easy","normal","expert"):
        p.select_option("#difficulty",level)
        expect(p.locator("[data-round]")).to_have_count(10)
        assert not p.locator("[data-cut=starsQuiz]").count()
    p.click("[data-cut=stillQuiz]")
    p.wait_for_selector(".still.loaded")
    assert p.evaluate("document.querySelector('dialog').scrollWidth<=innerWidth")
    assert not errors,errors
    print("Cinéma OK")
    browser.close()
