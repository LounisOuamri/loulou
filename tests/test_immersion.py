"""Correction orthographique, parcours au clavier et salle tactile."""
from playwright.sync_api import sync_playwright, expect
import shutil
import sys

base = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8080/"


def check(browser, width, height):
    touch = width < 1000
    p = browser.new_page(viewport={"width": width, "height": height}, is_mobile=touch,
                         has_touch=touch, service_workers="block", reduced_motion="reduce")
    p.set_default_timeout(18000)
    errors = []
    p.on("pageerror", lambda error: errors.append(str(error)))
    p.route("**/*", lambda route: route.fulfill(content_type="image/svg+xml", body=(
        '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="480"/>'
    )) if route.request.url.startswith("https:") else route.continue_())
    if touch:
        p.add_init_script("Object.defineProperty(document,'fullscreenEnabled',{value:false})")
    p.goto(base + "#collection", wait_until="domcontentloaded")
    p.evaluate("document.fonts.ready")
    for query in ["Interstelar", "intersetllar", "Hassan Nyia", "les expules"]:
        p.fill("#query", query)
        expect(p.locator("#similarHint")).to_be_visible()
        expect(p.locator("#results .card")).to_have_count(1)
    p.fill("#query", "Interstelar")
    expect(p.locator("#match-0")).to_contain_text("Interstellar")
    p.keyboard.press("ArrowDown")
    p.keyboard.press("Enter")
    expect(p.locator("#dialog-title")).to_have_text("Interstellar")
    p.keyboard.press("Escape")
    p.click("#filters")
    p.select_option("#genre", "Comédie")
    expect(p.locator("#results .card")).to_have_count(0)
    expect(p.locator("#immersive")).to_be_disabled()
    p.select_option("#genre", "")
    p.click("#filters")
    p.fill("#query", "المطرودون")
    expect(p.locator("#similarHint")).to_be_hidden()
    expect(p.locator("#results .card")).to_have_count(1)
    p.click("#immersive")
    expect(p.locator("#screenTitle")).to_have_text("Les Expulsés")
    expect(p.locator("#screenNext")).to_be_hidden()
    p.click("#exitScreen")
    expect(p.locator("#screen")).to_have_count(0)
    p.fill("#query", "Cristopher Nolan")
    assert p.evaluate("results.length>5 && results.every(f=>searchable.get(f.id).includes('nolan'))")
    p.fill("#query", "Christopher Nolan")
    expect(p.locator("#similarHint")).to_be_hidden()
    p.keyboard.press("Escape")
    p.locator("#results .card").first.focus()
    p.keyboard.press("ArrowRight")
    expect(p.locator("#results .card").nth(1)).to_be_focused()
    p.keyboard.press("Home")
    expect(p.locator("#results .card").first).to_be_focused()
    names = p.evaluate("results.filter(f=>!f.type).map(filmTitle)")
    p.focus("#immersive")
    p.keyboard.press("Enter")
    title = p.locator("#screenTitle")
    expect(title).to_have_text(names[0])
    assert p.evaluate("$('screen').scrollWidth<=innerWidth+1 && $('screen').open")
    p.keyboard.press("ArrowLeft")
    expect(title).to_have_text(names[-1])
    p.keyboard.press("Home")
    if touch:
        p.locator("#screenTitle").evaluate("""el=>{
          for(const [type,x] of [['touchstart',220],['touchend',70]]){
            const t=new Touch({identifier:0,target:el,clientX:x,clientY:320});
            el.dispatchEvent(new TouchEvent(type,{touches:type==='touchstart'?[t]:[],changedTouches:[t],bubbles:true}));
          }
        }""")
    else:
        p.keyboard.press("ArrowRight")
    expect(title).to_have_text(names[1])
    p.click("#screenAuto")
    expect(p.locator("#screenAuto")).to_have_attribute("aria-pressed","true")
    p.click("#screenDetails")
    expect(p.locator("#dialog-title")).to_have_text(names[1])
    p.keyboard.press("ArrowRight")
    expect(p.locator("#dialog-title")).to_have_text(names[2])
    p.keyboard.press("Escape")
    expect(title).to_have_text(names[2])
    expect(p.locator("#screenAuto")).to_have_attribute("aria-pressed","false")
    p.keyboard.press("Escape")
    expect(p.locator("#screen")).to_have_count(0)
    expect(p.locator("#immersive")).to_be_focused()
    expect(p.locator("#query")).to_have_value("Christopher Nolan")
    p.click("#en")
    p.click("#immersive")
    expect(p.locator("#screenDetails")).to_have_text("View details")
    p.click("#exitScreen")
    assert not errors, errors
    p.close()
    print("Correction, clavier et immersion OK", width)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    for size in [(320, 680), (820,1180), (1366, 820)]:
        check(browser,*size)
    browser.close()
