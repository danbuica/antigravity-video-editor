---
name: cut
description: End-to-end long-form video cutting, synchronization, semantic pause tightening, QA verification, privacy blurring, auto-zoom, and two-round draft/final mastering. Trigger when the user wants to edit or cut a raw talking-head and/or screen recording into a finished long-form video, review Round 2 timestamp feedback, or export a finished project.
---

# Long-Form Video Editing (`cut`)

Turn raw camera + screen recordings (or camera-only / phone-screen shoots) into a polished, verified long-form video in **two structured rounds**:
- **Round 1** produces a **complete** 720p draft (`out/<name>_draft_720p.mp4`) — tight semantic cut, clean audio joins, QA read-through, privacy blurs, face framing, auto-zooms, motion graphics, chapter cards, and audio mix (never hand off a half-edited rough cut).
- **Round 2** applies timestamped user feedback surgically on top of Round 1 (`*.v1.*` backed up first), verifies every join, and renders the **4K `-14 LUFS` master** (`out/<name>_final_4k.mp4`).

> **First-time check:** If `editor_config.json` or `hardware.json` does not exist yet at the repo root, suggest running the `setup-editor` skill first so hardware encoders, local ML models, and custom animations are configured.

---

## CUSTOMIZE: Channel Cutting & Layout Defaults
*(Populated automatically by `setup-editor` — fall back to `editor_config.json` or sensible defaults below if unconfigured)*
- **Language:** `en` (`editor_config.json -> language`)
- **Pause pacing (`pause_settings`):** `mid` (natural word gap), `comma` (`0.15 s`), `flow` (`0.35 s`), `topic` (`0.85 s`), `keep` (untouched demo beat)
- **Prompt / typing speed-ups:** `1.5x` (`speeds` in `work/decisions.json`) when dictating prompts or waiting on live typing
- **Default layout (`layout_defaults`):** `mode: "window"` (`punch_in: 1.08`, `card_edge: false`)
- **Custom privacy regexes:** `editor_config.json -> privacy_patterns.custom_regexes`

---

## Round 1: Complete First Draft

### Step 1: Project Setup, Linking & Sync Check
1. **Create project & symlink read-only originals** (never copy multi-GB originals onto disk):
   ```bash
   uv run --project pipeline vcut new <name>
   uv run --project pipeline vcut link <name> talking /abs/path/talking.mp4
   uv run --project pipeline vcut link <name> screen  /abs/path/screen.mp4
   ```
   - *External mic:* also run `vcut link <name> audio /abs/path/mic.wav` (becomes master clock).
   - *Talking-head-only shoot:* link the camera file as **both** `talking` and `screen`, and set `layout.full` across the whole video.
   - *Extra mobile screen clips:* `vcut link <name> phone1 /abs/path/phone.mp4`.
2. **Seed ASR vocabulary (`projects/<name>/names.txt`):**
   Write topic-specific proper nouns, CLI tools, and product names into `projects/<name>/names.txt` (supplements `editor_config.json -> default_names`) **before** running `prepare`.
3. **Probe, sync & transcribe (`vcut prepare`):**
   ```bash
   uv run --project pipeline vcut prepare <name> --language <lang>
   ```
   - Inspect `projects/<name>/work/probe.json` and any printed warnings.
   - **Silent screen fallback (no screen audio or weak correlation):** Follow `.agents/skills/setup-editor/references/sync_guide.md` — match a spoken UI cue + click on the master clock (`master_t`) against 25 fps screen frames (`screen_t`), write `projects/<name>/sync.json` (`{"screen_start": <master_t - screen_t>}`), and re-run `vcut prepare <name> --skip-transcribe`.

### Step 2: Editorial Read-Through, Retake Cutting & Semantic Pauses
Read `projects/<name>/work/candidates.md` (and run `uv run --project pipeline vcut phrases <name> --indexed`) **from start to finish** before finalizing cuts.

