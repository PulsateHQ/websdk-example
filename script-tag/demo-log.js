// Demo only: the log in the developer panel. It records every Pulsate call the page makes, what
// the SDK called back with, every error, and every request the SDK sent to
// Pulsate with its HTTP status. Your own site does not need this file.
//
// The log is kept in sessionStorage, so it survives a reload in the same tab.
var DemoLog = (function () {
  var STORAGE_KEY = "demo.log";
  var entries = [];
  try {
    entries = JSON.parse(sessionStorage.getItem(STORAGE_KEY)) || [];
  } catch (error) {
    entries = [];
  }
  var LABELS = { call: "CALL", result: "RESULT", network: "NETWORK", error: "ERROR", info: "INFO" };

  function timeNow() {
    return new Date().toTimeString().slice(0, 8);
  }

  function formatDetail(detail) {
    if (detail === undefined) return "";
    if (typeof detail === "string") return detail;
    try {
      return JSON.stringify(detail);
    } catch (error) {
      return String(detail);
    }
  }

  function render() {
    var list = document.getElementById("log-list");
    if (!list) return; // page not parsed yet; rendered on DOMContentLoaded
    list.innerHTML = "";
    entries.forEach(function (entry) {
      var row = document.createElement("li");
      row.className = "log-" + entry.kind;

      var head = document.createElement("div");
      head.textContent = entry.time + "  " + LABELS[entry.kind] + "  " + entry.title;
      row.appendChild(head);

      if (entry.detail) {
        var detail = document.createElement("code");
        detail.textContent = entry.detail;
        row.appendChild(detail);
      }
      list.appendChild(row);
    });
    document.getElementById("log-empty").hidden = entries.length > 0;
    list.scrollTop = list.scrollHeight;
  }

  function save() {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(-200)));
    } catch (error) {
      // storage blocked or full: the log still works for this page view
    }
  }

  function add(kind, title, detail) {
    entries.push({ time: timeNow(), kind: kind, title: title, detail: formatDetail(detail) });
    save();
    render();
  }

  function asText() {
    return entries
      .map(function (entry) {
        return [entry.time, LABELS[entry.kind], entry.title, entry.detail].filter(Boolean).join("  ");
      })
      .join("\n");
  }

  // Requests the SDK sends to Pulsate. The SDK uses fetch, so wrapping fetch
  // shows each request and its status. The key header is never logged.
  var pulsateOrigin = new URL(DemoSettings.sdkUrl).origin;
  var realFetch = window.fetch;
  var openRequests = 0;
  var idleCallbacks = [];

  function requestDone() {
    openRequests--;
    if (openRequests === 0) idleCallbacks.splice(0).forEach(function (callback) { callback(); });
  }
  window.fetch = function (input, init) {
    var url = typeof input === "string" ? input : input.url;
    if (url.indexOf(pulsateOrigin) !== 0) return realFetch.apply(this, arguments);

    var label = ((init && init.method) || "GET") + " " + new URL(url).pathname;
    openRequests++;
    return realFetch.apply(this, arguments).then(
      function (response) {
        add(response.ok ? "network" : "error", label + " -> " + response.status);
        requestDone();
        return response;
      },
      function (error) {
        add("error", label + " -> no response (network error)");
        requestDone();
        throw error;
      }
    );
  };

  document.addEventListener("DOMContentLoaded", function () {
    render();
    document.getElementById("log-clear").addEventListener("click", function () {
      entries = [];
      save();
      render();
    });
    document.getElementById("log-copy").addEventListener("click", function () {
      navigator.clipboard.writeText(asText());
    });
  });

  return {
    call: function (title, detail) { add("call", title, detail); },
    result: function (title, detail) { add("result", title, detail); },
    error: function (title, detail) { add("error", title, detail); },
    info: function (title, detail) { add("info", title, detail); },

    // Runs the callback once no request to Pulsate is in flight, or after
    // three seconds, whichever comes first.
    whenIdle: function (callback) {
      var done = false;
      function once() {
        if (done) return;
        done = true;
        callback();
      }
      if (openRequests === 0) return setTimeout(once, 0);
      idleCallbacks.push(once);
      setTimeout(once, 3000);
    },
  };
})();
