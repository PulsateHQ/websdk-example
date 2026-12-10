// Demo only: decides which Web SDK key the page uses. Your own site does not
// need this file; it has the key in the snippet.
//
// Order: a key pasted on the page (kept in this browser's localStorage) wins
// over the key in config.local.js.
var DemoSettings = (function () {
  var STORAGE_KEY = "demo.webSdkKey";
  var file = window.PULSATE_DEMO_CONFIG || {};
  var fileKey = (file.key || "").trim();

  function readStored() {
    try {
      return (localStorage.getItem(STORAGE_KEY) || "").trim();
    } catch (error) {
      return ""; // storage blocked
    }
  }

  var storedKey = readStored();

  // The SDK reads the key once, when the page loads, so a change needs a
  // reload. The old session belongs to the old key, so it is dropped.
  function reloadWithoutSession() {
    sessionStorage.removeItem("pws");
    location.reload();
  }

  return {
    key: storedKey || fileKey,
    source: storedKey ? "this browser" : fileKey ? "config.local.js" : "none",
    sdkUrl: file.sdkUrl || "https://web.pulsatehq.com/web-sdk.js",

    save: function (key) {
      localStorage.setItem(STORAGE_KEY, key.trim());
      reloadWithoutSession();
    },

    reset: function () {
      localStorage.removeItem(STORAGE_KEY);
      reloadWithoutSession();
    },
  };
})();
