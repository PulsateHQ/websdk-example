// Template for config.local.js, which is gitignored. `node server.mjs` creates
// that file from this one on first start. Open config.local.js and paste the
// Web SDK key from CMS -> App Settings -> Web SDK. Keep this template blank,
// and never commit a real key.
window.PULSATE_DEMO_CONFIG = {
  key: "",

  // Where the SDK script is loaded from. Leave as is unless Pulsate gives you
  // a different address.
  sdkUrl: "https://web.pulsatehq.com/web-sdk.js",
};
