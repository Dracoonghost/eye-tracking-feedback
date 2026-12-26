# ![OpenGaze — Webcam eye tracking for visual studies](docs/images/opengaze.svg)

<p align="center">
  <strong><a href="https://dracoonghost.github.io/eye-tracking-feedback/">Try the live Playground ↗</a></strong> ·
  <strong><a href="https://dracoonghost.github.io/eye-tracking-feedback/#report/demo">Explore the sample study ↗</a></strong> ·
  <strong><a href="https://dracoonghost.github.io/eye-tracking-feedback/#game">Play Midnight Detour ↗</a></strong>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#midnight-detour">Solo game</a> ·
  <a href="#run-a-study">Run a study</a> ·
  <a href="#calibration">Calibration</a> ·
  <a href="#read-the-report">Read the report</a> ·
  <a href="#privacy">Privacy</a> ·
  <a href="#development">Development</a>
</p>

**What catches someone’s eye in five seconds? What do they remember afterward?**

OpenGaze is a browser-based tool for testing screenshots, ads, packaging, and photographs. Show someone a still image, estimate where they look with a webcam, then compare the heatmap with what they recall in their own words.

The camera runs locally. Participants can also take a study without a camera. Use the estimates to compare **large regions** such as a headline, a product photo, and a call to action. Individual buttons and small text can be hard to distinguish.

