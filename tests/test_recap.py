"""Ciné Replay interactif, quiz, gestes et export sans images externes."""
from playwright.sync_api import sync_playwright, expect
import shutil
import sys
from tempfile import TemporaryDirectory
from pathlib import Path

url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8080/"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    for width, height in [(390,844),(1366,768)]:
        page = browser.new_page(viewport={"width":width,"height":height}, has_touch=True,
                                reduced_motion="reduce", service_workers="block")
        page.set_default_timeout(7500)
        errors=[]
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.route("**/*", lambda route:route.abort() if route.request.resource_type=="image" else route.continue_())
        page.goto(url+"#bilan")
        expect(page.locator("#cut")).to_be_visible()
        assert page.locator("dialog").bounding_box()["width"]==width
        assert page.locator("dialog").bounding_box()["height"]==height
        first=page.locator(".fan .art span").first.inner_text()
        page.click(".fan-tip")
        assert page.locator(".fan .art span").first.inner_text()!=first
        page.keyboard.press("ArrowRight")
        page.click("[data-unit='2']")
        assert "h" not in page.inner_text("#readout")
        page.eval_on_selector("#cutStage","""el=>{
         for(const [type,x] of [['touchstart',255],['touchend',55]]){
           const t=new Touch({identifier:1,target:el,clientX:x,clientY:255});
           el.dispatchEvent(new TouchEvent(type,{touches:type==='touchstart'?[t]:[],changedTouches:[t],bubbles:true}));
         }
        }""")
        page.click("[data-rank='1']")
        expect(page.locator("[data-rank='1']")).to_have_attribute("aria-pressed","true")
        page.click("#autoCut")
        expect(page.locator("#autoCut")).to_have_attribute("aria-pressed","true")
        page.click("#autoCut")
        expect(page.locator("[data-round]")).to_have_count(0)
        page.click("[data-cut=opening]")
        page.click("[data-format=quiz]")
        expect(page.locator("[data-scene]")).to_have_count(11)
        expect(page.locator("[data-choice]")).to_have_count(3)
        assert not page.locator("[data-cut=opening], .stub, .fan, #readout, .cut-ranking").count()
        assert not page.is_visible("#autoCut")
        seen=set()
        rounds=page.locator("[data-round]").evaluate_all("els=>els.map(e=>e.dataset.scene)")
        assert len(rounds)==10
        for step in rounds:
            page.click(f"[data-scene='{step}']")
            seen.add(page.locator("#cut").get_attribute("data-question"))
            assert page.locator("[data-choice]").count()==3
            assert len(set(page.locator("[data-choice] span").all_text_contents()))==3
            if page.locator(".still").count():
                page.wait_for_selector(".still.missing")
            prompt=page.inner_text("#dialog-title")
            hint=page.inner_text(".quiz-clue")
            page.locator("[data-choice]").first.click()
            assert page.inner_text("#dialog-title")==prompt
            assert page.inner_text(".quiz-clue")==hint
            expect(page.locator(".right")).to_have_count(1)
            expect(page.locator("[data-choice]:disabled")).to_have_count(3)
        assert len(seen)==10
        page.locator("[data-round]").first.click()
        expect(page.locator(".right")).to_have_count(1)
        page.click("[data-cut=ending]")
        expect(page.locator("#dialog-title")).to_contain_text("/10")
        with TemporaryDirectory() as tmp:
            with page.expect_download() as pending:
                page.click("#downloadTicket")
            path=Path(tmp)/"ticket.png"
            pending.value.save_as(path)
            data=path.read_bytes()
            assert data[:8]==b"\x89PNG\r\n\x1a\n"
            assert int.from_bytes(data[16:20],"big")==1080 and int.from_bytes(data[20:24],"big")==1500
        page.click("#repeatCut")
        expect(page.locator("[data-choice]:enabled")).to_have_count(3)
        for question in page.locator("[data-round]").all():
            question.click()
            assert page.locator("#cut").get_attribute("data-question") not in seen
        expect(page.locator("[data-choice]:enabled")).to_have_count(3)
        page.keyboard.press("Escape")
        page.wait_for_url("**#statistiques")
        expect(page.locator("dialog")).to_be_hidden()
        expect(page.locator("#recap")).to_have_text("Lancer le Replay")
        assert not page.locator(".recap-banner select").count()
        page.click("#en")
        page.click("#playQuiz")
        page.wait_for_url("**#quiz")
        expect(page.locator("[data-scene]")).to_have_count(11)
        expect(page.locator("#after")).to_contain_text("Skip")
        expect(page.locator("[data-choice]")).to_have_count(3)
        page.locator("[data-choice]").first.click()
        result=page.inner_text("#liveScore")
        assert result in ("Score 0/10","Score 1/10")
        page.click("[data-cut=ending]")
        page.click("#catchUp")
        expect(page.locator("[data-choice]:enabled")).to_have_count(3)
        page.keyboard.press("Escape")
        page.wait_for_url("**#statistiques")
        page.click("#recap")
        page.click("[data-format=chill]")
        expect(page.locator("[data-scene]")).to_have_count(10)
        page.keyboard.press("ArrowRight")
        expect(page.locator("#autoCut")).to_have_attribute("aria-pressed","true")
        page.click("#autoCut")
        page.click("[data-cut=cast]")
        expect(page.locator(".choices")).to_have_count(0)
        page.click("[data-cut=eras]")
        page.click("[data-rank='1']")
        page.click("[data-cut=franchises]")
        page.click("[data-rank='2']")
        page.click("[data-cut=opening]")
        page.click("[data-format=full]")
        page.keyboard.press("ArrowRight")
        expect(page.locator("#cut")).to_have_attribute("data-theme","clock")
        page.click("dialog form button")
        expect(page.locator("dialog")).to_be_hidden()
        assert not errors,errors
        page.close()
        print("Replay OK",width)
