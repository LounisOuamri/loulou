"""Lecteur YouTube simulé, minuterie réelle du site pilotée par Playwright."""
from datetime import datetime, timezone, timedelta
from playwright.sync_api import sync_playwright, expect
from urllib.parse import urlsplit, parse_qs
import shutil
import sys

base = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8080/"
host = 'https://www.youtube-nocookie.com'
player = """<!doctype html><html lang="fr"><title>Test</title>
<style>body{background:#153444;color:white;font:20px sans-serif}</style>
<script>
const send=(event,info)=>parent.postMessage(JSON.stringify({event,info}),new URLSearchParams(location.search).get('origin'));
window.addEventListener('message', e=>{
  if (e.source !== parent) return;
  const {event,func}=JSON.parse(e.data);
  if(event==='listening') send('onReady');
  if(func==='mute'||func==='unMute'){
    document.body.textContent=func;
    send('infoDelivery',{muted:func==='mute'});
  }
  if(func==='playVideo' && document.body.textContent==='mute')send('onStateChange',1);
});
</script><body></body></html>"""


def run(browser, width, height, lang):
    phone = width < 1000
    page = browser.new_page(viewport={"width": width, "height": height},
        is_mobile=phone, has_touch=phone, service_workers='block', reduced_motion='no-preference')
    page.set_default_timeout(10000)
    page.add_init_script("""Object.defineProperty(navigator,'connection',
      {value:Object.assign(new EventTarget(),{saveData:false,effectiveType:'4g',downlink:20})});
      Object.defineProperty(document,'fullscreenEnabled',{value:false});""")
    urls, errors = [], []
    page.on('pageerror',lambda e:errors.append(str(e)))
    def intercept(route):
        if route.request.url.startswith(host):
            urls.append(route.request.url)
            return route.fulfill(content_type='text/html', body=player)
        if route.request.resource_type=='image':
            return route.fulfill(content_type='image/svg+xml',
                body='<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540"/>')
        route.continue_()
    page.route('**/*',intercept)
    now = datetime(2026,1,1,12,tzinfo=timezone.utc)
    page.clock.install(time=now)
    page.clock.pause_at(now+timedelta(minutes=1))
    page.goto(base+'?lang='+lang,wait_until="domcontentloaded")
    page.evaluate('document.fonts.ready')
    page.clock.run_for(250)
    page.evaluate('scheduleSlides()')
    first = page.evaluate('current')
    page.clock.run_for(3999)
    assert page.evaluate('current') == first
    page.clock.run_for(2)
    assert page.evaluate('current') == first+1
    assert not urls
    page.evaluate("""()=>{window.sample = [byId.get('tt0816692'),byId.get('tt1375666'),
                  moviesOnly.find(x=>!x.trailer)];openScreen(sample,0)}""")
    frame = page.locator('#screen iframe')
    sound = page.locator('#screenSound')
    check = page.locator('#screenTrailers')
    title = page.locator('#screenTitle')
    click = lambda name:page.evaluate("id=>$(id).click()",name)
    expect(check).to_have_attribute('aria-pressed','true')
    page.clock.run_for(1200)
    assert not urls
    for _ in range(4):
        click('screenNext')
        page.clock.run_for(160)
    click('screenPrev')
    click('screenAuto')
    assert not urls
    expect(title).to_have_text("Interstellar")
    def start():
        page.clock.run_for(1400)
        expect(frame).to_have_count(1)
        page.frame_locator('#screen iframe').locator('body').wait_for(state='attached')
        page.clock.run_for(1000)
        expect(frame).to_have_attribute('data-ready','true')
        expect(sound).to_be_hidden()
        page.clock.run_for(600)
        expect(sound).to_be_visible()
        assert page.evaluate('''()=>{const s=$("screen"),f=s.querySelector("iframe").getBoundingClientRect();
          return s.scrollWidth<=innerWidth+1 && s.scrollHeight<=innerHeight+1 &&
          f.width>=200 && f.height>=200 && f.top>=$("screenTrailers").getBoundingClientRect().bottom
          && f.bottom<=$("screenDetails").getBoundingClientRect().top+1;}''')
    start()
    assert len(urls)==1
    url = urlsplit(urls[0])
    assert url.path=='/embed/zSWdZVtXT7E' and parse_qs(url.query)['mute']==['1']
    click('screenSound')
    expect(page.frame_locator('#screen iframe').locator('body')).to_have_text('unMute')
    page.clock.run_for(4800)
    expect(title).to_have_text('Interstellar')
    page.frames[-1].evaluate("send('onStateChange',0)")
    expect(title).to_have_text("Inception")
    expect(frame).to_have_count(0)
    start()
    click('screenDetails')
    expect(frame).to_have_count(0)
    page.keyboard.press('Escape')
    page.clock.run_for(50)
    click('screenNext')
    click('screenAuto')
    n = len(urls)
    page.clock.run_for(3999)
    assert len(urls)==n and page.evaluate("$('screenTitle').textContent===filmTitle(sample[2])")
    page.clock.run_for(1)
    expect(title).to_have_text('Interstellar')
    click('screenAuto')
    page.clock.run_for(1400)
    page.frame_locator('#screen iframe').locator('body').wait_for(state='attached')
    page.frames[-1].evaluate("send('onError',150)")
    expect(frame).to_have_count(0)
    expect(page.locator('.screen-photo img')).to_be_visible()
    assert page.evaluate("document.querySelector('.screen-photo img').src===hdBackground(sample[0].id)")
    click('screenNext')
    page.clock.run_for(1450)
    expect(frame).to_have_count(1)
    page.evaluate("navigator.connection.saveData=true;navigator.connection.dispatchEvent(new Event('change'))")
    expect(check).to_be_disabled()
    expect(frame).to_have_count(0)
    click('screenPrev')
    n = len(urls)
    page.clock.run_for(5000)
    assert len(urls)==n
    page.evaluate("navigator.connection.saveData=false;navigator.connection.dispatchEvent(new Event('change'))")
    expect(check).to_be_enabled()
    click('screenTrailers')
    assert page.evaluate('read("trailers",true)===false')
    click('exitScreen')
    page.clock.run_for(60)
    expect(page.locator("#screen")).to_have_count(0)
    page.evaluate('openScreen(sample,0)')
    expect(check).to_have_attribute('aria-pressed','false')
    page.clock.run_for(5000)
    assert len(urls)==n
    click('screenTrailers')
    start()
    click('exitScreen')
    page.clock.run_for(100)
    expect(frame).to_have_count(0)
    assert not errors,errors
    print("Défilement 4 s, lecteur, son, fermeture, erreurs et réseau OK",width,lang)
    page.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    for layout in [(390,844,'fr'),(1366,820,'en'),(820,1180,'fr'),(667,375,'fr')]:
        run(browser,*layout)
    browser.close()
