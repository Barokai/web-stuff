# Audio Visualizer

An interactive audio visualizer that visualizes microphone input or a local audio file and displays real-time visualizations.

## Features

- Multiple visualization modes:
  - Frequency Bars: Color-coded amplitude display
  - Wave Pattern: Oscilloscope-style waveform
  - Circular: Concentric audio-reactive circles
  - Fractal: Audio-reactive geometric patterns
  - Spectrum: Log-spaced frequency analyzer with peak-hold caps and frequency range labels
  - Beat: Energy-based beat detection (bass spikes) with a pulsing ring and a tempo estimate (BPM, shown after a few beats; best with a steady beat)
- Real-time audio processing
- Microphone selection support
- Audio source selection: microphone or a local audio file (played through the speakers with player controls; the file never leaves your device)
- Color schemes (Spectrum, Ocean, Fire, Mono) for bars, waves and circles
- Adjustable sensitivity (gain), smoothing and detail (number of frequency bands), applied live
- Presets: built-in looks (Default, Calm ocean, Fire dance, Mono scope) and your own, saved in the browser's local storage (never leaves your device)
- Live audio level meter under the canvas
- Clear status and error messages (starting/loading states; denied, missing or busy microphone; unplayable files), announced to screen readers
- Recording: save the canvas together with the audio as a WebM (or MP4) video, entirely in the browser
- Fullscreen mode (with a CSS fallback where the Fullscreen API is missing, e.g. iPhone)
- Recovers from failures: if the microphone is unplugged while running, the visualizer stops with a clear message and reconnects by itself when the device returns; if the browser keeps audio paused (autoplay policy, iOS interruptions), a hint appears and any click or tap resumes it
- Mobile-friendly layout with larger touch targets, touch gestures and keyboard shortcuts; toggle state, panels and the canvas are exposed to assistive technology
- Audio level monitoring
- Particle mode: sound-reactive bursts rising from the bottom
- 3D mode: a WebGL landscape of recent spectra
- Audio effects for played files: bass, treble, echo and reverb
- Multiple visualization combinations

## Technologies

- TypeScript
- Web Audio API
- Canvas API
- ES Modules
- Bun for development

## Usage

1. Allow microphone access when prompted
2. Select your preferred microphone if multiple are available
3. Click "Start Visualizer" to begin
4. Toggle different visualization modes
5. Use fullscreen for immersive experience
6. Monitor audio levels with built-in warning system

## Controls

- **Start/Stop**: Toggle audio processing
- **Fullscreen**: Toggle fullscreen mode (key `F`, or double-tap the canvas)
- **Swipe left/right on the canvas**: Next/previous color scheme
- **Space**: Start/stop (when no control has focus)
- **Record / Stop recording**: Record the visualization and its audio while it is running; the file downloads when you stop (or when the source changes). Needs a browser with `MediaRecorder`; the button is disabled otherwise
- **Visualization Toggles**: Enable/disable different visualizations
- **Colors / Sensitivity / Smoothing / Detail**: Tune the look and responsiveness; changes apply immediately (the fractal mode keeps its own colors)
- **Preset / Save as... / Delete**: Apply a built-in or saved look (colors, sensitivity, smoothing, detail and active modes); save the current settings under a name; delete a saved one. Changing any control switches the selection back to "Custom"
- **Microphone Selection**: Choose input device. The list hides duplicate system aliases, preselects the active device, updates when devices are plugged in or removed, and closes after a choice. The choice is remembered and used on the next start if the device is still there
- **Effects (audio files only)**: Bass and treble (±12 dB shelves at 200 Hz / 3 kHz), echo and reverb amounts. They change what you hear, what is visualized and what is recorded, live while the file plays. They are not applied to the microphone (it is never played back) and are not part of presets
- **Play Audio File**: Pick an audio file to visualize instead of the microphone (pick the microphone again to switch back)

## How it works

### Audio pipeline

```
microphone (getUserMedia) ─► MediaStreamSource ────────────┐
                                                           ├─► AnalyserNode ─► MediaStreamDestination ─► MediaRecorder
audio file (<audio>) ─► MediaElementSource ─► EffectsChain ┘        └─► speakers (files only)
```

