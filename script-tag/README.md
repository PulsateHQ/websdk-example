# Pulsate Web SDK example (script tag)

A one-page "Demo Bank" that integrates the Pulsate Web SDK through the hosted
script tag. The page is plain HTML and JavaScript with no build step and no
dependencies. It loads the SDK straight from Pulsate's CDN.

## Setup

```bash
node server.mjs
```

The first start creates `config.local.js` from `config.example.js`. Open it and
paste your Web SDK key (see [Your Web SDK key](../README.md#your-web-sdk-key)).
The file is gitignored. Reload the page after changing it.

You can also paste the key on the page, under **Web SDK key**. That copy is
kept in your browser only and wins over the file.

Without a key the page opens, says that no key is set and does not load the
SDK.

## Running

The server listens on `http://127.0.0.1:8080`. If `../certs/cert.pem` and
`../certs/key.pem` exist, it serves HTTPS on port `8443` instead. Set `PORT` to
change the port. See
[Registering the domain](../README.md#registering-the-domain).

Sign in with any member ID. The page then looks like a small online bank:

| Page | What it shows of Pulsate |
|---|---|
| Overview | The unread count, on the Inbox badge in the sidebar and in the banner |
| Transfers | Opening it sends the custom event `viewed_transfers`; sending a transfer sends `completed_transfer` |
| Loans | Opening it sends `viewed_loan_offer`; the offer button sends `clicked_loan_offer` |
| Inbox | The Pulsate feed |

The accounts, amounts and transactions are made up. The developer panel on the
right is not part of the bank: it holds the Web SDK key, a few buttons to try
things, and the log of what each action did.

## How it is put together

| File | What it holds |
|---|---|
| `index.html` | The page, with the Pulsate snippet in `<head>` |
| `app.js` | Every Pulsate call the demo makes, in order |
| `style.css` | The page's own styles; the SDK injects its own stylesheet |
| `config.example.js` | Template for the gitignored `config.local.js`, which holds your key |
| `demo-settings.js` | Demo only: picks the key from the page or from `config.local.js` |
| `demo-log.js` | Demo only: the log in the developer panel |
| `server.mjs` | A small static server, HTTPS when certificates are present |

The snippet in `index.html` defines `PulsateSDK` straight away and queues every
call until the real script has loaded, so `app.js` can call the SDK without
waiting for it.

On your own site, paste the snippet with your key and the script address
written in directly. This page reads them from `DemoSettings` only so the key
stays out of the repository. You do not need the `demo-*.js` files or the
`DemoLog` lines in `app.js`.

| Step | Where | Pulsate call |
|---|---|---|
| Load the SDK | `index.html` `<head>` | snippet loads `web-sdk.js` with your key |
| Sign in | `app.js` `signIn` | `PulsateSDK.init(member)` or `PulsateSDK.init(member, { showInapp: false })` |
| Know the sign-in worked | `app.js` `waitForSession` | first `PulsateSDK.getUnreadCount(callback)` callback |
| Sign out | `app.js` `signOut` | `PulsateSDK.endSession()` |
| In-app messages | automatic after sign-in | none |
| In-app, when you choose | `app.js` `showWaitingInApp` | `PulsateSDK.getInappNotification(callback)` |
| Unread badge | `app.js` `waitForSession`, `refreshUnreadCount` | `PulsateSDK.getUnreadCount(callback)` |
| Feed | `app.js` `showFeed`, when Inbox opens | `PulsateSDK.showFeed(containerId)` |
| Custom events | `app.js` `sendEvent`, on page opens and clicks | `PulsateSDK.saveEvent([name])` |
| Errors | `app.js` `handlePulsateError` | `PulsateSDK.setErrorHandler(callback)` |

### Sessions

Call `init` once, after your own sign-in succeeds. Pass the member ID your
mobile apps use as `alias`, and the same value as `guid`. `firstName`,
`lastName`, `email`, `phone`, `age` and `gender` (`"man"` or `"woman"`) are
optional. Leave out the ones you do not have.

`init` returns nothing. Every failed request goes to the error handler,
also during sign-in. The page tells two cases apart there:

- **The session did not start** (wrong key, unregistered domain, no network):
  `pws` is missing, or the status is 401. The page shows the sign-in form again.
- **The session started and a later request failed**, for example the member's
  details were rejected: `pws` is there. The member stays signed in and the
  error is shown.

`getUnreadCount` calls back once the session is active, so the page treats its
first callback as "signed in".

The SDK keeps the member in `sessionStorage` under `pws`, so the session
survives reloads and navigation in the same tab. `app.js` calls `init` only
when `pws` is missing. The SDK sets no cookies.

On sign-out the page calls `endSession` and then reloads, the way a real site
goes back to its login page. Start the next member on a fresh page load: the
SDK keeps the last member's feed in memory until then.

### In-app messages

In-app messages come from campaigns and journeys in the Pulsate CMS. After
`init`, the SDK shows the member's waiting in-app as a modal. Only large
(full-screen) in-apps are shown on the web.

To choose the moment yourself, untick **Show the waiting in-app message right
after sign-in**. The page then calls `init(member, { showInapp: false })`, and
a **Show waiting in-app** button appears in the developer panel. It calls
`getInappNotification` and then goes away.

`getInappNotification` shows the in-app that came with sign-in, every time it is
called, so call it once. Its callback gets `null` when there is none; otherwise
do not rely on the value. The SDK keeps that in-app in memory only, so it is
lost on a page reload.

The **Show sample in-app** button is local to this demo: it renders a built-in
message with the SDK's markup and classes, so you can see the styling without a
live campaign.

### Unread count and feed

`getUnreadCount` calls back with `{ unreadCount }`. The page uses it for the
badge on **Inbox** in the sidebar, right after sign-in, without rendering the
feed.

`showFeed` renders the feed into the element with the id you pass, without
`#`. Each call adds a new list, so clear the container first. Call it when the
member opens the page that holds the feed, not before: the SDK counts a message
as seen once it is on screen.

The unread count comes from the last feed load and does not update live. Call
`showFeed` again, then `getUnreadCount`, to refresh both; opening **Inbox** and
its **Reload** button do that.

`showFeed` has no callback. Calling `getUnreadCount` while the feed is still
loading makes the SDK load the feed twice. `app.js` waits until the SDK has
added the feed to the container (`whenFeedIsShown`), then asks for the count.

### Custom events

`saveEvent` takes a list of event names. New names are registered
automatically. It has no callback: the log shows the request and its status,
and a failure goes to the error handler.

Send an event when the member does something you want to react to in Pulsate.
The page sends one when **Transfers** or **Loans** opens, when a transfer is
sent and when the loan offer is clicked. The developer panel can send any name.

### The log

| Entry | Meaning |
|---|---|
| `CALL` | The page called a Pulsate method, with these arguments |
| `RESULT` | The SDK called back |
| `NETWORK` | A request the SDK sent to Pulsate, and its HTTP status |
| `ERROR` | A failed request, or a call to the error handler |

**Copy** puts the log on the clipboard, for a support request. The log is kept
for the tab, so it survives the reload at sign-out.

### Styling

Every class the SDK adds starts with `pws-`. Override those classes to match
your own design.

## Troubleshooting

If nothing renders and no requests show in the log, check that `init`
received an `alias` and that your Content Security Policy allows
`https://web.pulsatehq.com` in `script-src`, `style-src` and `connect-src`.

See [Errors](../README.md#errors) for what each error status means.
