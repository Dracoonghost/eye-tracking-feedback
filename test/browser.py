"""Optional local smoke test with installed Chrome and Python Playwright.

Uses an ephemeral test database, fake browser media and simulated landmarks.
Run from the repository root. No camera or development server required.
"""

from pathlib import Path
import subprocess

from playwright.sync_api import sync_playwright


SERVER = """
import { app } from './server.js'
const s = app().listen(0, '127.0.0.1', () => console.log(s.address().port))
"""

# Only replace landmark detection. Real calibration, validation, timing, gaze
# mapping, reporting, and persistence still run. During exposure, look top left.
FAKE_MODEL = """
export async function detector() {
  return {close(){},detectForVideo(){
    const dot=document.querySelector('#dot');
    const card=document.querySelectorAll('.night-choice')[document.body.dataset.focus]?.getBoundingClientRect();
    const away=document.body.dataset.lookAway;
    const closed=document.body.dataset.blink;
    const drift=Number(document.body.dataset.drift || 0);
    const scale=Number(document.body.dataset.scale || 1);
    const x=away ? .5 : dot ? parseFloat(dot.style.left)/100+drift : card ? (card.left+card.width/2)/innerWidth : .2;
    const y=away ? .5 : dot ? parseFloat(dot.style.top)/100 : card ? (card.top+card.height/2)/innerHeight : .18;
    const a=Array.from({length:478},()=>({x:.5,y:.5}));
    for (const [cx,l,r,i,t,b] of [[.4,33,133,468,159,145],[.6,362,263,473,386,374]]) {
      a[l]={x:cx-.045,y:.4}; a[r]={x:cx+.045,y:.4};
      const gap=closed==='soft' ? .0124 : closed ? .002 : .021;
      a[t]={x:cx,y:.4-gap};a[b]={x:cx,y:.4+gap};
      a[i]={x:cx+.018*scale*(x-.5),y:.4+.024*scale*(y-.5)};
    }
    return {faceLandmarks:[a]};
  }};
}
"""


def report_controls(page):
    for width in [1440, 1024, 790, 600, 390, 320]:
        page.set_viewport_size(dict(width=width, height=844))
        assert page.evaluate("document.body.scrollWidth") <= width
        assert page.locator("header").count() == 1
    page.set_viewport_size(dict(width=1366, height=900))
    page.click("#areas")
    page.click("#edit")
    page.click("#save-areas")
    page.click('[data-mode="1"]')
    page.wait_for_timeout(450)
    assert 0 < int(page.locator("#seek").input_value()) < 5000
    page.click("#play")
    page.select_option("#speed", "2")
    page.click("#expand")
    page.keyboard.press("Escape")
    page.click('[data-mode="2"]')
    page.click('[data-mode="0"]')
    page.select_option("#filter", "3")
    assert page.locator("#count").inner_text() == "1"
    page.click("#responses")
    page.click("#close")
    for button in ["#save-data", "#save-image"]:
        page.click("#export")
        with page.expect_download(timeout=30000) as info:
            page.click(button)
        assert info.value.path().stat().st_size > 1000


def create_study(page):
    page.click("#new")
    # A custom title must survive the asynchronous file-name suggestion.
    title = "An <img src=x> & test"
    page.fill("#name", title)
    page.set_input_files("#file", "public/alpine.jpg")
    page.wait_for_selector("#preview img")
    assert page.input_value("#name") == title
    page.click("#submit-study")
    page.wait_for_selector("#refresh")
    assert page.locator("h1").inner_text() == title
    assert page.locator("h1 img").count() == 0
    page.click("#edit")
    box = page.locator("#edit-box").bounding_box()
    page.mouse.move(box["x"] + 30, box["y"] + 20)
    page.mouse.down()
    page.mouse.move(box["x"] + 240, box["y"] + 170)
    page.mouse.up()
    page.fill("#area-names input", "Test area")
    page.click("#save-areas")
    page.wait_for_selector(".rank")
    page.click("#share")
    link = page.locator("#url").input_value()
    page.click("#close")
    return link


def submit(visitor, answer):
    visitor.wait_for_selector("textarea")
    visitor.fill("textarea", answer)
    visitor.click("#answer button.primary")
    visitor.wait_for_selector("text=Thanks for taking part!")


def blink(visitor, duration_ms=120, kind="yes"):
    visitor.evaluate("kind => document.body.dataset.blink = kind", kind)
    visitor.wait_for_timeout(duration_ms)
    visitor.evaluate("delete document.body.dataset.blink")