[![Open the interactive Roam report with a heatmap over a travel page, viewing time by area, and written recall responses.](docs/images/report.png)](https://dracoonghost.github.io/eye-tracking-feedback/#report/demo)

*The fictional Roam study uses 24 simulated responses. The headline received 35% of tracked time, yet the first response mentions the hiker and the mountains. The two measures answer different questions.*

## Quick start

**[Explore the sample study](https://dracoonghost.github.io/eye-tracking-feedback/#report/demo)** without a camera or installation. Switch on **Show areas**, compare participants, then choose **Gaze replay** and scrub through five seconds. Draw your own areas, read the responses, or export the current view as a PNG and the sample data as a CSV. Edits reset when you reload or leave the report. **Share** links to the original fictional study.

**[Open the Playground in your browser](https://dracoonghost.github.io/eye-tracking-feedback/)** to try eye tracking without cloning or installing anything. Use a laptop or desktop with a webcam in Chrome. Choose **Enable camera**, allow access, and follow the [calibration dots](#calibration). Look around the nine numbered cards to see the gaze ring. Choose **Stop camera** or press <kbd>Esc</kbd> to finish.

The Playground and game load the tracking model from the same GitHub Pages site after you allow camera access. Camera frames and gaze estimates stay in your tab. To create studies or collect responses, run the full app locally with **Node.js 22.13 or newer** and built-in SQLite support.

### Explore the demo without a camera

```sh
git clone https://github.com/Dracoonghost/eye-tracking-feedback.git
cd eye-tracking-feedback
npm start
```

Open the [sample report](http://127.0.0.1:4173/#report/demo). Switch on **Show areas**, then choose **Gaze replay** and scrub through one participant’s first five seconds. The demo runs without installing packages or downloading a model.

### Enable webcam tracking locally

Stop the server with <kbd>Ctrl</kbd> + <kbd>C</kbd> if it’s running. From the project directory, run the one-time setup and restart.

```sh
npm ci --ignore-scripts
npm run setup:model
npm start
```

The first command installs [Google MediaPipe Tasks Vision](https://www.npmjs.com/package/@mediapipe/tasks-vision) from npm. The second downloads the [Face Landmarker model](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task) from Google Storage and [checks its SHA-256 digest](scripts/setup-model.js). Both stay outside Git. After setup, just run `npm start`. Tracking works offline.

Open the [local Playground](http://127.0.0.1:4173/#playground) to try the same calibration and gaze ring.

## Midnight Detour

[![Choose between boarding a mystery ferry and staying for coffee in Midnight Detour.](docs/images/midnight-detour.jpg)](https://dracoonghost.github.io/eye-tracking-feedback/#game)

**[Play Midnight Detour](https://dracoonghost.github.io/eye-tracking-feedback/#game)**. Your train leaves at dawn. You have one night in a seaside town and six pairs of pictures to choose from. Will you follow the music into a crowd or listen from a rooftop with a cat?

- **Play now** to choose by click, tap, or the left and right arrow keys. No camera needed.
- **Play with eyes** to calibrate, look at a picture until it glows, then blink once to choose it. You can look back and forth first. **Stop camera** lets you finish by hand.

At sunrise, save an illustrated postcard and try a tiny quest for tomorrow. Your six picks decide which of four characters you meet. The game shows which choices leaned toward adventure or comfort, company or solitude. In camera mode, a separate tally shows how often your first steady look matched your final pick. The story is just for fun and makes no psychological assessment. Choices stay in your tab.

## Run a study

1. **Pick one question.** For a landing page, try “Do people remember the offer or only the photograph?” Capture the screen you want to test as a still image.
2. **Create the study.** Choose **New study**, upload a PNG, JPEG, or WebP up to 16 MB, or select **Use sample image**. Choose 5, 10, or 15 seconds. The browser converts uploads to JPEG, with a maximum long edge of 2,000 pixels.
3. **Mark the regions.** Use **Edit areas** to draw and name up to eight rectangles. You can adjust them after collecting responses.
4. **Invite a participant.** Open **Invite participants** and copy the link into a separate browser profile or private window on the same computer. The local server listens only on `127.0.0.1`. Keep it running throughout the study.
5. **Let them view and recall.** Participants can calibrate or choose **Continue with recall only**. The image appears without the gaze ring. The camera stops before the question *“What do you remember about what you just saw?”* Participants decide whether to submit.
6. **Review the responses.** Return to [Studies](http://127.0.0.1:4173/#studies) in the creator browser, open the report, and refresh it to see responses from other profiles.

## Calibration

Sit in even light with your face in view. Set the window size before starting and keep your head comfortably still. Calibration is hands-free after you enable the camera.

![Blink naturally three times, blink once at each of five reference dots, hold your gaze on nine dots, then follow six accuracy checks.](docs/images/calibration.svg)

The diagram shows all positions together. **Only one dot appears at a time.**

- **Practice.** Look at the eye icon and blink naturally, pausing briefly between blinks. OpenGaze learns how far each eyelid closes and how long your blinks last. Two blinks are enough if it misses the third. After 12 seconds, it uses standard settings if it has fewer than two readings.
- **References.** When a dot turns purple, blink once and keep looking at it. OpenGaze samples your steady gaze just before the blink and checks that you return to the same spot.
- **Holds and checks.** Look at each dot until its ring fills. Three of the six checks measure the lower part of the screen. In Playground, use **Refine 7–9** to sample the actual bottom card centers and repeat the checks.

<details>
<summary><strong>If a dot stalls or a check fails</strong></summary>

- After three seconds, a nearby gaze estimate can trigger **Blink once to confirm**. Keep looking at the dot as you blink.
- If the estimate is farther away, follow the dot to the center and back. The tracker checks the direction of that movement and retries the same point. The center cue never counts as a completed point.
- If the camera loses your eyes, check for glare, center your face, and move a little closer. Use **Restart calibration** if needed. Stop and restart the camera to repeat blink practice.
- In a study, a slow blink on the results screen starts the countdown after a pass or retries calibration after a failure. You can also use the on-screen buttons.
- <kbd>Esc</kbd> cancels the session. Hiding the tab or resizing during calibration or viewing ends the trial to keep the measurements aligned.

</details>

## Read the report

| Marked areas | Gaze replay |
| --- | --- |
| ![Four rectangles mark the headline, hiker, button, and navigation on the sample page.](docs/images/areas.png) | ![Animated replay of simulated gaze moving between the headline, mountains, hiker, and button.](docs/images/replay.gif) |
| Compare the share of tracked time inside each rectangle. Overlapping or unmarked regions can make the total differ from 100%. | Follow one person’s estimated path. Each numbered marker represents roughly 350 ms of the sequence. Gaps indicate missing samples. |

**Heatmap** shows where tracked time was concentrated. Colors scale to the densest spot in the current selection. A red spot in two different reports can represent different amounts of time.

**Recall responses** show what people chose to mention. A gaze estimate alone cannot tell you whether someone understood an offer or intended to click.

**Export** saves the current visualization as a PNG or all sessions as a CSV. Image coordinates run from 0 to 1, starting at the top left. A point at `(0.25, 0.75)` is a quarter of the way across and three quarters of the way down. The CSV includes elapsed milliseconds, validation error, inclusion status, and written recall.

<details>
<summary><strong>How tracking works and which samples count</strong></summary>

MediaPipe finds face, eyelid, and iris landmarks in the browser. OpenGaze uses the five references to estimate a rough screen mapping and updates it with each accepted training dot. A regularized linear fit uses all 14 training points, with a smooth local correction for systematic errors.

The six check targets stay out of training. The reported error is the mean distance between each gaze estimate and its target, divided by the browser viewport diagonal. A blink-assisted check still records the actual estimate. The three lower checks also get their own score.

A session contributes to gaze analysis when the average error is **at most 16%** and tracked time covers **at least half** the exposure. Off-image estimates are discarded. Each sample contributes at most 100 ms so a lost signal cannot accrue a long hold. Written recall can still be submitted when tracking falls short.

These are provisional quality thresholds. A steady calibration check may look better than free viewing. Lighting, glasses, head movement, and the webcam all affect the estimate. This prototype has no independently validated accuracy claim.

</details>

## Privacy

| Location | What happens there |
| --- | --- |
| Participant’s tab | Camera frames, landmarks, blink settings, and calibration coefficients stay in memory. The app requests video only and records no footage. Stopping the camera clears the blink profile. |
| Local server | Creating a study stores its image, settings, and access keys in `.data/studies.sqlite`. Submitting a response stores the written answer and any qualifying gaze coordinates, timestamps, and validation score. |
| Creator’s browser | Local storage holds the study list and private report keys. Clearing site data or switching origins can remove access to reports. |

Anyone who can open the participant link on this computer can view the image and submit a response. Keep the creator profile, database, and exports private. Delete a study and its responses from **Studies**. Delete exported files separately.

OpenGaze is designed for local, supervised testing. It has no account recovery or rate limiting. Keep the server off the public internet.

## Development

The local app needs no build step. Use `npm run dev` to restart the server on changes and `npm test` to run the Node tests. The optional `python3 test/browser.py` smoke test requires Python Playwright, Google Chrome, and the webcam setup above. It uses fake video, simulated landmarks, and an in-memory database.

<details>
<summary><strong>Build the browser demos for GitHub Pages</strong></summary>

After the [local webcam setup](#enable-webcam-tracking-locally), run `npm run build:pages`. The [build script](scripts/build-pages.js) copies the browser demos, fictional report, shared modules, model, WebAssembly runtime, and licenses into `dist/`. The study server and private database stay out of the build. Run `python3 test/pages.py` to check the static site under a project subpath using Chrome and a fake camera.

The [Publish Playground workflow](.github/workflows/playground.yml) runs manually from `main`. It tests the code, verifies the model checksum, and publishes only `dist/` to GitHub Pages. Ordinary pushes leave the live site unchanged.

</details>

| Start here | What it covers |
| --- | --- |
| [Tracker](public/tracker.js) and [calibration](public/calibration.js) | Eye geometry, model fitting, blink detection, and gaze checks |
| [Participant session](public/session.js) | Camera lifecycle, Playground, timed viewing, and recall |
| [Study editor](public/studies.js) and [local server](server.js) | Uploads, areas, invitations, access keys, and SQLite storage |
| [Report](public/report.js), [analysis](public/analysis.js), and [sample](public/sample.js) | Heatmaps, replay, exported data, and the fictional Roam study |
| [Midnight Detour](public/game.js), [choices](public/night.js), and [artwork](public/night-art.js) | Solo game, blink controls, four endings, and illustrated postcards |

Found a tracking issue? [Open an issue](https://github.com/Dracoonghost/eye-tracking-feedback/issues) with your browser version, camera type, the calibration step, and what you expected. Leave out face images, participant links, and study data.

## License

OpenGaze is released under the [MIT License](LICENSE). MediaPipe and the Face Landmarker model retain their own terms. The Roam demo uses an AI-generated mountain image and fictional responses.
