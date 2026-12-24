import { showVersion } from '../../shared/version';
import { showInstallButton } from '../../shared/install';
import { registerServiceWorker } from '../../shared/pwa';
import readme from '../README.md?raw';
import { renderDocs } from '../../shared/docs';
import { ImageProcessor } from './lib/image-processor';
import { isFilterName, renderFiltered, type FilterName } from './lib/filters';

document.addEventListener('DOMContentLoaded', () => {
  const video = document.getElementById('camera') as HTMLVideoElement;
  const canvas = document.getElementById('preview') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;
  const captureBtn = document.getElementById('captureBtn') as HTMLButtonElement;
  const downloadBtn = document.getElementById('downloadBtn') as HTMLButtonElement;
  const cameraInfo = document.getElementById('cameraInfo') as HTMLDivElement;
  const cameraWarning = document.getElementById('cameraWarning') as HTMLDivElement;
  const filterButtons = document.querySelectorAll('.filter-toggle') as NodeListOf<HTMLButtonElement>;
  const stopCameraBtn = document.getElementById('stopCameraBtn') as HTMLButtonElement;
  const cameraSelect = document.getElementById('cameraSelect') as HTMLSelectElement;
  let lastCapturedImage: ImageData | null = null;
  let isPhotoCaptured = false;

  const processor = new ImageProcessor();
  let currentFilter: FilterName = 'none';
  const brightnessInput = document.getElementById('brightness') as HTMLInputElement;
  const contrastInput = document.getElementById('contrast') as HTMLInputElement;
  const brightnessValue = document.getElementById('brightnessValue') as HTMLOutputElement;
  const contrastValue = document.getElementById('contrastValue') as HTMLOutputElement;
  const resetAdjustBtn = document.getElementById('resetAdjust') as HTMLButtonElement;
  const adjustments = () => ({ brightness: Number(brightnessInput.value), contrast: Number(contrastInput.value) });
  let stream: MediaStream | null = null;

  async function updateCameraList() {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cameras = devices.filter(device => device.kind === 'videoinput');

      cameraSelect.innerHTML = cameras.map(camera =>
        `<option value="${camera.deviceId}">${camera.label || `Camera ${camera.deviceId.slice(0, 4)}`}</option>`
      ).join('');

      cameraSelect.style.display = cameras.length > 1 ? 'block' : 'none';
    } catch (err) {
      console.error('Error listing cameras:', err);
    }
  }

  async function initCamera(deviceId?: string) {
    try {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }

      const constraints = {
        video: deviceId ?
          { deviceId: { exact: deviceId }, width: { max: 1024 }, height: { max: 1024 } } :
          { width: { max: 1024 }, height: { max: 1024 } }
      };

      stream = await navigator.mediaDevices.getUserMedia(constraints);
      video.srcObject = stream;
      video.style.display = 'block';
      canvas.style.display = 'none';
      captureBtn.disabled = false;
      stopCameraBtn.textContent = '⏹';

      // Ensure video plays after setting source
      try {
        await video.play();
      } catch (err) {
        console.error('Error playing video:', err);
      }

      // Update camera info
      const tracks = stream.getVideoTracks();
      if (tracks.length > 0) {
        const settings = tracks[0].getSettings();
        cameraInfo.textContent = `Active: ${tracks[0].label || `Camera ${settings.deviceId?.slice(0, 4)}`}`;
      }

      await updateCameraList();
    } catch (err) {
      console.error('Error accessing camera:', err);
      cameraWarning.textContent = 'Error: Could not access camera';
      cameraWarning.style.display = 'block';
    }
  }

  function stopCamera() {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      stream = null;
      video.srcObject = null;
      video.style.display = 'none';
      cameraInfo.textContent = 'Camera stopped';
      stopCameraBtn.textContent = '▶';
    }
  }

  function capturePhoto() {
    if (!stream) {
      // If no stream, try to start camera first
      initCamera().then(() => {
        // Wait for video to be ready
        video.onloadeddata = () => {
          performCapture();
        };
      });
      return;
    }
    performCapture();
  }

  function performCapture() {
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0);

    // Store original image data
    lastCapturedImage = ctx.getImageData(0, 0, canvas.width, canvas.height);
    isPhotoCaptured = true;

    // Stop video but keep showing canvas
    stopCamera();
    canvas.style.display = 'block';
    downloadBtn.disabled = false;
    captureBtn.disabled = false; // Enable to allow taking new photos

    // Apply current filter
    applyFilter();
  }

  function applyFilter() {
    if (!lastCapturedImage) return;
    renderFiltered(processor, currentFilter, lastCapturedImage, canvas, adjustments());
  }

  function downloadPhoto() {
    if (!lastCapturedImage) return;

    // Same rendering as the preview, on an offscreen canvas.
    const downloadCanvas = document.createElement('canvas');
    renderFiltered(processor, currentFilter, lastCapturedImage, downloadCanvas, adjustments());

    const link = document.createElement('a');
    link.download = `photo-${currentFilter}-${new Date().toISOString()}.png`;
    link.href = downloadCanvas.toDataURL('image/png');
    link.click();
  }

  function updateAdjustLabels() {
    brightnessValue.textContent = brightnessInput.value;
    contrastValue.textContent = contrastInput.value;
    resetAdjustBtn.disabled = brightnessInput.value === '0' && contrastInput.value === '0';
  }

  [brightnessInput, contrastInput].forEach(input =>
    input.addEventListener('input', () => {
      updateAdjustLabels();
      if (isPhotoCaptured) applyFilter();
    }),
  );
  resetAdjustBtn.addEventListener('click', () => {
    brightnessInput.value = '0';
    contrastInput.value = '0';
    updateAdjustLabels();
    if (isPhotoCaptured) applyFilter();
  });
  updateAdjustLabels();

  captureBtn.addEventListener('click', capturePhoto);
  downloadBtn.addEventListener('click', downloadPhoto);

  filterButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      currentFilter = isFilterName(btn.dataset.filter) ? btn.dataset.filter : 'none';
      filterButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      if (isPhotoCaptured && lastCapturedImage) {
        applyFilter();
      }
    });
  });

  stopCameraBtn.addEventListener('click', async () => {
    if (stream) {
      stopCamera();
    } else {
      // Hide the canvas and captured photo
      canvas.style.display = 'none';
      // Clear any previous stream
      video.srcObject = null;
      // Show and start the video preview
      video.style.display = 'block';
      await initCamera(cameraSelect.value);
      captureBtn.disabled = false;
    }
  });

  cameraSelect.addEventListener('change', () => {
    initCamera(cameraSelect.value);
  });

  // Initialize camera
  initCamera();
});

renderDocs(readme);

registerServiceWorker();
showInstallButton(showVersion());