1. **Spoken *"Editor, ..."* instructions:** Search the transcript for live spoken filming notes (*"cut that"*, *"let's redo this"*, *"zoom in here"*, *"put a graphic here"*). Obey every note, log graphic/zoom requests for Steps 5–6, and cut the spoken instruction itself!
2. **Write explicit `projects/<name>/keeps.txt` & apply (`vcut keep`):**
   - Format: one `<first_word_i> <last_word_i> # optional note` per line, keeping **only** the cleanest complete final attempt of each thought.
   - Apply keeps and read the resulting script end-to-end:
     ```bash
     uv run --project pipeline vcut keep <name> projects/<name>/keeps.txt
     uv run --project pipeline vcut text <name> --marks
     ```
   - **Optional reorder (`moves`) or speed-up (`speeds`) in `work/decisions.json`:**
     - Reorder a kept range: `"moves": [{"words": [a, b], "before": target_w, "note": "..."}]` (ensure `a..b` is its own keep range).
     - Speed up slow prompt dictation / typing: `"speeds": [{"words": [a, b], "rate": 1.5}]`.
3. **Pre-build trap checks (mandatory before `vcut build`):**
   - **Untranscribed speech inside kept gaps:** Run `uv run --project pipeline python pipeline/tools/gapcheck.py projects/<name>` (and `gapasr.py projects/<name>/work/asr16k.wav <gaps.txt>` if any hit appears) to catch misplaced forced-alignment words or quiet mumbles.
   - **ASR word-boundary clipping (numbers & multi-syllable words):** Inspect flagged/stretched words from `work/candidates.md` with `pipeline/tools/retx.py projects/<name>/work/asr16k.wav <t0> <t1>` and patch `work/words.json` via `pipeline/tools/fixwords.py` before building.
   - **Look-away pauses:** Trim silent stretches where the speaker stares silently at another monitor unless meaningful UI progress happens on `screen`.
4. **Semantic pause pass (`pauses.py`):**
   List every candidate thought boundary:
   ```bash
   uv run --project pipeline python pipeline/tools/pauses.py list projects/<name>
   ```
   Read `projects/<name>/work/pauses_list.md` and write `projects/<name>/pauses.txt` (`<word_index> mid|comma|flow|topic|keep`):
   - `mid` — mid-sentence hesitation -> speaker's natural word gap
   - `comma` — clause breath (`0.15 s`) or **right before a chapter card**
   - `flow` — next sentence on the same topic (`0.35 s`)
   - `topic` — section / idea transition (`0.85 s`)
   - `keep` — preserve intentional silent demo payoff
   Apply labels:
   ```bash
   uv run --project pipeline python pipeline/tools/pauses.py apply projects/<name> projects/<name>/pauses.txt
   ```

### Step 3: Build Cut Media & Run Mandatory QA
1. **Build EDL, cut media (1440p camera + 720p proxies), and verify frame/join invariants:**
   ```bash
   uv run --project pipeline vcut build <name>
   ```
   *(For multi-hour shoots > 75 min, you can split into `<name>_p1`, `<name>_p2`, ... after `edl` using `pipeline/tools/parts_split.py`.)*
2. **Verify VFR screen sync across the cut (`screen_sync_check.py`):**
   ```bash
   uv run --project pipeline python pipeline/tools/screen_sync_check.py projects/<name>
   ```
3. **Run independent second-ears QA (`vcut qa`) & read `out/qa_heard.md` line-by-line:**
   ```bash
   uv run --project pipeline vcut qa <name>
   ```
   - Review every spot in `out/qa.md` (give each a verdict: *fix*, *fine (why)*, or *ask user*) and read `out/qa_heard.md` top-to-bottom to catch any missed duplicate take, clipped syllable, or awkward join.

### Step 4: Privacy Blur Pass (Screen Recordings)
Never skip privacy scanning when a real screen recording is present:
1. Scan kept screen frames:
   ```bash
   # macOS:
   uv run --project pipeline --with pyobjc-framework-Vision --with pyobjc-framework-Quartz python pipeline/tools/ocr_scan.py projects/<name>
   # Windows/Linux:
   uv run --project pipeline --with rapidocr-onnxruntime --with "opencv-python-headless<4.12" python pipeline/tools/ocr_scan.py projects/<name>
   ```
2. Review `out/ocr_hits.json` + inspect frames around credentials, `.env` files, personal emails, billing/cloud dashboards, or private URLs.
3. Extract 5 fps bounding boxes & group into source-clock tracks (`privacy_tracks.json`):
   ```bash
   uv run --project pipeline --with pyobjc-framework-Vision --with pyobjc-framework-Quartz python pipeline/tools/ocr_boxes.py projects/<name>/work/screen_cfr.mp4 projects/<name>/work/ocr_boxes.json <src_a:src_b> ...
   uv run --project pipeline python pipeline/tools/privacy_tracks.py projects/<name>
   ```
   Then map `privacy_tracks.json` onto the cut timeline via `p.blur_src(tracks)` inside `make_plan.py`!

