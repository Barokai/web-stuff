import { describe, expect, it } from "vitest";
import { audioHint, microphoneLostMessage, resumeOnGesture } from "./recovery";

describe("audioHint", () => {
  it("explains paused and interrupted audio, nothing otherwise", () => {
    expect(audioHint("suspended")).toContain("paused");
    expect(audioHint("interrupted")).toContain("interrupted");
    expect(audioHint("running")).toBeNull();
    expect(audioHint("closed")).toBeNull();
  });
});

describe("microphoneLostMessage", () => {
  it("mentions the device when known", () => {
    expect(microphoneLostMessage("USB Mic")).toContain('"USB Mic"');
    expect(microphoneLostMessage()).toContain("The microphone was disconnected");
  });
});

describe("resumeOnGesture", () => {
  const tick = () => new Promise(resolve => setTimeout(resolve, 0));

  it("resumes on the first interaction and then stops listening", async () => {
    const target = new EventTarget();
    let calls = 0;
    const context = {
      state: "suspended",
      resume: async () => {
        calls++;
        context.state = "running";
      },
    };
    resumeOnGesture(context, target);
    target.dispatchEvent(new Event("pointerdown"));
    await tick();
    target.dispatchEvent(new Event("keydown"));
    await tick();
    expect(calls).toBe(1);
  });

  it("keeps waiting when resuming fails or does not take effect", async () => {
    const target = new EventTarget();
    let calls = 0;
    const context = {
      state: "suspended",
      resume: async () => {
        calls++;
        if (calls === 1) throw new Error("blocked");
        if (calls === 3) context.state = "running";
      },
    };
    resumeOnGesture(context, target);
    for (let i = 0; i < 4; i++) {
      target.dispatchEvent(new Event("pointerdown"));
      await tick();
    }
    expect(calls).toBe(3);
  });

  it("returns a cleanup function", async () => {
    const target = new EventTarget();
    let calls = 0;
    const context = { state: "suspended", resume: async () => void calls++ };
    resumeOnGesture(context, target)();
    target.dispatchEvent(new Event("pointerdown"));
    await tick();
    expect(calls).toBe(0);
  });
});
