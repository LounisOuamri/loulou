"""Bannière, défilement et survol avec des images locales de test."""
import shutil
import sys
from playwright.sync_api import sync_playwright, expect

url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8080/"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    page = browser.new_page(viewport={"width": 1366, "height": 850}, service_workers="block")
    page.add_init_script("Object.defineProperty(navigator, 'connection', {value:{effectiveType:'4g',downlink:12,saveData:false}})")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/*", lambda route: route.fulfill(
        content_type="image/svg+xml",
        body='<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270"/>'
    ) if route.request.resource_type == "image" else route.continue_())
    page.goto(url, wait_until="domcontentloaded")
    expect(page.locator(".suggestion-label")).to_have_text("Suggestions aléatoires")
    page.wait_for_function("frames.size === 4 && [...frames.values()].every(frame=>frame.img.naturalWidth)")
    page.wait_for_function("current === 1", timeout=6500)
    page.click("#rotation")
    page.evaluate("""() => {
        for (let i=0;i<15;i++) $('next').click();
        for (let i=0;i<8;i++) $('prev').click();
    }""")
    page.wait_for_function("""current===8 && frames.size===4 &&
        document.querySelectorAll('#scene img').length===1 &&
        document.querySelector('#scene img').dataset.id===featured[8].id""")
    assert page.evaluate("!window.synopses")
    page.evaluate("detail(byId.get('tt0816692'))")
    page.wait_for_function("!!window.synopses")
    page.keyboard.press("Escape")
    assert page.evaluate("moviesOnly.filter(f=>window.synopses[f.id]?.every(Boolean)).length>=493")
    assert page.evaluate("getComputedStyle(document.body).fontFamily.includes('Montserrat')")
    page.locator(".card").first.hover()
    page.wait_for_function("Number(getComputedStyle(document.querySelectorAll('.card')[1]).opacity)<0.65")
    assert page.evaluate("getComputedStyle(document.querySelector('.card')).opacity==='1'")
    page.emulate_media(reduced_motion="reduce")
    page.evaluate("scrollTo(0, 0)")
    page.click("#next")
    assert page.evaluate("paused && !$('flare').getAnimations().length")
    assert not errors, errors
    page.unroute_all(behavior="wait")
    browser.close()
    print("Bannière et survol OK")
