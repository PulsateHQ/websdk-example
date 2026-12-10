# Pulsate Web SDK example (npm)

A one-page "Demo Bank" built with React, TypeScript and Vite. It installs
[`@pulsatehq/web-sdk`](https://www.npmjs.com/package/@pulsatehq/web-sdk) from
npm and calls every public method of the SDK.

This copy is standalone. It depends on the published package, not on Pulsate's
repository.

## Setup

```bash
npm install
```

`package-lock.json` pins the dependency tree this example was tested with.
`npm ci` installs exactly that.

Installing creates `.env.local` from `.env.example`. If you installed with
`--ignore-scripts`, copy the file yourself. Open `.env.local` and paste your
Web SDK key as `VITE_PULSATE_KEY` (see
[Your Web SDK key](../README.md#your-web-sdk-key)). The file is gitignored.

Without a key the app opens, says that no key is set and does not start the
SDK.

## Running

```bash
npm run dev
```

The app is served on `http://127.0.0.1:8080`. If `../certs/cert.pem` and
`../certs/key.pem` exist, it is served over HTTPS on port `8443` instead. Set
`PORT` to change the port. See
[Registering the domain](../README.md#registering-the-domain).

Restart `npm run dev` after changing `.env.local`.

Sign in with any member ID. The app then looks like a small online bank:

| Page | What it shows of Pulsate |
|---|---|
| Overview | The unread count, on the Inbox badge in the sidebar and in the banner |
| Transfers | Opening it sends the custom event `viewed_transfers`; sending a transfer sends `completed_transfer` |
| Loans | Opening it sends `viewed_loan_offer`; the offer button sends `clicked_loan_offer` |
| Inbox | The Pulsate feed |

The accounts, amounts and transactions are made up. The developer panel on the
right is not part of the bank: it has a few buttons to try things and the log
of what each action did.

## How it is put together

| Path | What it holds |
|---|---|
| `src/pulsate.ts` | The one Pulsate client, the stylesheet import and the key |
| `src/App.tsx` | Every Pulsate call the demo makes, in order, and the screens |
| `src/log.ts` | Demo only: the store behind the log in the developer panel |
| `src/style.css` | The app's own styles |
| `.env.example` | Template for the gitignored `.env.local`, which holds your key |
| `vite.config.ts` | Dev server, HTTPS when certificates are present |

| Step | Where | Pulsate call |
|---|---|---|
| Create the client | `src/pulsate.ts` | `new Pulsate({ key })` |
| Load the styles | `src/pulsate.ts` | `import "@pulsatehq/web-sdk/styles.css"` |
| Sign in | `App.tsx` `signIn` | `addUser(member)` or `addUser(member, { showInapp: false })` |
| Know the sign-in worked | `App.tsx` `waitForSession` | first `getUnreadCount(callback)` callback |
| Sign out | `App.tsx` `signOut` | `endSession()` |
| In-app messages | automatic after sign-in | none |
| In-app, when you choose | `App.tsx` `showWaitingInApp` | `getInappNotification(callback)` |
| Unread badge | `App.tsx` `waitForSession`, `openInbox` | `getUnreadCount(callback)` |
| Feed | `App.tsx` `openInbox`, when Inbox opens | `showFeed(containerId)` |
| Custom events | `App.tsx` `sendEvent`, on page opens and clicks | `saveEvent([name])` |
| Errors | `App.tsx` `handlePulsateError` | `setErrorHandler(callback)` |

### The client

Create one client for the whole app and reuse it. `src/pulsate.ts` creates it
on first use.

The constructor touches `document` and `sessionStorage`. In a server-rendered
app (Next.js and similar), create it in the browser only: from an effect or an
event handler, never while rendering on the server.

The stylesheet is a separate import and is required. Without it the feed and
in-app messages render unstyled, with no error.

### Sessions

Call `addUser` once, after your own sign-in succeeds. Pass the member ID your
mobile apps use as `alias`, and the same value as `guid`. `firstName`,
`lastName`, `email`, `phone`, `age` and `gender` (`"man"` or `"woman"`) are
optional. Leave out the ones you do not have. The `User` type ships with the
package.

Call `addUser` from the sign-in handler, not from an effect that can run more
than once.

`addUser` returns nothing. Every failed request goes to the error handler,
also during sign-in. The app tells two cases apart there:

- **The session did not start** (wrong key, unregistered domain, no network):
  `pws` is missing, or the status is 401. The app shows the sign-in form again.
- **The session started and a later request failed**, for example the member's
  details were rejected: `pws` is there. The member stays signed in and the
  error is shown.

`getUnreadCount` calls back once the session is active, so the app treats its
first callback as "signed in".

The SDK keeps the member in `sessionStorage` under `pws`, so the session
survives a reload in the same tab. On start, the app checks for `pws` and skips
`addUser` when it is there.

On sign-out the app calls `endSession` and then reloads, the way a real site
goes back to its login page. Start the next member on a fresh page load: the
SDK keeps the last member's feed in memory until then.

### In-app messages

After `addUser`, the SDK shows the member's waiting in-app as a modal. Only
large (full-screen) in-apps are shown on the web.

To choose the moment yourself, untick **Show the waiting in-app message right
after sign-in**. The app then calls `addUser(member, { showInapp: false })`, and
a **Show waiting in-app** button appears in the developer panel. It calls
`getInappNotification` and then goes away.

`getInappNotification` shows the in-app that came with sign-in, every time it is
called, so call it once. Its callback gets `null` when there is none; otherwise
do not rely on the value. The SDK keeps that in-app in memory only, so it is
lost on a page reload.

### Feed and unread count

`getUnreadCount` calls back with `{ unreadCount }`. The app uses it for the
badge on **Inbox** in the sidebar, right after sign-in, without rendering the
feed.

`showFeed` renders the feed into the element with the id you pass. The SDK owns
that element's children, so keep it empty in JSX and keep it mounted. Each call
adds a new list, so clear the element first. Call it when the member opens the
page that holds the feed, not before: the SDK counts a message as seen once it
is on screen.

The unread count comes from the last feed load and does not update live. Call
`showFeed` again, then `getUnreadCount`, to refresh both; opening **Inbox** and
its **Reload** button do that.

`showFeed` has no callback. Calling `getUnreadCount` while the feed is still
loading makes the SDK load the feed twice. `openInbox` waits until the SDK has
added the feed to the element, then asks for the count.

### Custom events

`saveEvent` takes a list of event names. New names are registered
automatically. It has no callback: the log shows the request and its status,
and a failure goes to the error handler.

Send an event when the member does something you want to react to in Pulsate.
The app sends one when **Transfers** or **Loans** opens, when a transfer is
sent and when the loan offer is clicked. The developer panel can send any name.

### The log

| Entry | Meaning |
|---|---|
| `CALL` | The app called a Pulsate method, with these arguments |
| `RESULT` | The SDK called back |
| `NETWORK` | A request the SDK sent to Pulsate, and its HTTP status |
| `ERROR` | A failed request, or a call to the error handler |

### Another API address

`VITE_PULSATE_API_URL` in `.env.local` is passed to the client as `apiUrl`.
Leave it empty unless Pulsate gives you a different address.

See [Errors](../README.md#errors) for what each error status means.
