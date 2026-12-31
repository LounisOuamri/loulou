"""Chronologie, comparaison, images et progression du quiz, en français et en anglais."""
import shutil
import sys
from playwright.sync_api import expect, sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8080/"


def check_layout(page):
    assert page.evaluate("""document.documentElement.scrollWidth<=innerWidth &&
        (!dialog.open || dialog.scrollWidth <= dialog.clientWidth+1)""")


def test(browser, width, lang):
    page = browser.new_page(viewport={"width": width, "height": 790}, service_workers="block",
                            reduced_motion="reduce", is_mobile=width < 700)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.set_default_timeout(15000)
    page.add_init_script("""Object.defineProperty(navigator,'connection',
                        {value:{effectiveType:'4g',downlink:12,saveData:false}})""")
    page.route("**/*", lambda route: route.fulfill(
        content_type="image/svg+xml",
        body='<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270"/>'
    ) if route.request.resource_type == "image" else route.continue_())
    page.goto(url + ("&" if "?" in url else "?") + "lang=" + lang, wait_until="domcontentloaded")
    page.wait_for_selector("#scene img")
    check_layout(page)
    page.evaluate("""() => {
      const load=loadVisual;
      window.upgrades=[];
      loadVisual=(url,...args)=>{
        if(url.includes('/background/medium/')) upgrades.push(url);
        return load(url,...args);
      };
      for(let i=0;i<17;i++) $('next').click();
      $('rotation').click();
    }""")
    page.wait_for_function("""document.querySelector('#scene img:last-child')?.src===hdBackground(featured[current].id)""")
    assert page.evaluate("new Set(upgrades).size<6")
    expect(page.locator("#openTimeline")).to_be_hidden()
    page.click("#moreTools")
    page.click("#openTimeline")
    check_layout(page)
    assert page.locator(".year-strip button").count() == page.evaluate("releaseYears.length")
    page.select_option("#releaseYear", "2014")
    assert page.evaluate("""()=> {
        const batch=[...document.querySelectorAll('.year-films button')].map(b=>byId.get(b.dataset.id));
        return batch.length===moviesOnly.filter(f=>f.year===2014).length &&
          batch.every((f,i)=>f.year===2014 && (!i || sorts.rating(batch[i-1],f)<=0));
    }""")
    page.click("#yearBack")
    page.click("#yearNext")
    page.click(".year-films [data-id=tt0816692]")
    page.wait_for_selector(".sheet .panorama")
    check_layout(page)
    page.click("#compareFilm")
    expect(page.locator(".duo [data-id]").first).to_have_attribute("data-id", "tt0816692")
    page.click("#compareBack")
    page.click(".selection-back")
    expect(page.locator("#releaseYear")).to_have_value("2014")
    page.click("[data-year='2010']")
    expect(page.locator("#releaseYear")).to_have_value("2010")
    page.keyboard.press("Escape")
    page.click("#openCompare")
    check_layout(page)
    expect(page.locator("#sharedFacts")).to_contain_text("Christopher Nolan")
    expect(page.locator("#comparison mark").first).to_have_text("Christopher Nolan")
    page.click("[data-change='1']")
    page.fill("#compareSearch", "Interstellar")
    assert not page.locator("[data-pick=tt0816692]").count()
    page.fill("#compareSearch", "Get Out")
    page.click("[data-pick=tt5052448]")
    check_layout(page)
    expect(page.locator("#comparison dl dt")).to_have_count(7)
    expect(page.locator("#comparison .delta")).to_have_count(3)
    expect(page.locator("#sharedFacts")).not_to_contain_text("Christopher Nolan")
    page.click("#differenceMode")
    expect(page.locator("#comparison mark")).to_have_count(0)
    expect(page.locator("#differenceMode")).to_have_attribute("aria-pressed","true")
    page.click("#differenceMode")
    page.click(".duo [data-id=tt5052448]")
    page.click(".selection-back")
    expect(page.locator(".duo [data-id]").last).to_have_attribute("data-id", "tt5052448")
    page.keyboard.press("Escape")
    # Conserver les solutions de cette partie aléatoire dans le navigateur de test.
    page.evaluate("""() => {
        const draw=drawQuestions;
        drawQuestions=(...args)=>{
          const rounds=draw(...args);
          window.solutions=Object.fromEntries(rounds.map(q=>[q.theme,q.answer]));
          return rounds;
        };
    }""")
    page.click("#quickQuiz")
    expect(page.locator("#quizTimer")).to_have_attribute("aria-pressed", "false")
    page.click("#quizTimer")
    page.wait_for_function("$('timerValue').textContent!=='00:00'")
    for i in range(10):
        page.evaluate("""i=>[...document.querySelectorAll('[data-choice]')].find(b=>
            (b.querySelector('span').textContent===solutions[$('cut').dataset.theme])===(i!==3)
        ).click()""", i)
        if i in (2, 3, 9):
            assert page.inner_text("#cutPosition").endswith(str({2: 3, 3: 0, 9: 6}[i]))
            check_layout(page)
        page.click("#after")
    expect(page.locator(".quiz-best")).to_contain_text("9/10")
    expect(page.locator(".quiz-records b").first).to_have_text("6")
    assert page.evaluate("read('quiz.'+difficulty+'.all.10',{}).streak===6")
    check_layout(page)
    page.click("#repeatCut")
    expect(page.locator("#quizTimer")).to_have_attribute("aria-pressed", "true")
    page.click("#quizTimer")
    page.click("#after")
    page.click("[data-cut=ending]")
    expect(page.locator(".quiz-best")).to_contain_text("9/10")
    expect(page.locator(".quiz-records b")).to_have_count(1)
    page.keyboard.press("Escape")
    assert not errors, errors
    page.unroute_all(behavior="wait")
    page.close()
    print("Chronologie, comparaison, HD et quiz OK", lang, width)


with sync_playwright() as pw:
    chromium = pw.chromium.launch(executable_path=shutil.which("chromium"))
    for size, language in [(320, "fr"), (1440, "en")]:
        test(chromium, size, language)
    chromium.close()
