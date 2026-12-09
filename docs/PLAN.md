# Plan: what is still worth doing

_Written 2026-12-09, after the audio visualizer TODO was worked through (PWA, IPv6 and audio visualizer features are
merged). The per-tool `TODO.md` files list ideas; this file says which of them are actually worth the effort, in order.
Every item ships as its own small PR with unit tests for the pure logic, README and version bump (see AGENTS.md)._

## 1. Network tools: subnet tools (done: split/compare v2.13.0, merge/export/validation v2.14.0)

The CIDR calculator is the tool people use for practical work, and subnetting is the part it lacks.

- Split a range into /N subnets (IPv4 and IPv6), with a limit on the number of results.
- Compare two ranges: equal, contains, contained by, overlaps, disjoint.
- Merge/aggregate a list of ranges into the smallest set of CIDRs.
- Copy results to the clipboard and export CSV/JSON.
- Clearer input validation messages.

Pure BigInt logic in `network-tools/src/lib/`, tested with Vitest. May be delivered as two or three PRs (split and
compare first, merge and export after).

## 2. Audio visualizer: recovery from mid-run failures (done, v2.15.0)

- Microphone unplugged while running: react to the track's `ended` event with a clear message and a way to continue.
- `AudioContext` created in the `suspended` state (iOS and others): resume on the user's gesture.
- Decision logic as small pure functions with tests; the hardware cases need a manual check.

## 3. Camera utils

- **Done (v2.16.0):** brightness/contrast sliders; fixed the download ignoring the sepia, pixelate and edge filters; shared
  render path for preview and download; the first unit tests for this tool.
- **Open, a separate larger change:** recording the filtered video. The tool only filters *captured photos*; the live
  preview is the raw camera. Recording a filtered video first needs a live filtered preview (per-frame rendering on a
  canvas, with ASCII and edge detection being heavy at 1024 px, probably needing a lower preview resolution or the
  fractal-style Web Worker approach), then `MediaRecorder` on `canvas.captureStream()`, reusing the audio visualizer's
  `recording.ts` helpers. Only worth it if a live filtered preview is wanted in its own right.

## Not worth doing (no evidence of a need)

- WebGL acceleration, performance profiling, memory and audio-processing optimizations: no measured problem to fix.
- "Better frequency analysis": too vague to act on.
- Customizable layout, more visualization modes: nice to have only.
- API documentation: these are apps, not libraries.

## Manual checks no test covers

A short pass on the deployed site is worth more than another feature:

- Microphone selection and the remembered device (real hardware, plugging in/out).
- Effects on a real song; recording with 3D and effects on, then playing the file back (audio present?).
- Safari/iOS: MP4 recording, the CSS fullscreen fallback, touch gestures.
- Offline mode again with the current build (service worker plus the new worker and 3D bundles).
