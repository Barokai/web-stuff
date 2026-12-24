import { showVersion } from '../../shared/version';
import { showInstallButton } from '../../shared/install';
import { registerServiceWorker } from '../../shared/pwa';
import readme from '../README.md?raw';
import { renderDocs } from '../../shared/docs';
import { FractalRenderer } from './viz/fractal-renderer';
import { ParticleSystem } from './viz/particles';
import { Landscape } from './viz/landscape';
import { EffectsChain, type EffectSettings } from './viz/effects';
import { applyGain, schemeColor, type ColorScheme } from './viz/colors';
import { BeatDetector, PeakHold, logBands } from './viz/analysis';
import { formatElapsed, pickRecordingMimeType, recordingFileName } from './viz/recording';
import { classifyGesture, cycle, isDoubleTap, type Point } from './viz/gestures';
import { loadSavedMicrophone, microphoneOptions, preferredDevice, saveMicrophone } from './viz/microphones';
import { audioHint, microphoneLostMessage, resumeOnGesture } from './viz/recovery';
import { audioLevel, describeAudioError } from './viz/feedback';
import { BUILT_IN_PRESETS, cleanPresetName, loadUserPresets, saveUserPresets, type Settings } from './viz/presets';

interface Window {
  webkitAudioContext: typeof AudioContext;
}

type VisualizationMode = 'bars' | 'waves' | 'circles' | 'fractal' | 'spectrum' | 'beat' | 'particles' | 'landscape';
interface VisualizationStates {
  [key: string]: boolean;
}

