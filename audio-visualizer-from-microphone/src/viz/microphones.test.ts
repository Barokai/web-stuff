import { describe, expect, it } from "vitest";
import { loadSavedMicrophone, microphoneOptions, preferredDevice, saveMicrophone } from "./microphones";

const dev = (kind: string, deviceId: string, label = "") => ({ kind, deviceId, label }) as MediaDeviceInfo;

describe("microphoneOptions", () => {
  it("keeps only inputs, drops alias entries and labels unnamed ones", () => {
    const options = microphoneOptions([
      dev("audioinput", "default", "Default - Headset"),
      dev("audioinput", "a", "Headset"),
      dev("audioinput", "b"),
      dev("audiooutput", "c", "Speakers"),
    ]);
    expect(options).toEqual([
      { deviceId: "a", label: "Headset" },
      { deviceId: "b", label: "Microphone 2" },
    ]);
  });
  it("keeps the alias if it is the only input", () => {
    expect(microphoneOptions([dev("audioinput", "default", "Default")])).toHaveLength(1);
  });
});

describe("preferredDevice", () => {
  const options = [{ deviceId: "a", label: "A" }];
  it("returns the saved device only when available", () => {
    expect(preferredDevice("a", options)).toBe("a");
    expect(preferredDevice("gone", options)).toBeUndefined();
    expect(preferredDevice(null, options)).toBeUndefined();
  });
});

describe("storage", () => {
  it("round-trips and tolerates a failing storage", () => {
    const data: Record<string, string> = {};
    const ok = { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v) };
    saveMicrophone(ok, "x");
    expect(loadSavedMicrophone(ok)).toBe("x");
    const broken = { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); } };
    expect(() => saveMicrophone(broken, "x")).not.toThrow();
    expect(loadSavedMicrophone(broken)).toBeNull();
  });
});