### Step 5: Face Framing & Cursor/UI Auto-Zoom
1. **Face card & chair-drift tracking:**
   - Run `facecard.py` (`uv run --no-project --with "opencv-python-headless==4.10.0.84" --with "numpy<2.3" python pipeline/tools/facecard.py projects/<name> --check`) and inspect `out/face_check.png`.
   - Run `facetrack.py` if the speaker shifts horizontally across a long shoot (`out/face_track.json` -> `faceKeys` in `layout.json`).
2. **Smart screen zooms (`autozoom.py`):**
   Run `pipeline/tools/autozoom.py <name>` (with OCR + `opencv-python-headless<4.12`), inspect `out/autozoom.md`, and include approved `zooms` in `layout_update` inside `make_plan.py`.

### Step 6: Motion Plan & Fast 720p Draft Render
1. Follow the `motion` skill to write `projects/<name>/make_plan.py` using `vcut.plan_helper.Plan(Path(__file__).parent)`, writing both `out/layout.json` and `out/motion.json`.
2. Batch-render verification stills with `cd remotion && node stills.mjs Main '{"project":"<name>","proxy":true}' ...` and inspect every PNG with `read_file`.
3. **Render the 720p Round 1 draft:**
   ```bash
   uv run --project pipeline --with "opencv-python-headless<4.12" python pipeline/tools/hybrid_render.py <name> --draft --out <name>_draft_r1.mp4
   ```
4. Share `projects/<name>/out/<name>_draft_r1.mp4` with a concise summary of runtime, chapters, blurs applied, and graphics added. Invite `MM:SS` notes on the draft for Round 2!

---

## Round 2: Surgical Revisions, 4K Master & Export

1. **Snapshot Round 1 before editing anything:**
   Copy `keeps.txt -> keeps.v1.txt`, `pauses.txt -> pauses.v1.txt`, `out/edl.json -> out/edl.v1.json`, `out/transcript_cut.json -> out/transcript_cut.v1.json`, `out/layout.json -> out/layout.v1.json`, and `out/motion.json -> out/motion.v1.json`.
2. **Map user draft timestamps accurately (`at.py` & `cut2src.py`):**
   `at.py` automatically accounts for chapter-card offsets! Look up exact words & source indices around any `MM:SS` draft note:
   ```bash
   uv run --project pipeline python pipeline/tools/at.py projects/<name> <MM:SS> --transcript out/transcript_cut.v1.json
   ```
3. **Apply edits & verify modified joins:**
   - Update `keeps.txt` / `pauses.txt` / `make_plan.py`. If the cut changed, re-run `vcut keep` + `pauses.py apply` + `vcut build <name>`, re-run `make_plan.py` (phrase-anchored `F("...")` references track every cut shift automatically!), and check modified joins with `pipeline/tools/joincheck.py projects/<name> <src_word_i> ...`.
   - Record every Round 2 adjustment in `projects/<name>/out/changes_v2.md`.
   - If the user says *"always do X from now on"*, save the rule in [GEMINI.md](../../../GEMINI.md) and `editor_config.json`.
4. **Render the 4K `-14 LUFS` Final Master:**
   First re-cut the camera at full source resolution (`--talking-height 0`), then run the 4K hybrid render:
   ```bash
   uv run --project pipeline vcut render <name> --only talking --talking-height 0
   uv run --project pipeline --with "opencv-python-headless<4.12" python pipeline/tools/hybrid_render.py <name>
   ```
   *(If `layout.json` uses moving `faceKeys` or `phoneRec`, render via `bash pipeline/tools/render_chunks.sh <name>`.)*
5. **Export & Confirmed Housekeeping:**
   - Generate chapters/description if requested (`vcut chapters <name> --transcript` + `description` skill) or vertical shorts (`shorts` skill).
   - Export next to originals (`<originals_dir>/export/`): `uv run --project pipeline vcut export <name>`.
   - Dry-run `uv run --project pipeline vcut clean <name>`, and **only pass `--yes` after explicit user confirmation** that the exported 4K file plays cleanly!
