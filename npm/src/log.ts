// Demo only: the store behind the log in the developer panel. It records every Pulsate call the
// app makes, what the SDK called back with, every error, and every request the
// SDK sent to Pulsate with its HTTP status. Your own app does not need this.
//
// The log is kept in sessionStorage, so it survives a reload in the same tab.
export type LogKind = "call" | "result" | "network" | "error" | "info";

export interface LogEntry {
  id: number;
  time: string;
  kind: LogKind;
  title: string;
  detail: string;
}

export const LABELS: Record<LogKind, string> = {
  call: "CALL",
  result: "RESULT",
  network: "NETWORK",
  error: "ERROR",
  info: "INFO",
};

const STORAGE_KEY = "demo.log";

function restore(): LogEntry[] {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

let entries: LogEntry[] = restore();
let nextId = entries.reduce((highest, entry) => Math.max(highest, entry.id), 0) + 1;
const listeners = new Set<() => void>();

function publish(next: LogEntry[]) {
  entries = next;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(-200)));
  } catch {
    // storage blocked or full: the log still works for this page view
  }
  listeners.forEach((listener) => listener());
}

function formatDetail(detail: unknown): string {
  if (detail === undefined) return "";
  if (typeof detail === "string") return detail;
  try {
    return JSON.stringify(detail);
  } catch {
    return String(detail);
  }
}

function add(kind: LogKind, title: string, detail?: unknown) {
  const time = new Date().toTimeString().slice(0, 8);
  publish([...entries, { id: nextId++, time, kind, title, detail: formatDetail(detail) }]);
}

export const log = {
  call: (title: string, detail?: unknown) => add("call", title, detail),
  result: (title: string, detail?: unknown) => add("result", title, detail),
  error: (title: string, detail?: unknown) => add("error", title, detail),
  info: (title: string, detail?: unknown) => add("info", title, detail),
  clear: () => publish([]),
  asText: () =>
    entries
      .map((entry) => [entry.time, LABELS[entry.kind], entry.title, entry.detail].filter(Boolean).join("  "))
      .join("\n"),
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot: () => entries,
};

// The SDK uses fetch, so wrapping fetch shows each request to Pulsate and its
// status. The key header is never logged.
let watching = false;
let openRequests = 0;
let idleCallbacks: (() => void)[] = [];

function requestDone() {
  openRequests--;
  if (openRequests === 0) idleCallbacks.splice(0).forEach((callback) => callback());
}

// Runs the callback once no request to Pulsate is in flight, or after three
// seconds, whichever comes first.
export function whenIdle(callback: () => void) {
  let done = false;
  const once = () => {
    if (done) return;
    done = true;
    callback();
  };
  if (openRequests === 0) {
    setTimeout(once, 0);
    return;
  }
  idleCallbacks.push(once);
  setTimeout(once, 3000);
}

export function watchRequests(pulsateOrigin: string) {
  if (watching) return;
  watching = true;

  const realFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!url.startsWith(pulsateOrigin)) return realFetch(input, init);

    const label = `${init?.method ?? "GET"} ${new URL(url).pathname}`;
    openRequests++;
    return realFetch(input, init).then(
      (response) => {
        add(response.ok ? "network" : "error", `${label} -> ${response.status}`);
        requestDone();
        return response;
      },
      (error) => {
        add("error", `${label} -> no response (network error)`);
        requestDone();
        throw error;
      }
    );
  };
}
