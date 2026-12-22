import { describe, expect, it } from "vitest";
import { installBrowserMock } from "./browser-mock.js";

const browserMock = installBrowserMock({
  notifications: false,
});
await import("../src/js/background.js");

const sync = browserMock.storage.sync!;

function flushPromises(times = 10): Promise<void> {
  return new Promise((resolve) => {
    let remaining = times;
    const tick = () => {
      remaining -= 1;
      if (remaining > 0) void Promise.resolve().then(tick);
      else resolve();
    };
    tick();
  });
}

describe("background without notifications support", () => {
  it("does not store navigation data or create a notification", async () => {
    browserMock.webNavigation.onBeforeNavigate.emit({ tabId: 3, url: "https://www.amazon.de/dp/B001?tag=aff2" });
    browserMock.webNavigation.onCompleted.emit({ tabId: 3 });
    await flushPromises();
    expect(browserMock.notifications).toBeUndefined();
    expect(sync.data["removedTags-3"]).toBeUndefined();
    expect(browserMock.storage.session!.data).toEqual({});
  });

  it("initializes default options on install and updates the rules", async () => {
    browserMock.runtime.onInstalled.emit({ reason: "install" });
    await flushPromises();
    expect(sync.data.disableNotifications).toBe(true);
    expect(sync.data.allowedTags).toEqual([]);
    expect(browserMock.declarativeNetRequest.updateDynamicRules).toHaveBeenCalledWith({
      removeRuleIds: [],
      addRules: [],
    });
  });
});
