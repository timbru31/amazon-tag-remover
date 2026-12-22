import { expect, it } from "vitest";
import { installBrowserMock } from "./browser-mock.js";

const browserMock = installBrowserMock({ sessionStorage: false, initial: { disableNotifications: false } });
await import("../src/js/background.js");

it("uses in-memory notification state when session storage does not exist", async () => {
  await browserMock.webNavigation.onBeforeNavigate.emit({
    tabId: 5,
    url: "https://www.amazon.de/dp/B001?tag=aff1",
  });
  const preferences = { disableNotifications: false };
  expect(browserMock.storage.sync?.data).toEqual(preferences);
  expect(browserMock.storage.local.data).toEqual(preferences);

  await browserMock.webNavigation.onCompleted.emit({ tabId: 5 });
  expect(browserMock.notifications?.create).toHaveBeenCalledWith(
    "amazonTagRemoverNotification",
    expect.objectContaining({ message: "The following tracking tags have been removed: aff1" }),
  );
  await browserMock.webNavigation.onCompleted.emit({ tabId: 5 });
  expect(browserMock.notifications?.create).toHaveBeenCalledTimes(1);
});
