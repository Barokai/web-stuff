export interface MicOption {
  deviceId: string;
  label: string;
}

const STORAGE_KEY = "audio-visualizer:microphone";

/** Audio inputs as list options: drops the duplicate "default"/"communications" aliases and fills in missing labels. */
export function microphoneOptions(devices: ReadonlyArray<Pick<MediaDeviceInfo, "kind" | "deviceId" | "label">>): MicOption[] {
  const inputs = devices.filter(d => d.kind === "audioinput");
  const real = inputs.filter(d => d.deviceId !== "default" && d.deviceId !== "communications");
  const list = real.length > 0 ? real : inputs;
  return list.map((d, i) => ({ deviceId: d.deviceId, label: d.label || `Microphone ${i + 1}` }));
}

/** The saved device id if it is still available, otherwise undefined (use the system default). */
export function preferredDevice(saved: string | null, options: readonly MicOption[]): string | undefined {
  return saved && options.some(o => o.deviceId === saved) ? saved : undefined;
}

export function loadSavedMicrophone(storage: Pick<Storage, "getItem">): string | null {
  try {
    return storage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveMicrophone(storage: Pick<Storage, "setItem">, deviceId: string): void {
  try {
    storage.setItem(STORAGE_KEY, deviceId);
  } catch {
    // storage unavailable (private mode, quota): not critical
  }
}
