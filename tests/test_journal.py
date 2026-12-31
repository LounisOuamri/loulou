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
        # Simuler un nouvel ajout et un film revu, sans dates.
        if width == 1280:
            source = (Path(__file__).resolve().parents[1] / "data/films.js").read_text(encoding="utf8")
            page.route("**/data/films.js*", lambda route:route.fulfill(content_type="application/javascript",body=source+'\nfilms.find(f=>f.id==="tt0892769").recentOrder=1;films[1].recentOrder=2;'))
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
            function varied(list) {
                const last = new Map();
                for (const [i, f] of list.entries()) {
                    if (!f.saga) continue;
                    const previous = last.get(f.saga);
                    if (i - previous < 12 || Math.floor(previous / 36) === Math.floor(i / 36)) return false;
                    last.set(f.saga, i);
                }
                return true;
            }
            return results.length === films.length &&
              new Set(results.map(f => f.id)).size === films.length &&
              varied(results) && varied(featured);
        }""")
        first=page.evaluate("results[0].id")
        page.fill("#query","Batman")
        page.fill("#query","")
        assert page.evaluate("results[0].id")==first
        page.click("#random")
        expect(page.locator("#shareFilm")).to_be_visible()
        check_width()
        page.keyboard.press("Escape")
        page.click("a[href='#categories']")
        expect(page.locator(".category-card")).to_have_count(page.evaluate("genres.length"))
        assert page.evaluate("Array.from(document.querySelectorAll('.category-card strong'), e => e.textContent).every((g,i)=>g===genres[i])")
        check_width()
        page.select_option("#category-sort", "size")
        assert page.evaluate("""()=> {
            const sizes = [...document.querySelectorAll('.category-card span')].map(x=>parseInt(x.textContent));
            return sizes.every((n,i)=>n>0 && (!i || sizes[i-1]>=n));
        }""")
        page.locator(".category-card").filter(has_text="Science-fiction").click()
        expect(page.locator("#heading")).to_have_text("Science-fiction")
        assert page.evaluate("""results.length===films.filter(f=>f.genres?.includes('Science-fiction')).length &&
          results.every((f,i)=>f.genres.includes('Science-fiction') && (!i || (results[i-1].rating??-1)>=(f.rating??-1)))""")
        page.click("#filters")
        page.select_option("#sort","old")
        page.click("#reset")
        assert page.input_value("#sort")=="rating"
        page.click("#en")
        expect(page.locator("#heading")).to_have_text("Sci-Fi")
        page.click("#context a")
        expect(page.locator("#heading")).to_have_text("Categories")
        check_width()
        page.click("#fr")
        page.click("a[href='#top50']")
        expect(page.locator(".rank")).to_have_count(50)
        assert page.locator(".rank").all_text_contents() == [f"{i:02d}" for i in range(1,51)]
        assert page.is_hidden("#more")
        assert page.evaluate("topFifty.every((f,i)=>!f.type&&(!i || topFifty[i-1].rating>=f.rating))")
        page.click("#list")
        check_width()
        page.click("#grid")
        page.locator("#results button").first.click()
        film=page.inner_text("#dialog-title")
        page.click("#shareFilm")
        link=page.evaluate("sharedUrl")
        assert "/film/tt" in link and link.endswith(".html?lang=fr")
        page.locator("[data-suggestion]").first.click()
        assert page.inner_text("#dialog-title")!=film
        page.keyboard.press("Escape")
        page.goto(link)
        expect(page.locator("#dialog-title")).to_have_text(film)
        page.keyboard.press("Escape")
        page.click("a[href='#recents']")
        expect(page.locator("#context")).to_be_visible()
        if width==1280:
            expect(page.locator(".caption time")).to_have_count(0)
            assert page.evaluate("results[0]===films[1] && results[1].id==='tt0892769'")
        else:
            assert page.evaluate("results.map(f=>f.id)") == [
                "tt33764258","tt12042730","tt0477348","tt0892769",
                "tt35420252","tt12299608","tt9619824"
            ]
            assert page.locator(".caption time").count()==0
        assert page.evaluate("new Set(results).size===results.length")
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
        expect(page.locator("#highlights strong")).to_have_count(4)
        page.locator(".bars button").nth(7).click()
        expect(page.locator("#rangeSummary")).to_contain_text("%")
        assert page.evaluate("[...document.querySelectorAll('.bars b')].reduce((s,e)=>s+Number(e.textContent),0)===moviesOnly.filter(f=>f.rating!=null).length")
        page.click('[data-mode="decades"]')
        assert page.evaluate("[...document.querySelectorAll('.bars b')].reduce((s,e)=>s+Number(e.textContent),0)===moviesOnly.filter(f=>f.year).length")
        count = int(page.inner_text('.bars button[aria-pressed="true"] b'))
        page.click("#showRange")
        expect(page.locator(".selection-grid .card")).to_have_count(count)
        check_width()
        card = page.locator(".selection-grid .card").nth(12)
        card.scroll_into_view_if_needed()
        y = page.evaluate("dialog.scrollTop")
        card.evaluate("el=>window.selectedCard=el")
        card.click()
        expect(page.locator(".selection-back")).to_be_visible()
        page.evaluate("dialog.scrollTop=dialog.scrollHeight")
        expect(page.locator("dialog form button")).to_be_in_viewport()
        page.click(".selection-back")
        expect(card).to_be_focused()
        assert page.evaluate("document.activeElement===window.selectedCard")
        assert abs(page.evaluate("dialog.scrollTop") - y) < 2
        page.keyboard.press("Escape")
        for panel in page.locator("#insights .ranking").all():
            row = panel.locator(".stat-line").first
            count = int(row.locator("b").inner_text())
            row.click()
            expect(page.locator(".selection-grid .card")).to_have_count(count)
            assert page.evaluate("""()=> {
                const list = [...document.querySelectorAll('.selection-grid .card')].map(e=>byId.get(e.dataset.id));
                return list.every((f,i)=>!i || sorts.rating(list[i-1], f)<=0);
            }""")
            page.keyboard.press("Escape")
        page.click('[data-mode="ratings"]')
        check_width()
        page.click("#en")
        assert "Production countries" in page.inner_text("#insights")
        assert page.locator(".recap-banner select").count()==0
        expect(page.locator("#recap")).to_have_text("Start Replay")
        page.click("#recap")
        if width==1280:
            year=page.evaluate("releaseYears.find(y=>moviesOnly.filter(f=>String(f.year)===y).length===1)")
            page.select_option("#replayYear",year)
            expect(page.locator("#dialog-title")).to_have_text("1 film.")
            assert not page.locator("[data-format=quiz]").count()
        steps=page.locator("[data-scene]").count()
        assert not page.locator("[data-round]").count()
        assert steps>=5
        if width==320:
            assert steps==10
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
    expect(page.locator(".rank")).to_have_count(50)
    assert page.evaluate("films.length>=497")
    assert page.evaluate("async()=>!(await caches.match('admin.html'))")
    print("Hors ligne OK")
