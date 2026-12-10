# Changelog

Each version here matches the `@pulsatehq/web-sdk` release the examples were
built and tested with, and has a tag of the same name.

## 1.0.1

Examples for `@pulsatehq/web-sdk` 1.0.1.

- Added the `npm` example: a React and TypeScript app that installs the SDK
  from npm.
- Moved the script-tag example into `script-tag/`.
- Both examples now cover every public method: added
  `getInappNotification`, the `{ showInapp: false }` sign-in option, and the
  `phone`, `age` and `gender` member fields.
- Both examples now look like a small online bank: a sidebar with Overview,
  Transfers, Loans and Inbox. The Inbox is the feed, its badge is the unread
  count, and opening Transfers or Loans sends a custom event.
- Added a developer panel with a log to both examples. It shows each call,
  each callback, each request sent to Pulsate with its status, and each error.
- The Web SDK key now lives in a gitignored file (`script-tag/config.local.js`,
  `npm/.env.local`) instead of `index.html`. The script-tag example also takes
  a key pasted on the page.
- The examples now wait for the session to become active before showing the
  signed-in screen. A failed sign-in returns to the sign-in form with the error.
  A session that started stays signed in when a later request fails.
- Without a key, the examples say so and do not start the SDK.
- The repository is now provided under the Pulsate Web SDK License instead of
  the MIT License.
