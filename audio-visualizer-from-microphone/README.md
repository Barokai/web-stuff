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
- Mobile-friendly layout with larger touch targets, touch gestures and keyboard shortcuts; toggle state, panels and the canvas are exposed to assistive technology
- Audio level monitoring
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
- **Play Audio File**: Pick an audio file to visualize instead of the microphone (pick the microphone again to switch back)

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
- WebGL support recommended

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
