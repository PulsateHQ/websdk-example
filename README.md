# Pulsate Web SDK example

A one-page "Demo Bank" that integrates the Pulsate Web SDK through the hosted
script tag. It signs a member in, shows their in-app messages, unread count and
feed, sends custom events and signs them out, so you can watch each call work
before wiring it into your own site.

The page is plain HTML and JavaScript with no build step and no dependencies.
It loads the SDK straight from Pulsate's CDN.

## Requirements

| | Version |
|---|---|
| Node | 18 or later, only for the local server in `server.mjs` |
| Browser | Any modern browser with ES module support |
| Pulsate | A Web SDK key and a registered domain, from your Pulsate admin |

## Setup

1. In the Pulsate CMS, open **App Settings → Web SDK** and generate a key.
2. In `index.html`, replace `[WEB_SDK_KEY]` with that key.
3. Under **Domains** on the same page, add the origin you serve the demo from.
   See [Registering the domain](#registering-the-domain).

Use the same Pulsate app as your mobile integration. A member signed in on the
web with the same `alias` as on mobile is the same member in Pulsate.

## Running

```bash
node server.mjs
```

The server listens on `http://127.0.0.1:8080`. If `certs/cert.pem` and
`certs/key.pem` exist, it serves HTTPS on `https://127.0.0.1:8443` instead.
Set `PORT` to change the port.

Sign in with any member ID. The page then shows the unread count and the feed;
the buttons send custom events.

## Registering the domain

Domains must be `https://`, so plain `http://127.0.0.1:8080` cannot be added.
Serve the page over HTTPS on a local host name instead, for example with
[mkcert](https://github.com/FiloSottile/mkcert):

```bash
brew install mkcert && mkcert -install
mkdir -p certs && mkcert -cert-file certs/cert.pem -key-file certs/key.pem websdk-demo.test
echo "127.0.0.1 websdk-demo.test" | sudo tee -a /etc/hosts
node server.mjs
```

Add `https://websdk-demo.test:8443` to **Domains**, then open that URL.

A domain is compared exactly with the browser's `Origin` header: scheme, host
and port. No trailing slash, no path, no wildcards.

| Entry | Matches `https://banking.example.com` |
|---|---|
| `https://banking.example.com` | Yes |
| `https://banking.example.com/` | No |
| `*.example.com` | No |

Each environment (development, test, production) needs its own entry. `certs/`
is listed in `.gitignore`.

## How it is put together

| File | What it holds |
|---|---|
| `index.html` | The page, with the Pulsate snippet in `<head>` |
| `app.js` | Every Pulsate call the demo makes, in order |
| `style.css` | The page's own styles; the SDK injects its own stylesheet |
| `server.mjs` | A small static server, HTTPS when certificates are present |

The snippet in `index.html` defines `PulsateSDK` straight away and queues every
call until the real script has loaded, so `app.js` can call the SDK without
waiting for it.

| Step | Where | Pulsate call |
|---|---|---|
| Load the SDK | `index.html` `<head>` | snippet loads `web-sdk.js` with your key |
| Sign in | `app.js` `signIn` | `PulsateSDK.init({ alias, guid, firstName, lastName, email })` |
| Sign out | `app.js` `signOut` | `PulsateSDK.endSession()` |
| In-app messages | automatic after sign-in | none |
| Unread count | `app.js` `showUnreadCount` | `PulsateSDK.getUnreadCount(callback)` |
| Feed | `app.js` `showFeed` | `PulsateSDK.showFeed(containerId)` |
| Custom events | `app.js` `sendEvent` | `PulsateSDK.saveEvent([name])` |
| Errors | `app.js` | `PulsateSDK.setErrorHandler(callback)` |

### Sessions

Call `init` once, after your own sign-in succeeds. Pass the member ID your
mobile apps use as `alias`, and the same value as `guid`.

The SDK keeps the member in `sessionStorage` under `pws`, so the session
survives reloads and navigation in the same tab. `app.js` calls `init` only
when `pws` is missing. The SDK sets no cookies.

### In-app messages

In-app messages come from campaigns and journeys in the Pulsate CMS. After
`init`, the SDK shows the member's pending in-app as a modal. Only large
(full-screen) in-apps are shown on the web. Each one is shown once.

The **Show sample in-app** button is local to this demo: it renders a built-in
message with the SDK's markup and classes, so you can see the styling without a
live campaign.

### Unread count and feed

`getUnreadCount` calls back once the session is active, with
`{ unreadCount }`. The value is a snapshot from the last feed load and does not
update live.

`showFeed` renders the feed into the element with the id you pass, without
`#`. Each call adds a new list, so clear the container first.

### Styling

Every class the SDK adds starts with `pws-`. Override those classes to match
your own design.

## Errors

`setErrorHandler` receives the errors from Pulsate requests.

| `error.status` | Meaning |
|---|---|
| 401 | Unknown or wrong key, or the page's origin is not in **Domains** |
| 400 | The request failed validation |
| 500 | Server error |
| none | Network error |

If nothing renders and no requests are made, check that `init` received an
`alias` and that your Content Security Policy allows
`https://web.pulsatehq.com` in `script-src`, `style-src` and `connect-src`.

## Notes

The Web SDK key is visible in the page, like any browser key. Do not commit
yours to a public repository; keep the placeholder in what you push.

Every sign-in creates or updates a member in your Pulsate app. Use test member
IDs, not real customers.

## Support

Found a problem with this example? Open an issue here, or contact Pulsate
support.

## License

The code in this repository is available under the MIT License; see
[`LICENSE`](LICENSE). Using the Pulsate services it connects to requires a
Pulsate account and a Web SDK key issued for your app.
