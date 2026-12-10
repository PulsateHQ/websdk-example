# Pulsate Web SDK examples

Runnable examples for the Pulsate Web SDK. Each one is a "Demo Bank" that
signs a member in, shows their in-app messages, unread count and feed, sends
custom events and signs them out.

| Directory | What it is |
|---|---|
| [`script-tag`](script-tag) | Plain HTML and JavaScript. Loads the SDK from Pulsate's hosted script. No build step, no dependencies |
| [`npm`](npm) | React and TypeScript app built with Vite. Installs [`@pulsatehq/web-sdk`](https://www.npmjs.com/package/@pulsatehq/web-sdk) from npm |

Each directory has its own README with setup, run instructions and a tour of
how it is put together.

Pick `script-tag` if you add Pulsate to a site by pasting a snippet. Pick `npm`
if your site is built with a bundler (React, Next.js, Vue and similar).

Both examples look like a small online bank, with a sidebar (Overview,
Transfers, Loans, Inbox) and made-up accounts. The Inbox is the Pulsate feed,
the badge next to it is the unread count, and opening a page sends a custom
event.

Both examples cover every public method of the SDK. Both have a developer panel
with a log that records each call, what the SDK called back with, each request
sent to Pulsate with its status, and each error. Do something and see what
comes back.

## Requirements

| | Version |
|---|---|
| Node | 20.19 or later on the 20 line, or 22.12 or later |
| Browser | Any modern browser with ES module support |
| Pulsate | A Web SDK key and a registered domain, from your Pulsate admin |

## Your Web SDK key

In the Pulsate CMS, open **App Settings → Web SDK** and generate a key.

Use the same Pulsate app as your mobile integration. A member signed in on the
web with the same `alias` as on mobile is the same member in Pulsate.

Each example reads the key from a file that is listed in its `.gitignore`, so
the key stays out of the repository:

| Example | File | Created by |
|---|---|---|
| `script-tag` | `script-tag/config.local.js` | `node server.mjs`, on first start |
| `npm` | `npm/.env.local` | `npm install` |

Both examples run without a key. They say that no key is set and do not start
the SDK.

The Web SDK key is visible in the page, like any browser key. Still, do not
commit yours to a public repository.

## Registering the domain

Under **Domains** on the same CMS page, add the address you serve the example
from. A key does not work until the app has at least one domain: every request
returns 401 before that.

Domains must be `https://`, so plain `http://127.0.0.1:8080` cannot be added.
There are two easy ways to get an HTTPS address for a page running on your
machine. Pick one.

| | Option A: a tunnel | Option B: a local certificate |
|---|---|---|
| What it is | A service gives your local page a public HTTPS address | Your machine serves HTTPS itself, on a made-up host name |
| Setup | One install and one command | One install and three commands, one needs your password |
| Address | Changes each time you start it, unless you reserve one | Always the same |
| Who can open the page | Anyone with the link, while the tunnel runs | Only your machine |

### Option A: a tunnel (ngrok)

[ngrok](https://ngrok.com) is used here. Any tunnel that gives you an HTTPS
address works the same way, for example
[Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/do-more-with-tunnels/trycloudflare/).

1. Install ngrok and connect it to your ngrok account (free). The
   [ngrok setup page](https://dashboard.ngrok.com/get-started/setup) has the
   install command for your system and your token.

   ```bash
   brew install ngrok
   ngrok config add-authtoken <your-ngrok-token>
   ```

2. Start the example as usual, without certificates, so it serves
   `http://127.0.0.1:8080`.

3. In a second terminal, start the tunnel to that port:

   ```bash
   ngrok http 8080
   ```

   ngrok prints a line like this:

   ```
   Forwarding    https://a1b2-203-0-113-7.ngrok-free.app -> http://localhost:8080
   ```

4. Add the `https://` address from that line to **Domains**, exactly as
   printed, with no slash at the end.

5. Open that address in your browser and use the example there, not on
   `127.0.0.1`.

Things to know with a tunnel:

- The address changes every time you restart ngrok. Update **Domains** each
  time, or reserve a fixed address in your ngrok account.
- The page is public while the tunnel runs. Stop ngrok (Ctrl+C) when you are
  done, and remove the address from **Domains**.
- For the `script-tag` example, paste the key on the page instead of saving it
  in `config.local.js`. The server hands that file to anyone who opens the
  address.
- The `npm` example accepts the usual ngrok and Cloudflare Tunnel host names.
  For another tunnel, add its host name to `allowedHosts` in
  `npm/vite.config.ts`.

### Option B: a local certificate (mkcert)

[mkcert](https://github.com/FiloSottile/mkcert) creates a certificate your own
machine trusts. Run this from the repository root:

```bash
brew install mkcert && mkcert -install
mkdir -p certs && mkcert -cert-file certs/cert.pem -key-file certs/key.pem websdk-demo.test
echo "127.0.0.1 websdk-demo.test" | sudo tee -a /etc/hosts
```

Both examples pick the certificates up from `certs/` and then serve
`https://websdk-demo.test:8443`. Add that address to **Domains**, then open it.
Without certificates they serve `http://127.0.0.1:8080`. `certs/` is listed in
`.gitignore`.

### How a domain is matched

A domain is compared exactly with the address in the browser: scheme, host and
port. No trailing slash, no path, no wildcards.

| Entry | Matches `https://banking.example.com` |
|---|---|
| `https://banking.example.com` | Yes |
| `https://banking.example.com/` | No |
| `*.example.com` | No |

Each environment (development, test, production) needs its own entry.

Both examples use the same ports, so one registered domain works for both. Run
one at a time.

## What the examples cover

| SDK feature | Call |
|---|---|
| Sign in | `init` / `addUser` with `alias`, `guid` and the optional `firstName`, `lastName`, `email`, `phone`, `age`, `gender` |
| Hold the in-app back at sign-in | `init` / `addUser` with `{ showInapp: false }` |
| Show the waiting in-app later | `getInappNotification(callback)` |
| Feed | `showFeed(containerId)` |
| Unread count | `getUnreadCount(callback)` |
| Custom events | `saveEvent([name])` |
| Errors | `setErrorHandler(callback)` |
| Sign out | `endSession()` |

## Errors

`setErrorHandler` receives the errors from Pulsate requests.

| `error.status` | Meaning |
|---|---|
| 401 | Unknown or wrong key, or the page's origin is not in **Domains** |
| 400 | The request failed validation |
| 500 | Server error |
| none | Network error |

A failed sign-in is only reported here. The examples wait for the session to
become active before they show the signed-in screen. They go back to the
sign-in form when the session did not start. When the session started and a
later request failed, the member stays signed in and the error is shown.

## Notes

Every sign-in creates or updates a member in your Pulsate app. Use test member
IDs, not real customers.

## Versioning

A tag here matches the `@pulsatehq/web-sdk` release the examples were built and
tested with. `npm/package.json` pins that exact version. Check out the tag that
matches the version you depend on. See [`CHANGELOG.md`](CHANGELOG.md).

The `script-tag` example loads Pulsate's hosted script, which always serves the
latest release.

## Support

Found a problem with these examples? Open an issue here, or contact Pulsate
support.

## License

This repository is not open source. It is provided under the Pulsate Web SDK
License; see [`LICENSE`](LICENSE). You may use it only if you have a valid
written agreement with Pulsate covering the Pulsate services.
