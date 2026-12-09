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

Under **Domains** on the same CMS page, add the origin you serve the example
from. A key does not work until the app has at least one domain: every request
returns 401 before that. Domains must be `https://`, so plain `http://127.0.0.1:8080` cannot be
added. Serve the page over HTTPS on a local host name instead, for example with
[mkcert](https://github.com/FiloSottile/mkcert). Run this from the repository
root:

```bash
brew install mkcert && mkcert -install
mkdir -p certs && mkcert -cert-file certs/cert.pem -key-file certs/key.pem websdk-demo.test
echo "127.0.0.1 websdk-demo.test" | sudo tee -a /etc/hosts
```

Both examples pick the certificates up from `certs/` and then serve
`https://websdk-demo.test:8443`. Add that address to **Domains**, then open it.
Without certificates they serve `http://127.0.0.1:8080`.

Both examples use the same ports, so one registered domain works for both. Run
one at a time.

A domain is compared exactly with the browser's `Origin` header: scheme, host
and port. No trailing slash, no path, no wildcards.

| Entry | Matches `https://banking.example.com` |
|---|---|
| `https://banking.example.com` | Yes |
| `https://banking.example.com/` | No |
| `*.example.com` | No |

Each environment (development, test, production) needs its own entry. `certs/`
is listed in `.gitignore`.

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
become active before they show the signed-in screen, and go back to the sign-in
form when the error handler fires first.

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

The code in this repository is available under the MIT License; see
[`LICENSE`](LICENSE). Using the Pulsate services it connects to requires a
Pulsate account and a Web SDK key issued for your app.
