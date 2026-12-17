import { vi } from "vitest";

export interface StorageMock {
  get: (keys?: string | string[] | null) => Promise<Record<string, unknown>>;
  set: (items: Record<string, unknown>) => Promise<void>;
  remove: (keys: string | string[]) => Promise<void>;
  data: Record<string, unknown>;
}

export function createStorageMock(initial: Record<string, unknown> = {}): StorageMock {
  const data: Record<string, unknown> = { ...initial };
  return {
    data,
    get(keys?: string | string[] | null) {
      let result: Record<string, unknown>;
      if (keys == null) result = { ...data };
      else if (typeof keys === "string") result = { [keys]: data[keys] };
      else result = Object.fromEntries(keys.map((key) => [key, data[key]]));
      return Promise.resolve(result);
    },
    set(items: Record<string, unknown>) {
      Object.assign(data, items);
      return Promise.resolve();
    },
    remove(keys: string | string[]) {
      for (const key of Array.isArray(keys) ? keys : [keys]) delete data[key];
      return Promise.resolve();
    },
  };
}

export type Listener = (...args: never[]) => unknown;

export interface ListenerMock {
  addListener: (listener: Listener) => void;
  removeListener: (listener: Listener) => void;
  listeners: Listener[];
  emit: (...args: never[]) => Promise<void>;
}

export function createListenerMock(): ListenerMock {
  const listeners: Listener[] = [];
  return {
    listeners,
    addListener: (listener) => listeners.push(listener),
    removeListener: (listener) => {
      const index = listeners.indexOf(listener);
      if (index !== -1) listeners.splice(index, 1);
    },
    emit: async (...args) => {
      await Promise.all(listeners.map((listener) => listener(...args)));
    },
  };
}

export interface BrowserMockOptions {
  syncStorage?: boolean;
  sessionStorage?: boolean;
  notifications?: boolean;
  initial?: Record<string, unknown>;
}

export interface BrowserMock {
  storage: { sync?: StorageMock; local: StorageMock; session?: StorageMock; onChanged: ListenerMock };
  tabs: { onRemoved: ListenerMock };
  declarativeNetRequest: {
    getDynamicRules: ReturnType<typeof vi.fn>;
    updateDynamicRules: ReturnType<typeof vi.fn>;
  };
  webNavigation: {
    onBeforeNavigate: ListenerMock;
    onCompleted: ListenerMock;
  };
  contextMenus: {
    removeAll: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    onClicked: ListenerMock;
  };
  runtime: {
    onInstalled: ListenerMock;
    getURL: (path: string) => string;
    getManifest: () => { host_permissions: string[] };
  };
  notifications?: { create: ReturnType<typeof vi.fn> };
}

export function createBrowserMock(options: BrowserMockOptions = {}): BrowserMock {
  const initial = options.initial ?? {};
  const local = createStorageMock(initial);
  const sync = options.syncStorage === false ? undefined : createStorageMock(initial);
  const onChanged = createListenerMock();
  const browserMock: BrowserMock = {
    storage: {
      local,
      ...(sync === undefined ? {} : { sync }),
      ...(options.sessionStorage === false ? {} : { session: createStorageMock() }),
      onChanged,
    },
    tabs: { onRemoved: createListenerMock() },
    declarativeNetRequest: {
      getDynamicRules: vi.fn(async () => []),
      updateDynamicRules: vi.fn(async () => undefined),
    },
    webNavigation: {
      onBeforeNavigate: createListenerMock(),
      onCompleted: createListenerMock(),
    },
    contextMenus: {
      removeAll: vi.fn(async () => undefined),
      create: vi.fn(async () => undefined),
      onClicked: createListenerMock(),
    },
    runtime: {
      onInstalled: createListenerMock(),
      getURL: (path) => path,
      getManifest: () => ({ host_permissions: ["*://*.amazon.de/*"] }),
    },
  };
  if (options.notifications !== false) {
    browserMock.notifications = { create: vi.fn(async () => "amazonTagRemoverNotification") };
  }
  return browserMock;
}

/** Stubs the global `browser` WebExtension API with a fresh mock. */
export function installBrowserMock(options: BrowserMockOptions = {}): BrowserMock {
  const browserMock = createBrowserMock(options);
  vi.stubGlobal("browser", browserMock);
  return browserMock;
}