def calibrate(visitor, study=False, start="#start-camera"):
    visitor.click(start)
    # These shallow closures would be missed by the default detector.
    for index in range(2 if study else 3):
        visitor.wait_for_selector("#blink-practice.ready")
        assert visitor.locator("#blink-count").inner_text() == f"{index} of 3"
        blink(visitor, kind="soft")
        visitor.get_by_text(f"{index+1} of 3", exact=True).wait_for()
    for index in range(5):
        visitor.get_by_text(f"Set reference points · {index+1} of 5").wait_for()
        visitor.wait_for_selector("#dot.reference.ready")
        assert visitor.locator("#dot-hint").inner_text() == "Blink once"
        blink(visitor, kind="soft")
    visitor.get_by_text("Calibrating · 1 of 9", exact=True).wait_for()
    if study:
        visitor.evaluate("document.body.dataset.lookAway = 'yes'")
        visitor.wait_for_timeout(3600)
        blink(visitor, kind="soft")
        visitor.wait_for_timeout(600)
        assert visitor.locator("#cal-state").inner_text() == "Calibrating · 1 of 9"
        assert visitor.locator("#dot-hint").inner_text() == "Look back at the dot"
        assert visitor.locator("#dot").evaluate("d => d.style.getPropertyValue('--angle')") == "0deg"
        visitor.evaluate("""() => {
            delete document.body.dataset.lookAway;
            document.body.dataset.drift = '.21';
        }""")
        visitor.get_by_text("Blink once to confirm", exact=True).wait_for()
        assert visitor.locator("#dot").evaluate("d => d.style.getPropertyValue('--angle')") == "0deg"
        blink(visitor, kind="soft")
        visitor.get_by_text("Calibrating · 2 of 9", exact=True).wait_for()
        visitor.evaluate("delete document.body.dataset.drift")
    else:
        # A compressed estimate is outside even the assisted radius. The
        # center cue must retry this same check without changing the score.
        check = visitor.get_by_text("Checking accuracy · 2 of 6", exact=True)
        check.wait_for(timeout=25000)
        visitor.evaluate("document.body.dataset.scale = '.4'")
        visitor.get_by_text("Look here to retry this dot", exact=True).wait_for()
        assert check.is_visible()
        assert visitor.locator("#dot").evaluate("d => d.style.left") == "50%"
        visitor.get_by_text("Blink once to confirm", exact=True).wait_for()
        assert check.is_visible()
        assert visitor.locator("#dot").evaluate("d => d.style.left") == "86%"
        blink(visitor, kind="soft")
        visitor.get_by_text("Checking accuracy · 3 of 6", exact=True).wait_for()
        visitor.evaluate("delete document.body.dataset.scale")
    visitor.wait_for_selector("#continue", timeout=35000)
    assert visitor.get_by_text("The bottom row averaged").is_visible()
    if not study:
        assert float(visitor.locator(".screen p b").first.inner_text().rstrip("%")) > 2
    if study:
        visitor.wait_for_timeout(700)
        blink(visitor)
        visitor.wait_for_timeout(650)
        assert visitor.locator("#continue").is_visible()
        blink(visitor, 530)


def run(playwright, base):
    browser = playwright.chromium.launch(
        channel="chrome",
        args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
    )
    context = browser.new_context(viewport={"width": 1366, "height": 900})
    context.set_default_timeout(18000)
    errors = []
    context.on("page", lambda p: p.on("pageerror", lambda e: errors.append(str(e))))
    page = context.new_page()
    page.goto(base, wait_until="networkidle")
    report_controls(page)
    link = create_study(page)
    visitor = context.new_page()
    visitor.goto(link)
    visitor.click("#skip")
    visitor.wait_for_selector(".exposure img")
    submit(visitor, "What a nice mountain!")
    page.wait_for_selector("text=What a nice mountain!")
    assert page.locator("#count").inner_text() == "1"
    assert page.locator(".rank span").inner_text() == "Test area"
    print("Report controls, exports, upload, areas, auto-refresh and recall passed.", flush=True)

    # Load the real on-device model first. The fake camera has no visible eyes.
    visitor.goto(base + "#playground")
    visitor.click("#start-camera")
    visitor.wait_for_selector("text=Center your face")
    visitor.click("#exit")
    visitor.wait_for_selector("#start-camera")
    print("Local model processed a fake video and rejected a missing face.", flush=True)

    # Use a separate browser profile without the creator's storage.
    visitor.close()
    visitor = browser.new_page(viewport={"width":1366, "height":900})
    visitor.on("pageerror", lambda e: errors.append(str(e)))
    tracker = Path("public/tracker.js").read_text().split("export async function detector")[0]
    visitor.route("**/tracker.js", lambda route: route.fulfill(
        body=tracker + FAKE_MODEL, content_type="text/javascript"))
    visitor.goto(link)
    calibrate(visitor, study=True)
    submit(visitor, "Calibrated test")
    page.click("#refresh")
    page.wait_for_selector("text=Calibrated test")
    assert page.locator(".rank b").inner_text() == "100%"
    assert page.locator("#count").inner_text() == "2"
    page.click("nav a:first-child")
    page.click(".remove")
    page.click("#delete")
    page.wait_for_selector(".remove", state="detached")
    assert page.evaluate('localStorage.getItem("opengaze.studies")') == "[]"
    visitor.goto(base + "#playground")
    calibrate(visitor)
    visitor.wait_for_selector("#ring")
    centers = visitor.locator(".practice-grid span").evaluate_all("""
        cards => cards.slice(6).map(c => {
          const r=c.getBoundingClientRect()
          return [r.left+r.width/2,r.top+r.height/2]
        })
    """)
    visitor.click("#refine")
    for i, (x,y) in enumerate(centers):
        visitor.get_by_text(f"Refining the bottom row · {i+1} of 3").wait_for()
        dot=visitor.locator("#dot").bounding_box()
        assert abs(dot["x"] + dot["width"]/2 - x) < 1
        assert abs(dot["y"] + dot["height"]/2 - y) < 1
    visitor.wait_for_selector("#continue", timeout=20000)
    visitor.wait_for_selector("#ring")
    visitor.click("#done")
    visitor.wait_for_selector("#start-camera")
    assert not errors, errors
    print("Hands-free blink calibration, look-away gating, gaze, deletion and lower-row refinement passed.")
    browser.close()


if __name__ == "__main__":
    server = subprocess.Popen(
        ["node", "--input-type=module", "-e", SERVER], stdout=subprocess.PIPE, text=True)
    try:
        port = int(server.stdout.readline())
        with sync_playwright() as local:
            run(local, f"http://127.0.0.1:{port}/")
    finally:
        server.terminate()
        server.wait()