- The microphone stream (or the `<audio>` element playing a chosen file) feeds an `AnalyserNode`. For files, the sound first passes the `EffectsChain` (bass/treble shelf filters, then dry + feedback-delay echo + convolution reverb in parallel; the reverb impulse is generated decaying noise). A file is also routed to the speakers; the microphone never is, to avoid feedback.
- Every animation frame (`requestAnimationFrame`) the page reads `getByteFrequencyData` (0-255 per frequency bin, `fftSize / 2` bins) into one shared array. **Sensitivity** multiplies it (clamped to 255) before any mode draws.
- **Smoothing** is the analyser's `smoothingTimeConstant` (how much of the previous frame is blended in); **Detail** is `fftSize`.
- The level meter shows the mean of the frame's bins (doubled, so quiet music still moves it). The "no sound" warning appears when the signal stays near silence (max bin < 25, mean < 5) for 2 seconds, starting 3 seconds after the start.
- Recording mixes the canvas stream (`captureStream(30)`) with the audio from a `MediaStreamDestination` into a `MediaRecorder`; nothing leaves the browser.

### Visualization modes

- **Bars**: one bar per bin, height proportional to its value, colored by height.
- **Waves**: the frequency values drawn as one connected line across the canvas.
- **Circles**: one concentric circle per bin, its radius proportional to the bin's value.
- **Fractal**: a Julia set rendered per pixel. Bass modulates zoom and the Julia constant, mids the iteration count, treble the color rotation. It is the most CPU-heavy mode, so the pixels are computed in a Web Worker (`FractalRenderer` + `fractal.worker.ts`): the main thread sends the spectrum, paints the newest finished frame and keeps the other modes and controls responsive. The fractal can lag a frame or two behind the sound; where workers are unavailable it falls back to computing on the main thread.
- **Spectrum**: bins are grouped into log-spaced bands (`logBands`, band edges grow exponentially so bass gets as much room as treble, like human hearing), drawn as bars with slowly falling peak-hold caps (`PeakHold`).
- **Particles**: a `ParticleSystem` samples up to 32 regions of the spectrum; regions above ~35% level emit particles from the bottom edge, louder ones emit more, faster and larger. Particles arc under slight gravity and fade out (capped at 600), colored by their frequency position.
- **3D**: a slowly swaying wireframe landscape of the last 40 spectra (64 columns each, newest in front), rendered with WebGL (`Landscape`, small `mat4` helpers) into an offscreen canvas that is then drawn onto the main canvas, so recording and fullscreen work unchanged. Height and color follow the level and the color scheme. The button is disabled when WebGL is unavailable.
- **Beat**: an energy-based detector (`BeatDetector`). The average of the lowest eighth of the bins is compared with its average over the last ~45 frames; a spike 1.35x above it (and above an absolute floor, at least 280 ms after the previous beat) is a beat, which flashes the display. The tempo is the median of the last beat intervals, folded into 70-180 BPM. It is a heuristic: it works well for steady, bass-driven music and poorly for quiet or beatless audio.

Pure logic (colors, bands, beat detection, presets, recording names, gestures, microphone list) lives in `src/viz/*.ts` with unit tests; `src/script.ts` only wires it to the DOM.

### Performance tips

- Lower **Detail** (fewer bins) first on slow devices; every enabled mode is drawn each frame. The fractal runs in a worker, but a large canvas (fullscreen) still makes it update at a lower rate.
- A smaller canvas is cheaper: the fractal cost grows with the pixel count.
- Recording adds encoding work; stop it if frames drop.

## Browser compatibility

Based on the APIs used (not an exhaustive test matrix; see MDN for exact versions):

| Feature | Chrome / Edge | Firefox | Safari |
| --- | --- | --- | --- |
| Visualization, microphone, file playback (Web Audio, getUserMedia) | yes | yes | yes (`webkitAudioContext` fallback for old versions) |
| Recording (`MediaRecorder` + `canvas.captureStream`) | yes (WebM) | yes (WebM) | newer versions only (MP4); button is disabled when unsupported |
| Fullscreen API | yes | yes | desktop yes; iPhone uses the CSS fullscreen fallback |
| Offline / install (service worker) | yes | yes (no install prompt on desktop) | yes (add to Home Screen) |

Microphone access needs HTTPS or `localhost`.

## Setup

```bash
bun install
bun run watch
```

## Browser Requirements

- Modern browser with Web Audio API support
- JavaScript enabled
- HTTPS required (except on localhost)
- Microphone permissions
- Canvas 2D (WebGL is only needed for the optional 3D mode)
- Optional: `MediaRecorder` for recording, service workers for offline use

## Security Notes

- Microphone access is required
- No audio data is stored or transmitted
- All processing happens locally
- HTTPS is required for production use

## References

- [Web Audio API Documentation](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)
- [Canvas API](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API)
- [MediaDevices.getUserMedia()](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)

## Disclaimer

This tool was developed with help from AI coding assistants (GitHub Copilot and Claude). While the implementation has been tested, performance and behavior may vary across different browsers, audio devices, and systems. Please test thoroughly in your environment.
