"""Smoke-test the static build under a project subpath using Chrome's fake camera."""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import copytree
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import sync_playwright

from browser import FAKE_MODEL, blink, calibrate, report_controls


def check_sample(browser, base):
    page = browser.new_page()
    requests, errors = [], []
    page.on("request", lambda req: requests.append((req.method, req.url)))
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(base + "#report/demo")
    page.wait_for_selector("#visual")
    assert page.locator("#count").inner_text() == "24"
    assert page.locator(".rank b").first.inner_text() == "35%"
    report_controls(page)
    page.click("#share")
    assert page.input_value("#url") == base + "#report/demo"
    assert not page.locator("#create-own").count()
    page.click("#close")
    page.click("#edit")
    page.locator("#area-names input").first.fill("New label")
    page.click("#save-areas")
    page.get_by_text("New label", exact=True).wait_for()
    page.click('nav a[href="#playground"]')
    page.wait_for_selector("#start-camera")
    page.click('nav a[href="#report/demo"]')
    page.wait_for_selector("#visual")
    assert page.locator(".rank span").first.inner_text() == "Headline"
    assert all(method == "GET" and url.startswith(base) and "/api/" not in url and
               "/vision/" not in url and ".task" not in url for method,url in requests), requests
    assert not errors, errors
    page.close()
    print("Sample report, filters, replay, edits, sharing and exports passed.", flush=True)


def check_page(browser, base):
    page = browser.new_page(viewport={"width": 1366, "height": 900})
    errors, requests, responses = [], [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda req: requests.append((req.method, req.url)))
    page.on("response", lambda res: responses.append((res.status, res.url)))
    # The static entry point must ignore study routes, even on a shared link.
    page.goto(base + "#take/invalid", wait_until="networkidle")
    page.wait_for_selector("#start-camera")
    assert not page.locator("#new, #skip").count()
    assert not any("/vision/" in url or ".task" in url for _, url in requests)
    for width in (320, 390, 768, 1024, 1366):
        page.set_viewport_size({"width":width, "height":900})
        assert page.evaluate("document.body.scrollWidth") <= width

    # Exercise the real model, WASM loader and content security policy.
    page.click("#start-camera")
    page.wait_for_selector("text=Center your face", timeout=60000)
    assert any(url.endswith("/face_landmarker.task") for _, url in responses)
    assert any(url.endswith(".wasm") for _, url in responses)
    page.keyboard.press("Escape")
    page.wait_for_selector("#start-camera")
    assert not page.locator("video").count()
    assert all(method == "GET" and url.startswith(base) and "/api/" not in url
               for method, url in requests), requests
    assert all(code < 400 for code, _ in responses), responses
    assert not errors, errors
    page.close()
    print("Playground loaded the real tracker without a study API or external requests.", flush=True)


def check_game(browser, base):
    page = browser.new_page()
    requests, errors = [], []
    page.on("request", lambda req: requests.append(req.url))
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(base + "#game")
    for width in (320, 390, 768, 1024, 1366):
        page.set_viewport_size({"width":width, "height":850})
        page.click("#play-click")
        page.keyboard.press("ArrowLeft")
        page.click("#night-back")
        assert page.locator(".night-meta>span").inner_text() == "1 / 6"
        for i in range(6):
            page.locator('.night-choice').nth(i%2).click()
            assert page.evaluate("document.body.scrollWidth") <= width
        assert page.locator(".night-result h1").inner_text() == "The Festival Spark"
        if width==1366:
            with page.expect_download(timeout=30000) as saved:
                page.click("#save-night")
            assert saved.value.path().read_bytes().startswith(b"\x89PNG")
        page.click("#night-again")
    page.evaluate("""() => {
        navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('Denied', 'NotAllowedError'); };
    }""")
    page.click("#play-eyes")
    page.get_by_text("Camera permission was denied.", exact=False).wait_for()
    assert not page.locator("video").count()
    page.click("#play-click")
    page.wait_for_selector(".night-pair")
    page.keyboard.press("Escape")
    page.wait_for_selector("#play-click")
    assert all(url.startswith(base) and "/api/" not in url and "/vision/" not in url and
               ".task" not in url for url in requests), requests
    assert not errors, errors
    page.close()
    print("Camera-free choices, keyboard, undo, replay, postcard and permission fallback passed.", flush=True)


def simulated_viewer(browser):
    page = browser.new_page(viewport={"width":1366, "height":900})
    tracker = Path("dist/tracker.js").read_text().split("export async function detector")[0]
    page.route("**/tracker.js", lambda route: route.fulfill(
        body=tracker + FAKE_MODEL, content_type="text/javascript"))
    return page


def check_eye_game(browser, base):
    page = simulated_viewer(browser)
    page.goto(base + "#game")
    calibrate(page, start="#play-eyes")
    page.wait_for_selector("#night-stop")
    for i in range(6):
        page.evaluate("side => document.body.dataset.focus = side",str(i%2))
        page.wait_for_selector(f'.night-choice.watching[data-side="{i%2}"]',timeout=6500)
        if i==0:
            page.evaluate("document.body.dataset.focus = '1'")
            page.wait_for_selector('.night-choice.watching[data-side="1"]')
            assert page.locator(".night-meta>span").inner_text() == "1 / 6"
        blink(page, kind="soft")
        if i<5:
            page.get_by_text(f"{i+2} / 6",exact=True).wait_for(timeout=5000)
    page.wait_for_selector(".night-result",timeout=5000)
    assert "5 of 6" in page.locator(".night-glance").inner_text()
    assert not page.locator("video").count()
    page.close()
    print("Six hands-free picks, changed gaze and automatic camera stop passed.",flush=True)


def check_calibration(browser, base):
    page = simulated_viewer(browser)
    page.goto(base)
    calibrate(page)
    page.wait_for_selector("#ring")
    page.click("#done")
    page.wait_for_selector("#start-camera")
    assert not page.locator("video").count()
    page.close()
    print("Simulated calibration, bottom-row recovery, ring and camera stop passed.")


if __name__ == "__main__":
    with TemporaryDirectory() as root, sync_playwright() as p:
        folder = "eye-tracking-feedback"
        copytree("dist", Path(root) / folder)
        with ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=root)) as server:
            Thread(target=server.serve_forever, daemon=True).start()
            base = f"http://127.0.0.1:{server.server_port}/{folder}/"
            browser = p.chromium.launch(channel="chrome", args=[
                "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"])
            try:
                check_sample(browser, base)
                check_game(browser, base)
                check_page(browser, base)
                check_eye_game(browser, base)
                check_calibration(browser, base)
            finally:
                browser.close()
                server.shutdown()