document.addEventListener("DOMContentLoaded", () => {
  let startTime = Date.now();

  const startButton = document.getElementById(
    "startButton"
  ) as HTMLButtonElement;
  const canvas = document.getElementById("visualizer") as HTMLCanvasElement;
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  const microphoneInfo = document.getElementById(
    "microphoneInfo"
  ) as HTMLDivElement;
  const soundWarning = document.getElementById(
    "soundWarning"
  ) as HTMLDivElement;
  const microphoneSelector = document.getElementById("microphoneSelector") as HTMLDivElement;
  const microphoneList = document.getElementById("microphoneList") as HTMLSelectElement;
  const changeMicButton = document.getElementById("changeMicButton") as HTMLButtonElement;
  let audioContext: AudioContext | undefined;
  let analyser: AnalyserNode | undefined;
  let microphoneLabel: string = "";
  let soundTimeout: ReturnType<typeof setTimeout> | undefined;
  let currentStream: MediaStream | null = null;
  const fileButton = document.getElementById("fileButton") as HTMLButtonElement;
  const audioFile = document.getElementById("audioFile") as HTMLInputElement;
  let audioPlayer = document.getElementById("audioPlayer") as HTMLAudioElement;
  const colorSchemeSelect = document.getElementById("colorScheme") as HTMLSelectElement;
  const gainInput = document.getElementById("gain") as HTMLInputElement;
  const gainValue = document.getElementById("gainValue") as HTMLOutputElement;
  const smoothingInput = document.getElementById("smoothing") as HTMLInputElement;
  const smoothingValue = document.getElementById("smoothingValue") as HTMLOutputElement;
  const fftSizeSelect = document.getElementById("fftSize") as HTMLSelectElement;
  let colorScheme = colorSchemeSelect.value as ColorScheme;
  let gain = Number(gainInput.value);
  let smoothing = Number(smoothingInput.value);
  let fftSize = Number(fftSizeSelect.value);

  /** Applies the current settings to a (new or running) analyser. */
  function configureAnalyser(node: AnalyserNode) {
    node.fftSize = fftSize;
    node.smoothingTimeConstant = smoothing;
  }

  colorSchemeSelect.addEventListener("change", () => {
    colorScheme = colorSchemeSelect.value as ColorScheme;
  });
  gainInput.addEventListener("input", () => {
    gain = Number(gainInput.value);
    gainValue.textContent = `${gain.toFixed(1)}x`;
  });
  smoothingInput.addEventListener("input", () => {
    smoothing = Number(smoothingInput.value);
    smoothingValue.textContent = smoothing.toFixed(2);
    if (analyser) analyser.smoothingTimeConstant = smoothing;
  });
  fftSizeSelect.addEventListener("change", () => {
    fftSize = Number(fftSizeSelect.value);
    if (analyser) analyser.fftSize = fftSize;
  });

  // Effects apply to audio files only (the microphone is never played back, so echo/reverb would be invisible noise).
  const effectInputs = ['bass', 'treble', 'echo', 'reverb'] as const;
  const effectSettings: EffectSettings = { bass: 0, treble: 0, echo: 0, reverb: 0 };
  let effectsChain: EffectsChain | null = null;
  for (const name of effectInputs) {
    const input = document.getElementById(name) as HTMLInputElement;
    const output = document.getElementById(`${name}Value`) as HTMLOutputElement;
    input.addEventListener('input', () => {
      effectSettings[name] = Number(input.value);
      output.textContent = name === 'bass' || name === 'treble' ? `${input.value} dB` : `${Math.round(Number(input.value) * 100)}%`;
      effectsChain?.apply(effectSettings);
    });
  }

  const presetList = document.getElementById("presetList") as HTMLSelectElement;
  const savePresetButton = document.getElementById("savePreset") as HTMLButtonElement;
  const deletePresetButton = document.getElementById("deletePreset") as HTMLButtonElement;
  let userPresets = loadUserPresets(localStorage);

  function currentSettings(): Settings {
    return {
      colorScheme,
      gain,
      smoothing,
      fftSize,
      modes: { bars: false, waves: false, circles: false, fractal: false, spectrum: false, beat: false, particles: false, landscape: false, ...activeVisualizations },
    };
  }

  function applySettings(settings: Settings) {
    colorScheme = settings.colorScheme;
    gain = settings.gain;
    smoothing = settings.smoothing;
    fftSize = settings.fftSize;
    colorSchemeSelect.value = colorScheme;
    gainInput.value = String(gain);
    gainValue.textContent = `${gain.toFixed(1)}x`;
    smoothingInput.value = String(smoothing);
    smoothingValue.textContent = smoothing.toFixed(2);
    fftSizeSelect.value = String(fftSize);
    activeVisualizations = { ...settings.modes };
    if (analyser) {
      analyser.fftSize = fftSize;
      analyser.smoothingTimeConstant = smoothing;
    }
    updateButtonStates();
  }

  function renderPresetList(selected = "") {
    presetList.replaceChildren(new Option("Custom", ""));
    const group = (label: string, names: string[]) => {
      if (names.length === 0) return;
      const optgroup = document.createElement("optgroup");
      optgroup.label = label;
      names.forEach((name) => optgroup.append(new Option(name, name)));
      presetList.append(optgroup);
    };
    group("Built-in", Object.keys(BUILT_IN_PRESETS));
    group("Saved", Object.keys(userPresets));
    presetList.value = selected;
    deletePresetButton.disabled = !(selected in userPresets);
  }

  presetList.addEventListener("change", () => {
    const name = presetList.value;
    const settings = BUILT_IN_PRESETS[name] ?? userPresets[name];
    if (settings) applySettings(settings);
    deletePresetButton.disabled = !(name in userPresets);
  });

  savePresetButton.addEventListener("click", () => {
    const name = cleanPresetName(prompt("Name for this preset:") ?? "");
    if (!name) return;
    userPresets = { ...userPresets, [name]: currentSettings() };
    if (!saveUserPresets(localStorage, userPresets)) {
      microphoneInfo.textContent = "Could not save the preset (browser storage unavailable)";
    }
    renderPresetList(name);
  });

  deletePresetButton.addEventListener("click", () => {
    const { [presetList.value]: _removed, ...rest } = userPresets;
    userPresets = rest;
    saveUserPresets(localStorage, userPresets);
    renderPresetList();
  });

  // Moving a control away from a preset's values makes the selection "Custom" again.
  document.querySelector(".settings")!.addEventListener("input", (event) => {
    if (event.target !== presetList) presetList.value = "";
  });
  document.querySelector(".settings")!.addEventListener("change", (event) => {
    if (event.target !== presetList) presetList.value = "";
  });

  // --- Recording: canvas video + the analysed audio, saved as a WebM/MP4 download ---
  const recordButton = document.getElementById("recordButton") as HTMLButtonElement;
  const recordingMimeType =
    typeof MediaRecorder === "undefined" ? null : pickRecordingMimeType((type) => MediaRecorder.isTypeSupported(type));
  let recordingDestination: MediaStreamAudioDestinationNode | undefined;
  let recorder: MediaRecorder | undefined;
  let recordingStartedAt = 0;
  let recordingTimer: ReturnType<typeof setInterval> | undefined;

  /** Routes the analysed audio into a stream the recorder can use (nothing is played through it). */
  function attachRecordingTap() {
    recordingDestination = audioContext!.createMediaStreamDestination();
    analyser!.connect(recordingDestination);
  }

  function updateRecordButton() {
    const recording = recorder?.state === "recording";
    recordButton.textContent = recording ? `Stop recording ${formatElapsed(Date.now() - recordingStartedAt)}` : "Record";
    recordButton.classList.toggle("active", recording);
    recordButton.disabled = !recordingMimeType || !(isRunning || recording);
    if (!recordingMimeType) recordButton.title = "Recording is not supported by this browser";
  }

  function startRecording() {
    if (!recordingMimeType || !recordingDestination || recorder?.state === "recording") return;
    const stream = new MediaStream([
      ...canvas.captureStream(30).getVideoTracks(),
      ...recordingDestination.stream.getAudioTracks(),
    ]);
    const chunks: Blob[] = [];
    const active = new MediaRecorder(stream, { mimeType: recordingMimeType });
    active.ondataavailable = (event) => event.data.size > 0 && chunks.push(event.data);
    active.onstop = () => {
      clearInterval(recordingTimer);
      stream.getTracks().forEach((track) => track.stop());
      if (chunks.length > 0) {
        const url = URL.createObjectURL(new Blob(chunks, { type: recordingMimeType }));
        const link = document.createElement("a");
        link.href = url;
        link.download = recordingFileName(new Date(), recordingMimeType);
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
      }
      updateRecordButton();
    };
    recorder = active;
    recordingStartedAt = Date.now();
    recordingTimer = setInterval(updateRecordButton, 500);
    active.start(1000);
    updateRecordButton();
  }

  function stopRecording() {
    if (recorder?.state === "recording") recorder.stop();
  }

  recordButton.addEventListener("click", () => (recorder?.state === "recording" ? stopRecording() : startRecording()));

  const levelMeter = document.querySelector(".level") as HTMLDivElement;
  const levelBar = document.getElementById("levelBar") as HTMLDivElement;

  function showLevel(level: number) {
    levelBar.style.width = `${Math.round(level * 100)}%`;
    levelMeter.setAttribute("aria-valuenow", String(Math.round(level * 100)));
  }

  let objectUrl: string | undefined;
  // Bumped on every (re)start/stop so an older animation loop ends instead of running alongside a new one.
  let loopId = 0;

  // Add new controls
  let isFullscreen = false;
  let activeVisualizations: VisualizationStates = {
    bars: true,
    waves: false,
    circles: false,
    fractal: false,
    spectrum: false,
    beat: false,
    particles: false,
    landscape: false
  };
  let isRunning = false;

  const toggleFullscreenBtn = document.getElementById("toggleFullscreen") as HTMLButtonElement;
  const visualizationToggles = document.querySelectorAll('.visualization-toggle') as NodeListOf<HTMLButtonElement>;

  const fractalViz = new FractalRenderer();
  const particles = new ParticleSystem();
  const landscape = new Landscape();
  const landscapeButton = document.querySelector('[data-mode=landscape]') as HTMLButtonElement;
  if (!landscape.supported) {
    landscapeButton.disabled = true;
    landscapeButton.title = 'WebGL is not available in this browser';
  }
  const beatDetector = new BeatDetector();
  const peakHold = new PeakHold();
  let beatFlash = 0;
  let currentBpm: number | null = null;

  function updateButtonStates() {
    updateRecordButton();
    startButton.textContent = isRunning ? "Stop Visualizer" : "Start Visualizer";
    startButton.classList.toggle('active', isRunning);
    visualizationToggles.forEach(btn => {
      const mode = btn.dataset.mode as VisualizationMode;
      btn.classList.toggle('active', activeVisualizations[mode]);
      btn.setAttribute('aria-pressed', String(!!activeVisualizations[mode]));
    });
  }

  /** Native fullscreen where supported (not on iPhone), otherwise a CSS-only fullscreen. */
  function toggleFullscreen() {
    if (!canvas.requestFullscreen) {
      isFullscreen = !isFullscreen;
      canvas.classList.toggle('fullscreen', isFullscreen);
      return;
    }
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      canvas.requestFullscreen().catch(() => {
        isFullscreen = true;
        canvas.classList.add('fullscreen');
      });
    }
  }

  toggleFullscreenBtn.addEventListener("click", toggleFullscreen);

  document.addEventListener('fullscreenchange', () => {
    isFullscreen = !!document.fullscreenElement;
    canvas.classList.toggle('fullscreen', isFullscreen);
  });

  // Touch gestures on the canvas: double tap = fullscreen, swipe = next/previous color scheme.
  const schemes = Array.from(colorSchemeSelect.options).map(option => option.value);
  let touchStart: Point | null = null;
  let lastTap: number | null = null;
  canvas.addEventListener('touchstart', event => {
    const touch = event.touches[0];
    touchStart = { x: touch.clientX, y: touch.clientY, t: event.timeStamp };
  }, { passive: true });
  canvas.addEventListener('touchend', event => {
    const touch = event.changedTouches[0];
    if (!touchStart || !touch) return;
    const gesture = classifyGesture(touchStart, { x: touch.clientX, y: touch.clientY, t: event.timeStamp });
    touchStart = null;
    if (gesture === 'tap') {
      if (isDoubleTap(lastTap, event.timeStamp)) {
        lastTap = null;
        toggleFullscreen();
      } else {
        lastTap = event.timeStamp;
      }
    } else if (gesture) {
      colorSchemeSelect.value = cycle(schemes, colorSchemeSelect.value, gesture === 'swipe-left' ? 1 : -1);
      colorSchemeSelect.dispatchEvent(new Event('change'));
      presetList.value = "";
    }
  });

  // Keyboard shortcuts (ignored while typing in a field).
  document.addEventListener('keydown', event => {
    const target = event.target as HTMLElement;
    if (event.ctrlKey || event.metaKey || event.altKey || /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(target.tagName)) return;
    if (event.key === 'f') toggleFullscreen();
    else if (event.key === ' ') {
      event.preventDefault();
      startButton.click();
    }
  });

  // Remove old mode button listeners and add new toggle listeners
  visualizationToggles.forEach(btn => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.mode as VisualizationMode;
      activeVisualizations[mode] = !activeVisualizations[mode];
      updateButtonStates();
    });
  });

  async function checkMicrophonePermission() {
    try {
      // First try to get devices - this will trigger permission prompt
      const devices = await navigator.mediaDevices.enumerateDevices();
      const hasMicrophone = devices.some(device => device.kind === 'audioinput');

      if (!hasMicrophone) {
        microphoneInfo.textContent = "No microphone found!";
        return false;
      }

      // Then explicitly request microphone access
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(track => track.stop()); // Clean up test stream
      return true;
    } catch (err) {
      console.error("Microphone permission error:", err);
      microphoneInfo.textContent = describeAudioError(err, "microphone");
      return false;
    }
  }

  async function initAudio() {
    if (isRunning) {
      return;
    }

    startTime = Date.now();
    beatDetector.reset();
    particles.clear();
    landscape.reset();

    // Check for HTTPS
    if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost') {
      microphoneInfo.textContent = "This app requires HTTPS to access the microphone";
      return;
    }

    const hasPermission = await checkMicrophonePermission();
    if (hasPermission) {
      const options = microphoneOptions(await navigator.mediaDevices.enumerateDevices());
      startVisualization(preferredDevice(loadSavedMicrophone(localStorage), options));
    }
  }

  (async () => {
    const hasPermission = await checkMicrophonePermission();
    if (hasPermission) {
      initAudio();
    }
  })();

  startButton.addEventListener("click", () => {
    if (!isRunning) {
      initAudio();
    } else {
      stopVisualization();
    }
  });

  changeMicButton.addEventListener("click", () => {
    updateMicrophoneList();
    const visible = microphoneSelector.classList.toggle("visible");
    changeMicButton.setAttribute("aria-expanded", String(visible));
  });

  microphoneList.addEventListener("change", () => {
    if (microphoneList.value) {
      saveMicrophone(localStorage, microphoneList.value);
      microphoneSelector.classList.remove("visible");
      changeMicButton.setAttribute("aria-expanded", "false");
      startVisualization(microphoneList.value);
    }
  });

  async function updateMicrophoneList() {
    try {
      const options = microphoneOptions(await navigator.mediaDevices.enumerateDevices());
      while (microphoneList.options.length > 1) {
        microphoneList.options.remove(1);
      }
      options.forEach(mic => microphoneList.add(new Option(mic.label, mic.deviceId)));
      const active = currentStream?.getAudioTracks()[0]?.getSettings().deviceId;
      const selected = active ?? preferredDevice(loadSavedMicrophone(localStorage), options);
      if (selected && options.some(o => o.deviceId === selected)) microphoneList.value = selected;
      microphoneList.options[0].text = options.length ? "Select a microphone..." : "No microphones found";
    } catch (err) {
      console.error('Error listing microphones:', err);
    }
  }

  // Keep the list current when devices are plugged in or removed.
  navigator.mediaDevices?.addEventListener?.("devicechange", async () => {
    if (microphoneSelector.classList.contains("visible")) updateMicrophoneList();
    // Reconnect automatically when the microphone that was lost comes back.
    if (lostDeviceId && !isRunning) {
      try {
        const options = microphoneOptions(await navigator.mediaDevices.enumerateDevices());
        const returned = preferredDevice(lostDeviceId, options);
        if (returned) startVisualization(returned);
      } catch (err) {
        console.error('Error checking for the returned microphone:', err);
      }
    }
  });

  fileButton.addEventListener("click", () => audioFile.click());

  audioFile.addEventListener("change", () => {
    const file = audioFile.files?.[0];
    if (file) {
      startFileVisualization(file);
    }
    audioFile.value = "";
  });

  function releaseSources() {
    stopRecording();
    stopResumeListeners?.();
    stopResumeListeners = undefined;
    audioHintElement.hidden = true;
    effectsChain = null;
    if (currentStream) {
      currentStream.getTracks().forEach(track => track.stop());
      currentStream = null;
    }
    audioPlayer.pause();
    audioPlayer.hidden = true;
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = undefined;
    }
    if (audioContext) {
      audioContext.close();
      audioContext = undefined;
    }
  }

  async function startFileVisualization(file: File) {
    releaseSources();
    startTime = Date.now();
    beatDetector.reset();
    particles.clear();
    landscape.reset();
    microphoneInfo.textContent = `Loading ${file.name}...`;
    startButton.disabled = true;

    lostDeviceId = undefined;
    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    keepAudioRunning(audioContext);
    analyser = audioContext.createAnalyser();
    configureAnalyser(analyser);
    attachRecordingTap();

    // An <audio> element can only ever be wrapped by one MediaElementSourceNode, so use a fresh one per file.
    const freshPlayer = audioPlayer.cloneNode(false) as HTMLAudioElement;
    audioPlayer.replaceWith(freshPlayer);
    audioPlayer = freshPlayer;

    objectUrl = URL.createObjectURL(file);
    audioPlayer.src = objectUrl;
    audioPlayer.hidden = false;
    // The player's own controls drive playback; the analyser taps the element and passes sound on to the speakers.
    const source = audioContext.createMediaElementSource(audioPlayer);
    effectsChain = new EffectsChain(audioContext);
    effectsChain.apply(effectSettings);
    source.connect(effectsChain.input);
    effectsChain.output.connect(analyser);
    analyser.connect(audioContext.destination);

    try {
      await audioPlayer.play();
    } catch (err) {
      console.error("Could not play audio file:", err);
      microphoneInfo.textContent = describeAudioError(err, "file");
      releaseSources();
      startButton.disabled = false;
      return;
    }
    startButton.disabled = false;

    microphoneInfo.textContent = `Audio file: ${file.name}`;
    microphoneSelector.classList.remove("visible");
    soundWarning.style.display = "none";
    isRunning = true;
    updateButtonStates();
    visualize(new Uint8Array(analyser.frequencyBinCount), ++loopId);
  }

  const audioHintElement = document.getElementById("audioHint") as HTMLDivElement;
  let stopResumeListeners: (() => void) | undefined;
  let lostDeviceId: string | undefined;

  /** Shows a hint while the browser keeps the context suspended (autoplay policy, iOS interruptions) and resumes it on interaction. */
  function keepAudioRunning(context: AudioContext) {
    stopResumeListeners?.();
    const update = () => {
      if (context !== audioContext) return; // a replaced context must not touch the hint
      const hint = audioHint(context.state);
      audioHintElement.hidden = hint === null;
      audioHintElement.textContent = hint ?? "";
    };
    context.onstatechange = update;
    if (context.state !== "running") {
      context.resume().catch(() => {});
      stopResumeListeners = resumeOnGesture(context, document);
    }
    update();
  }

  /** The microphone vanished while running: stop cleanly, say so, and reconnect when it returns. */
  function handleMicrophoneLost(label: string, deviceId: string | undefined) {
    if (!isRunning) return;
    lostDeviceId = deviceId;
    stopVisualization();
    microphoneInfo.textContent = microphoneLostMessage(label);
    updateMicrophoneList();
    microphoneSelector.classList.add("visible");
    changeMicButton.setAttribute("aria-expanded", "true");
  }

  function startVisualization(deviceId?: string) {
    lostDeviceId = undefined;
    audioPlayer.pause();
    audioPlayer.hidden = true;
    stopRecording();
    beatDetector.reset();
    particles.clear();
    landscape.reset();
    microphoneInfo.textContent = "Starting microphone...";
    startButton.disabled = true;
    if (currentStream) {
      currentStream.getTracks().forEach(track => track.stop());
    }

    audioContext = new (window.AudioContext ||
      (window as any).webkitAudioContext)();
    keepAudioRunning(audioContext);
    analyser = audioContext.createAnalyser();
    configureAnalyser(analyser);
    attachRecordingTap();
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const constraints = {
      audio: deviceId ? { deviceId: { exact: deviceId } } : true
    };

    navigator.mediaDevices
      .getUserMedia(constraints)
      .then(async (stream) => {
        currentStream = stream;
        const source = audioContext!.createMediaStreamSource(stream);
        source.connect(analyser!);

        // Get the audio track
        const audioTrack = stream.getAudioTracks()[0];
        console.log('Audio track:', audioTrack);
        audioTrack.addEventListener('ended', () => {
          if (currentStream === stream) handleMicrophoneLost(audioTrack.label, audioTrack.getSettings().deviceId);
        });

        try {
          // Wait for devices to be enumerated
          const devices = await navigator.mediaDevices.enumerateDevices();
          console.log('Available devices:', devices);

          // Find matching device
          const matchingDevice = devices.find(device =>
            device.kind === 'audioinput' &&
            device.deviceId === audioTrack.getSettings().deviceId
          );

          if (matchingDevice) {
            microphoneLabel = matchingDevice.label || `Microphone (${matchingDevice.deviceId})`;
          } else {
            microphoneLabel = `Active Microphone (${audioTrack.label})`;
          }

          console.log('Selected microphone:', microphoneLabel);
          microphoneInfo.textContent = `Microphone: ${microphoneLabel}`;

          // Add a small delay before starting visualization to allow audio system to initialize
          setTimeout(() => {
            visualize(dataArray, ++loopId);
            isRunning = true;
            startButton.disabled = false;
            updateButtonStates();
            microphoneSelector.classList.remove("visible");
          }, 500);
        } catch (err) {
          console.error('Error getting device info:', err);
          microphoneLabel = audioTrack.label || 'Unknown Microphone';
          microphoneInfo.textContent = `Microphone: ${microphoneLabel}`;
          startButton.disabled = false;
        }
      })
      .catch((err) => {
        console.error("Error accessing microphone:", err);
        microphoneInfo.textContent = describeAudioError(err, "microphone");
        startButton.disabled = false;
      });
  }

  function stopVisualization() {
    loopId++;
    releaseSources();
    showLevel(0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    isRunning = false;
    updateButtonStates();
  }

  function showSoundWarning() {
    soundWarning.innerHTML = `
      No sound detected! <button class="button" onclick="document.getElementById('changeMicButton').click()">
        Change Microphone?
      </button>
    `;
    soundWarning.style.display = "block";
  }

  function visualize(dataArray: Uint8Array<ArrayBuffer>, id: number) {
    if (id !== loopId) return;
    // The detail setting can change fftSize while running, which changes the number of bins.
    if (dataArray.length !== analyser!.frequencyBinCount) {
      dataArray = new Uint8Array(analyser!.frequencyBinCount);
    }
    analyser!.getByteFrequencyData(dataArray);
    applyGain(dataArray, gain);
    showLevel(audioLevel(dataArray));
    ctx.fillStyle = "#111";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw each active visualization
    if (activeVisualizations.landscape) landscape.draw(ctx, dataArray, colorScheme);
    if (activeVisualizations.fractal) fractalViz.draw(ctx, dataArray);
    if (activeVisualizations.bars) drawBars(dataArray);
    if (activeVisualizations.waves) drawWaves(dataArray);
    if (activeVisualizations.circles) drawCircles(dataArray);
    if (activeVisualizations.spectrum) drawSpectrum(dataArray);
    if (activeVisualizations.beat) drawBeat(dataArray);
    if (activeVisualizations.particles) drawParticles(dataArray);

    // Calculate volumes for warning system
    let maxVolume = 0;
    let totalVolume = 0;

    for (let i = 0; i < dataArray.length; i++) {
      maxVolume = Math.max(maxVolume, dataArray[i]);
      totalVolume += dataArray[i];
    }

    const avgVolume = totalVolume / dataArray.length;

    // Adjusted sound detection with initial grace period
    const gracePeriod = 3000; // 3 seconds
    const timeSinceStart = Date.now() - startTime;

    if (timeSinceStart > gracePeriod && maxVolume < 25 && avgVolume < 5) {
      if (!soundTimeout) {
        soundTimeout = setTimeout(() => {
          showSoundWarning();
        }, 2000);
      }
    } else {
      if (soundTimeout) {
        clearTimeout(soundTimeout);
        soundTimeout = undefined;
        soundWarning.style.display = "none";
      }
    }

    requestAnimationFrame(() => visualize(dataArray, id));
  }

  function drawBars(dataArray: Uint8Array) {
    const barWidth = (canvas.width / dataArray.length) * 2.5;
    let x = 0;

    for (let i = 0; i < dataArray.length; i++) {
      const barHeight = dataArray[i];
      ctx.fillStyle = schemeColor(colorScheme, barHeight / 255);
      ctx.fillRect(x, canvas.height - barHeight / 2, barWidth, barHeight / 2);

      x += barWidth + 1;
    }
  }

  function drawParticles(dataArray: Uint8Array) {
    particles.update(dataArray, canvas.width, canvas.height);
    for (const p of particles.particles) {
      ctx.fillStyle = schemeColor(colorScheme, p.hue, p.life);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, 2 * Math.PI);
      ctx.fill();
    }
  }

  function drawWaves(dataArray: Uint8Array) {
    const sliceWidth = canvas.width / dataArray.length;
    ctx.beginPath();
    ctx.lineWidth = 2;
    ctx.strokeStyle = schemeColor(colorScheme, 0.7);

    let x = 0;
    for (let i = 0; i < dataArray.length; i++) {
      const v = dataArray[i] / 128.0;
      const y = (v * canvas.height) / 2;

      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
      x += sliceWidth;
    }
    ctx.lineTo(canvas.width, canvas.height / 2);
    ctx.stroke();
  }

  function drawSpectrum(dataArray: Uint8Array) {
    const bands = logBands(dataArray, 48);
    const peaks = peakHold.update(bands);
    const slot = canvas.width / bands.length;
    const barWidth = slot * 0.7;
    const maxHeight = canvas.height * 0.8;
    bands.forEach((value, i) => {
      const x = i * slot + (slot - barWidth) / 2;
      const height = (value / 255) * maxHeight;
      ctx.fillStyle = schemeColor(colorScheme, i / bands.length, 0.85);
      ctx.fillRect(x, canvas.height - height, barWidth, height);
      // Peak-hold cap
      ctx.fillStyle = "#fff";
      ctx.fillRect(x, canvas.height - (peaks[i] / 255) * maxHeight - 3, barWidth, 2);
    });
    // Frequency labels (approximate: bands are log-spaced from ~lowest bin to Nyquist)
    const nyquist = (audioContext?.sampleRate ?? 44100) / 2;
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.font = "12px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`${Math.round(nyquist / dataArray.length)} Hz`, 4, canvas.height - 4);
    ctx.textAlign = "right";
    ctx.fillText(`${(nyquist / 1000).toFixed(1)} kHz`, canvas.width - 4, canvas.height - 4);
  }

  function drawBeat(dataArray: Uint8Array) {
    const state = beatDetector.update(dataArray, performance.now());
    if (state.beat) beatFlash = 1;
    currentBpm = state.bpm;
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = Math.min(centerX, centerY) * (0.3 + 0.7 * (1 - beatFlash));
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
    ctx.strokeStyle = schemeColor(colorScheme, 0.9, beatFlash);
    ctx.lineWidth = 2 + 10 * beatFlash;
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.font = "16px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(currentBpm ? `~${currentBpm} BPM` : "listening for a beat...", 12, 24);
    beatFlash = Math.max(0, beatFlash - 0.06);
  }

  function drawCircles(dataArray: Uint8Array) {
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;

    for (let i = 0; i < dataArray.length; i++) {
      const value = dataArray[i];
      const radius = (value / 255) * Math.min(centerX, centerY);

      ctx.beginPath();
      ctx.strokeStyle = schemeColor(colorScheme, i / dataArray.length, 0.5);
      ctx.lineWidth = 2;
      ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
      ctx.stroke();
    }
  }

  visualizationToggles.forEach((btn) => btn.addEventListener("click", () => (presetList.value = "")));
  renderPresetList("Default");
  updateRecordButton();
});

renderDocs(readme);

registerServiceWorker();
showInstallButton(showVersion());
