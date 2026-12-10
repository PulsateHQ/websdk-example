// The one Pulsate client for the whole app.
import Pulsate, { DEFAULT_API_URL } from "@pulsatehq/web-sdk";
// Required. Without the stylesheet the feed and in-apps render unstyled.
import "@pulsatehq/web-sdk/styles.css";
import { watchRequests } from "./log";

// The key comes from the gitignored .env.local (see .env.example).
export const webSdkKey = (import.meta.env.VITE_PULSATE_KEY ?? "").trim();
const apiUrl = (import.meta.env.VITE_PULSATE_API_URL ?? "").trim() || undefined;

// Demo only: feed the log with the requests the SDK sends.
watchRequests(new URL(apiUrl ?? DEFAULT_API_URL).origin);

let client: Pulsate | null = null;

// Created on first use, in the browser. The constructor touches document and
// sessionStorage, so in a server-rendered app (Next.js and similar) call this
// from an effect or an event handler, never while rendering on the server.
export function pulsate(): Pulsate {
  client ??= new Pulsate({ key: webSdkKey, apiUrl });
  return client;
}

// The SDK keeps the member in sessionStorage under "pws". When it is there,
// the session survives a reload and no new addUser is needed.
export function hasPulsateSession(): boolean {
  return Boolean(sessionStorage.getItem("pws"));
}
