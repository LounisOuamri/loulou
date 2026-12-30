"""Parcours propriétaire. GitHub, Cinemeta et les affiches sont simulés."""
import base64
import json
from pathlib import Path
import shutil
import sys
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright, expect

url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8080/"
repo = "/repos/LounisOuamri/loulou"
file = repo + "/contents/data/films.js"
source = (Path(__file__).resolve().parents[1] / "data/films.js").read_text(encoding="utf8")
token = "github_pat_" + "x" * 50
owner = 138895474
new_id = "tt999999991"
sequel = {"id": new_id, "name": "John Wick: Chapitre inédit", "year": 2018,
          "genres": ["Adventure", "Action"], "description":"An independent test synopsis.", "runtime": "131 min", "country": "France, Italy", "director": ["A. Test"]}
first = {"id": "tt999999992", "name": "L’Étoile", "year": 2005}
second = {"id": "tt999999993", "name": "L’Étoile II", "year": 2009}
fixtures = {m["id"]: m for m in [sequel, first, second]}


def read_rows(text):
    return json.loads(text.split("=", 1)[1].strip().rstrip(";"))


def run(browser, width):
    page = browser.new_page(viewport={"width": width, "height": 900}, is_mobile=width < 600)
    page.set_default_timeout(6000)
    errors, writes = [], []
    state = {"id": 1, "source": source, "version": 0, "conflict": False}
    page.on("pageerror", lambda err: errors.append(str(err)))

    def intercept(route):
        req = route.request
        uri = urlsplit(req.url)
        if uri.hostname != "api.github.com":
            assert "authorization" not in req.headers and token not in req.url
        if req.resource_type == "image":
            return route.abort()
        if uri.hostname == "v3-cinemeta.strem.io":
            if "/meta/" in uri.path:
                return route.fulfill(json={"meta": fixtures[Path(uri.path).stem]})
            return route.fulfill(json={"metas": [sequel, {"id": "tt0816692", "name": "Interstellar"}]})
        if uri.hostname != "api.github.com":
            assert req.method == "GET" and uri.hostname == urlsplit(url).hostname
            return route.continue_()
        assert req.headers["authorization"] == "Bearer " + token
        if uri.path == "/user":
            return route.fulfill(json={"id": state["id"]})
        assert state["id"] == owner
        if uri.path == repo:
            return route.fulfill(json={"owner": {"id": owner}, "permissions": {"push": True}})
        head = "v" + str(state["version"])
        if uri.path == repo + "/commits/main":
            return route.fulfill(json={"sha":head,"commit":{"tree":{"sha":"base-"+head}}})
        if uri.path == file:
            assert req.method == "GET" and uri.query in ("ref=main","ref="+head)
            content = base64.b64encode(state["source"].encode()).decode()
            return route.fulfill(json={"content":content,"sha":head,"encoding":"base64"})
        data = req.post_data_json
        assert token not in req.post_data
        if uri.path == repo + "/git/trees":
            assert req.method == "POST" and data["base_tree"] == "base-"+head
            catalog,preview = data["tree"]
            assert catalog["path"] == "data/films.js"
            state["next"] = catalog["content"]
            fid = Path(preview["path"]).stem
            assert preview["path"] == f"film/{fid}.html" and fid in fixtures
            assert f"#film/{fid}" in preview["content"] and 'property="og:image"' in preview["content"]
            assert fixtures[fid]["name"] in preview["content"]
            return route.fulfill(json={"sha":"tree"})
        if uri.path == repo + "/git/commits":
            assert req.method == "POST" and data["parents"] == [head] and data["tree"] == "tree"
            return route.fulfill(json={"sha":"abc123"})
        assert uri.path == repo + "/git/refs/heads/main" and req.method == "PATCH"
        assert data == {"sha":"abc123","force":False}
        if state["conflict"]:
            return route.fulfill(status=409,json={})
        state["source"] = state.pop("next")
        state["version"] += 1
        writes.append(read_rows(state["source"]))
        route.fulfill(json={"commit": {"sha": "abc123"}})

    page.route("**/*", intercept)
    page.goto(url + "admin.html")
    expect(page.locator("#workspace")).to_be_hidden()
    page.fill("#key", token)
    page.click("#signin button")
    expect(page.locator("#status")).to_contain_text("Seul le compte")
    expect(page.locator("#key")).to_have_value("")
    state["id"] = owner
    page.fill("#key", token)
    page.click("#signin button")
    expect(page.locator("#lookup")).to_be_visible()
    assert page.evaluate("!localStorage.length && !sessionStorage.length")
    page.fill("#term", "John Wick")
    page.click("#search button")
    expect(page.locator(".result").last).to_be_disabled()
    page.locator(".result").first.click()
    expect(page.locator("#saga")).to_have_value("John Wick")
    expect(page.locator("#placement")).to_contain_text("Position 3")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.fill("#score", "11")
    page.click("#publish button")
    expect(page.locator("#status")).to_contain_text("0 à 10")
    assert not writes
    page.fill("#score", "8,5")
    page.fill("#watched","2024-11-01")
    state["conflict"] = True
    page.click("#publish button")
    expect(page.locator("#status")).to_contain_text("GitHub a refusé")
    assert not writes
    state["conflict"] = False
    page.click("#publish button")
    expect(page.locator("#done")).to_be_visible()
    assert writes[0][:-1] == read_rows(source)
    assert state["source"].startswith(source.rstrip().removesuffix("\n];") + ",")
    added = writes[0][-1]
    assert (added["saga"], added["rating"], added["year"]) == ("John Wick", 8.5, 2018)
    assert added["watched"]=="2024-11-01" and added["country"]=="France, Italy" and added["addedAt"]
    assert added["synopsisEn"]=="An independent test synopsis."
    assert added["genres"] == ["Aventure", "Action"] and added["minutes"] == 131
    page.click("#again")
    page.fill("#term", new_id)
    page.click("#search button")
    expect(page.locator("#status")).to_contain_text("déjà")
    assert len(writes) == 1
    page.fill("#term", first["id"])
    page.click("#search button")
    expect(page.locator("#name")).to_have_value(first["name"])
    page.fill("#saga", "")
    page.click("#publish button")
    expect(page.locator("#done")).to_be_visible()
    assert writes[1][0]["rating"] is None and "saga" not in writes[1][0]
    page.click("#again")
    page.fill("#term", "https://www.imdb.com/title/" + second["id"] + "/")
    page.click("#search button")
    expect(page.locator("#saga")).to_have_value(first["name"])
    # Un autre appareil ajoute le même film avant validation.
    old = state["source"]
    state["source"] = old.replace("= [", '= [{"id":"' + second["id"] + '","title":"Test"},', 1)
    page.click("#publish button")
    expect(page.locator("#status")).to_contain_text("doublon")
    assert len(writes) == 2
    state["source"] = old
    page.click("#publish button")
    expect(page.locator("#done")).to_be_visible()
    assert writes[2][0]["saga"] == writes[2][-1]["saga"] == first["name"]
    page.click("#again")
    page.click("#history summary")
    page.select_option("#oldFilm",new_id)
    expect(page.locator("#oldDate")).to_have_value("2024-11-01")
    page.fill("#oldDate","2024-11-02")
    page.click("#historyForm button")
    expect(page.locator("#done")).to_be_visible()
    expected=[dict(f,watched="2024-11-02") if f["id"]==new_id else f for f in writes[2]]
    assert writes[3]==expected
    page.click("#logout")
    expect(page.locator("#workspace")).to_be_hidden()
    expect(page.locator("#key")).to_have_value("")
    assert not errors, errors
    page.close()
    print("Admin OK", width)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    for width in (390, 1440):
        run(browser, width)
