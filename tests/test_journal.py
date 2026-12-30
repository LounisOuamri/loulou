"""Sélections, partage, bilans et consultation hors ligne."""
import json
import shutil
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8080/"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    for width in (320, 1280):
        context = browser.new_context(viewport={"width": width, "height": 860}, reduced_motion="reduce", service_workers="block")
        page = context.new_page()
        page.set_default_timeout(9000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.add_init_script("Object.defineProperty(navigator,'share',{value:async data=>window.sharedUrl=data.url})")
        page.route("**/*", lambda route: route.abort() if route.request.resource_type=="image" else route.continue_())
        # Injecter une date fictive uniquement dans le navigateur.
        if width == 1280:
            source = (Path(__file__).resolve().parents[1] / "data/films.js").read_text(encoding="utf8")
            page.route("**/data/films.js*", lambda route:route.fulfill(content_type="application/javascript",body=source+'\nfilms[0].watched="2024-01-08";films[1].watched="2025-09-01";'))
        page.goto(url)
        assert page.locator('a[href="admin.html"], a[href*="typeform"]').count()==0

        def check_width():
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),page.url
            assert page.evaluate("!document.querySelector('dialog').open || document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth+1"),page.url

        check_width()
        order=page.evaluate("results.slice(0,12).map(f=>f.id)")
        page.reload()
        assert not set(order).intersection(page.evaluate("results.slice(0,12).map(f=>f.id)"))
        assert page.evaluate("""() => {
            const positions=new Map(results.map((f,i)=>[f.id,i]));
            return results.length===films.length && positions.size===films.length &&
            [...sagas.values()].every(group=>group.every((f,i)=>positions.get(f.id)===positions.get(group[0].id)+i));
        }""")
        first=page.evaluate("results[0].id")
        page.fill("#query","Batman")
        page.fill("#query","")
        assert page.evaluate("results[0].id")==first
        page.click("#random")
        expect(page.locator("#shareFilm")).to_be_visible()
        check_width()
        page.keyboard.press("Escape")
        page.click("a[href='#top10']")
        expect(page.locator(".rank")).to_have_count(10)
        assert page.evaluate("topTen.every((f,i)=>!f.type&&(!i || topTen[i-1].rating>=f.rating))")
        page.click("#list")
        check_width()
        page.click("#grid")
        page.locator("#results button").first.click()
        film=page.inner_text("#dialog-title")
        page.click("#shareFilm")
        link=page.evaluate("sharedUrl")
        assert "#film/tt" in link
        page.locator("[data-suggestion]").first.click()
        assert page.inner_text("#dialog-title")!=film
        page.keyboard.press("Escape")
        page.goto(link)
        expect(page.locator("#dialog-title")).to_have_text(film)
        page.keyboard.press("Escape")
        page.click("a[href='#recents']")
        expect(page.locator("#context")).to_be_visible()
        if width==1280:
            expect(page.locator(".caption time")).to_have_count(2)
            assert "2025" in page.locator(".caption time").first.inner_text()
        else:
            assert page.locator(".card").count()>=1
        page.click("a[href='#sagas']")
        expect(page.locator(".saga-card").first).to_be_visible()
        assert page.locator(".saga-card").count()>=30
        page.fill("#query","John Wick")
        page.locator(".saga-card").first.click()
        expect(page.locator("#heading")).to_have_text("John Wick")
        assert page.evaluate("results.every((f,i)=>f.saga==='John Wick'&&(!i||results[i-1].year<=f.year))")
        check_width()
        page.click("nav a[href='#statistiques']")
        expect(page.locator(".bars b")).to_have_count(10)
        assert page.evaluate("[...document.querySelectorAll('.bars b')].reduce((s,e)=>s+Number(e.textContent),0)===moviesOnly.filter(f=>f.rating!=null).length")
        check_width()
        page.click("#en")
        assert "Production countries" in page.inner_text("#insights")
        assert page.locator(".recap-banner select").count()==0
        expect(page.locator("#recap")).to_have_text("Start Replay")
        page.click("#recap")
        if width==1280:
            page.select_option("#replayYear","2024")
            expect(page.locator("#dialog-title")).to_have_text("1 film.")
            assert not page.locator("[data-format=quiz]").count()
        steps=page.locator("[data-scene]").count()
        assert steps>=5
        if width==320:
            assert steps==13
        for step in range(steps):
            expect(page.locator(".lit")).to_have_count(step+1)
            check_width()
            page.click("#after")
        expect(page.locator("dialog")).to_be_hidden()
        page.click("#install")
        expect(page.locator("dialog")).to_contain_text("Android")
        assert not errors,errors
        context.close()
        print("Journal OK",width)

    context=browser.new_context()
    page=context.new_page()
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_function("navigator.serviceWorker.controller!==null",timeout=25000)
    assert page.evaluate("async()=>{const m=await (await fetch('manifest.webmanifest')).json();return m.display==='standalone' && m.icons.some(i=>i.sizes==='512x512')}")
    context.set_offline(True)
    page.goto(url+"?lang=en#top10",wait_until="domcontentloaded")
    expect(page.locator(".rank")).to_have_count(10)
    assert page.evaluate("films.length>=497")
    assert page.evaluate("async()=>!(await caches.match('admin.html'))")
    print("Hors ligne OK")
