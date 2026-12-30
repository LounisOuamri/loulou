"""Accueil, suggestions et création locale des stories de quiz."""
import shutil
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect

url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8080/"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    tab = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True,
                           has_touch=True, reduced_motion="reduce", service_workers="block")
    errors = []
    tab.on("pageerror", lambda err: errors.append(str(err)))
    tab.set_default_timeout(16000)
    tab.route("**/*", lambda r: r.abort() if r.request.resource_type == "image" else r.continue_())
    tab.goto(url, wait_until="domcontentloaded")
    expect(tab.locator("#results .card")).to_have_count(12)
    assert tab.evaluate("document.documentElement.scrollWidth<=innerWidth")
    tab.tap("#strip-next")
    tab.wait_for_function("$('results').scrollLeft>0")
    tab.tap("#strip-prev")
    tab.wait_for_function("$('results').scrollLeft===0")
    tab.fill("#query", "nolan")
    expect(tab.locator("#matches")).to_contain_text("Christopher Nolan")
    tab.keyboard.press("ArrowDown")
    tab.keyboard.press("Enter")
    assert tab.input_value("#query") == "Christopher Nolan"
    assert tab.evaluate("results.length>1 && results.every(f=>searchable.get(f.id).includes('christopher nolan'))")
    tab.fill("#query", "interstel")
    tab.tap("#match-0")
    expect(tab.locator("#dialog-title")).to_have_text("Interstellar")
    tab.keyboard.press("Escape")
    tab.fill("#query", "tom cruise")
    expect(tab.locator("#matches")).to_contain_text("Tom Cruise")
    tab.keyboard.press("Escape")
    expect(tab.locator("#matches")).to_be_hidden()
    assert tab.input_value("#query") == "tom cruise"
    tab.fill("#query", "")
    tab.tap('#strip-nav a')
    expect(tab.locator("#results .card")).to_have_count(36)
    assert tab.evaluate("getComputedStyle(document.querySelector('.caption strong')).webkitLineClamp==='2'")
    tab.tap('nav [href="#statistiques"]')
    assert tab.locator("#storyTicket,#createStory").count() == 0
    tab.click("#recap")
    tab.click("[data-format=chill]")
    tab.click("[data-cut=ending]")
    assert not tab.locator("#storyTicket").count()
    tab.keyboard.press("Escape")
    tab.click("#playQuiz")
    expect(tab.locator("[data-choice]")).to_have_count(3)
    tab.evaluate("""() => {
        for (const button of document.querySelectorAll('[data-round]')) {
            button.click();
            document.querySelector('[data-choice]').click();
        }
        document.querySelector('[data-cut=ending]').click();
    }""")
    score = tab.locator("#dialog-title").text_content().replace(" ", "")
    assert score.endswith("/10")
    tab.click("#storyTicket")
    expect(tab.locator("#storyThemes button")).to_have_count(3)
    tab.fill("#storyName", "   ")
    assert not tab.locator("#saveStory[href]").count()
    tab.fill("#storyName", "Test")
    tab.fill("#storyName", "Éloïse")
    images = set()
    with TemporaryDirectory() as tmp:
        for design in ("premiere", "neon", "retro"):
            tab.tap(f"[data-design={design}]")
            tab.wait_for_selector("#saveStory[href]")
            description = tab.get_attribute(".story-frame canvas", "aria-label")
            assert score in description and "Éloïse" in description
            assert tab.evaluate("$('storyDialog').scrollWidth <= $('storyDialog').clientWidth")
            with tab.expect_download() as pending:
                tab.click("#saveStory")
            path = Path(tmp) / (design + ".png")
            pending.value.save_as(path)
            data = path.read_bytes()
            assert data[:8] == b"\x89PNG\r\n\x1a\n"
            assert int.from_bytes(data[16:20], "big") == 1080
            assert int.from_bytes(data[20:24], "big") == 1920
            images.add(data)
    assert len(images) == 3
    # Aucun envoi. Le navigateur de test simule le partage de fichier.
    tab.evaluate("""() => {
        Object.defineProperty(navigator,'canShare',{value:({files})=>files.length===1});
        Object.defineProperty(navigator,'share',{value:async({files})=>window.fileSent=files[0]});
    }""")
    tab.fill("#storyName", "Lou")
    tab.click("#sendStory")
    assert tab.evaluate("fileSent.type==='image/png' && fileSent.name.includes('retro') && fileSent.size>1000")
    tab.keyboard.press("Escape")
    expect(tab.locator("#storyDialog")).to_have_count(0)
    expect(tab.locator("#cut")).to_have_attribute("data-theme","ending")
    assert tab.evaluate("![localStorage,sessionStorage].some(s=>JSON.stringify(s).includes('Éloïse'))")
    assert not errors, errors
    tab.unroute_all(behavior="wait")
    browser.close()
    print("Découverte, recherche, quiz, trois images et partage simulé OK")
