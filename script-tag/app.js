// Demo Bank — Pulsate Web SDK calls, in the order you would add them.
// Steps 1 (Web SDK key) and 2 (snippet) are in index.html.
//
// Every Pulsate call is a line starting with "PulsateSDK.". The DemoLog lines
// next to them only feed the developer panel; leave them out of your site.

var errorBox = document.getElementById("error");
var loginForm = document.getElementById("login");
var feedContainerId = "pulsate-feed"; // any element id you choose, without '#'

// ---------------------------------------------------------------------------
// 3. Session control
// ---------------------------------------------------------------------------

// 3a. Sign in: identify the member once, after your own login succeeds.
//     alias = the same member ID your mobile apps send; guid = the alias.
//     Everything else is optional; send only the fields you have.
//     options is optional too: { showInapp: false } keeps the waiting in-app
//     back, so you can show it later (see 4b).
//     The SDK keeps the member in sessionStorage under "pws".
function signIn(member, options) {
  DemoLog.call("PulsateSDK.init", options ? [member, options] : [member]);
  if (options) {
    PulsateSDK.init(member, options);
  } else {
    PulsateSDK.init(member);
  }
  inAppHeldBack = Boolean(options);
  waitForSession();
}

// init returns nothing, and a wrong key or a blocked domain is only reported to
// the error handler (step 5). getUnreadCount calls back once the session is
// active, so its first callback is the "signed in" signal. It also gives the
// number for the Inbox badge.
var sessionAttempt = 0;
var waitingForSession = false;

function waitForSession() {
  var attempt = ++sessionAttempt;
  waitingForSession = true;
  showScreen("pending");

  DemoLog.call("PulsateSDK.getUnreadCount");
  PulsateSDK.getUnreadCount(function (data) {
    if (attempt !== sessionAttempt) return; // an older, failed attempt
    DemoLog.result("Session active. getUnreadCount", data);
    showUnreadBadge(data.unreadCount);
    sessionStarted();
  });
}

// Runs once per sign-in: from the callback above, or from the error handler
// when the session started but a later request failed (step 5).
function sessionStarted() {
  if (!waitingForSession) return;
  waitingForSession = false;
  openBank();
}

function signInFailed() {
  waitingForSession = false;
  sessionAttempt++;
  // A session the SDK restored from this tab but Pulsate refused: end it, so a
  // reload does not try it again.
  if (hasPulsateSession()) PulsateSDK.endSession();
  showScreen("signin");
}

// The rule for calling init: authenticated AND no "pws" in this tab.
// Reload or navigation in the same tab: "pws" exists, so no new init.
function hasPulsateSession() {
  return Boolean(sessionStorage.getItem("pws"));
}

// 3b. Sign out: end the session, then leave the page, as your own sign-out
//     does when it goes back to the login page. Start the next member on a
//     fresh page load: the SDK keeps the last member's feed in memory until then.
function signOut() {
  DemoLog.call("PulsateSDK.endSession");
  PulsateSDK.endSession();
  // Demo only: wait for the request to finish, so it shows in the log.
  DemoLog.whenIdle(function () {
    location.reload();
  });
}

// ---------------------------------------------------------------------------
// 4. Capabilities
// ---------------------------------------------------------------------------

// 4a. In-app messages: automatic. init starts the session and the SDK shows
//     the member's in-app (large only) as a modal. No code needed.
//     The in-app comes from a campaign or journey in the Pulsate CMS and is
//     shown once: it counts as read when delivered.

// 4b. In-app messages, at a moment you choose: sign in with
//     { showInapp: false }, then call getInappNotification when the page is
//     ready for it. It shows the in-app that came with sign-in, every time it
//     is called, so call it once. The callback gets null when there is none;
//     otherwise do not rely on the value. The SDK keeps that in-app in memory
//     only, so it is lost on a page reload.
var inAppHeldBack = false; // true after a sign-in with { showInapp: false }

function showWaitingInApp() {
  inAppHeldBack = false;
  showWaitingInAppButton();
  DemoLog.call("PulsateSDK.getInappNotification");
  PulsateSDK.getInappNotification(function (inApp) {
    DemoLog.result("getInappNotification", inApp === null ? "No in-app is waiting" : "In-app shown");
  });
}

//     Demo only: show a sample in-app (the <template> in index.html), built with
//     the SDK's markup and classes, the same way the SDK adds its modal.
function showSampleInApp() {
  var backdrop = document.createElement("div");
  backdrop.className = "pws-backdrop";

  var modal = document.createElement("div");
  modal.className = "pws-modal";
  modal.appendChild(document.getElementById("sample-inapp").content.cloneNode(true));
  var close = document.createElement("button");
  close.className = "pws-close pws-close-modal pws-dismiss";
  close.setAttribute("aria-label", "Close");
  modal.appendChild(close);

  modal.addEventListener("click", function (event) {
    if (event.target.classList.contains("pws-close-modal")) {
      modal.remove();
      backdrop.remove();
    }
  });

  document.body.appendChild(backdrop);
  document.body.appendChild(modal);
}

// 4c. Feed: call showFeed when the member opens the page that holds it. The
//     SDK counts a message as seen once it is on screen, so do not render the
//     feed into a hidden element. Each call adds a list, so clear first.
function showFeed() {
  document.getElementById(feedContainerId).innerHTML = "";
  DemoLog.call("PulsateSDK.showFeed", feedContainerId);
  PulsateSDK.showFeed(feedContainerId);
}

// 4d. Unread count: the number comes from the last feed load and does not
//     update live. Ask again after showFeed to refresh the badge.
function refreshUnreadCount() {
  DemoLog.call("PulsateSDK.getUnreadCount");
  PulsateSDK.getUnreadCount(function (data) {
    DemoLog.result("getUnreadCount", data);
    showUnreadBadge(data.unreadCount);
  });
}

//     Ask once the feed is on the page. showFeed has no callback, and asking
//     while it is still loading makes the SDK load the feed a second time. So
//     watch the container: the SDK adds the feed to it when the load is done.
var feedWatcher = null;

function whenFeedIsShown(callback) {
  if (feedWatcher) feedWatcher.disconnect();
  feedWatcher = new MutationObserver(function () {
    feedWatcher.disconnect();
    callback();
  });
  feedWatcher.observe(document.getElementById(feedContainerId), { childList: true });
}

function openInbox() {
  showFeed();
  whenFeedIsShown(refreshUnreadCount);
}

// 4e. Custom events: send one when the member does something worth reacting
//     to. Here: opening Transfers or Loans, finishing a transfer, clicking the
//     loan offer. New names are registered automatically. There is no
//     callback; a failure goes to the error handler.
function sendEvent(name) {
  DemoLog.call("PulsateSDK.saveEvent", [name]);
  PulsateSDK.saveEvent([name]);
}

var eventOnOpen = {
  transfers: "viewed_transfers",
  loans: "viewed_loan_offer",
};

// ---------------------------------------------------------------------------
// 5. Error handling
// ---------------------------------------------------------------------------

// error.status: 401 key or domain, 400 validation, 500 server, none = network.
//
// Every failed request lands here, also during sign-in. The SDK writes "pws"
// only after the session has started, so that tells the two cases apart:
// - no "pws", or a 401: the session did not start, or Pulsate refused it
// - "pws" is there: the session is active and a later request failed, for
//   example the member's details. The member stays signed in.
function handlePulsateError(error) {
  DemoLog.error("Error handler", { status: error.status, message: error.message });

  if (waitingForSession) {
    if (!hasPulsateSession() || error.status === 401) {
      signInFailed();
    } else {
      sessionStarted();
    }
  }

  errorBox.textContent = "Pulsate error " + (error.status || "") + ": " + error.message;
  errorBox.hidden = false;
}

// ---------------------------------------------------------------------------
// Demo page wiring: screens, sidebar and the developer panel
// ---------------------------------------------------------------------------

function showScreen(name) {
  ["no-key", "signin", "pending", "bank"].forEach(function (id) {
    document.getElementById(id).hidden = id !== name;
  });
  document.getElementById("tools").hidden = name !== "bank";
  showWaitingInAppButton();
}

// Offered once, and only when the in-app was held back at sign-in.
function showWaitingInAppButton() {
  document.getElementById("show-pending-inapp").hidden = !inAppHeldBack;
}

function showUnreadBadge(count) {
  var badge = document.getElementById("unread");
  badge.textContent = count;
  badge.hidden = count === 0;
  document.getElementById("teaser-count").textContent = count;
}

// The signed-in member, for the sidebar and the greeting. The SDK's own copy
// in sessionStorage is the one source that also survives a reload.
function showMember() {
  var member = JSON.parse(sessionStorage.getItem("pws") || "{}");
  var name = [member.firstName, member.lastName].filter(Boolean).join(" ") || "Demo member";
  document.getElementById("member-name").textContent = name;
  document.getElementById("member-alias").textContent = member.alias || "";
  document.getElementById("member-initials").textContent = name
    .split(" ")
    .map(function (part) { return part[0]; })
    .join("")
    .slice(0, 2)
    .toUpperCase();
  document.getElementById("greeting").textContent =
    "Good day" + (member.firstName ? ", " + member.firstName : "");
}

function openBank() {
  showMember();
  showScreen("bank");
  openView("overview");
}

function openView(name) {
  document.querySelectorAll("[data-panel]").forEach(function (panel) {
    panel.hidden = panel.dataset.panel !== name;
  });
  document.querySelectorAll(".nav-item").forEach(function (item) {
    item.classList.toggle("active", item.dataset.view === name);
  });

  if (name === "inbox") openInbox();
  if (eventOnOpen[name]) sendEvent(eventOnOpen[name]);
}

// Empty form fields are left out, so they do not overwrite what Pulsate has.
function readMember(form) {
  var member = { alias: form.get("alias").trim() };
  member.guid = member.alias;
  ["firstName", "lastName", "email", "phone", "gender"].forEach(function (field) {
    var value = form.get(field).trim();
    if (value) member[field] = value;
  });
  if (form.get("age")) member.age = Number(form.get("age"));
  return member;
}

loginForm.addEventListener("submit", function (event) {
  event.preventDefault();
  errorBox.hidden = true;
  var form = new FormData(loginForm);
  signIn(readMember(form), form.get("showInapp") ? undefined : { showInapp: false });
});

document.getElementById("logout").addEventListener("click", signOut);
document.getElementById("reload-feed").addEventListener("click", openInbox);
document.getElementById("show-pending-inapp").addEventListener("click", showWaitingInApp);
document.getElementById("show-inapp").addEventListener("click", showSampleInApp);

document.querySelectorAll("[data-view]").forEach(function (item) {
  item.addEventListener("click", function () {
    errorBox.hidden = true;
    openView(item.dataset.view);
  });
});

document.querySelectorAll("[data-event]").forEach(function (button) {
  button.addEventListener("click", function () {
    sendEvent(button.dataset.event);
  });
});

document.getElementById("transfer-form").addEventListener("submit", function (event) {
  event.preventDefault();
  sendEvent("completed_transfer");
  document.getElementById("transfer-done").hidden = false;
});

document.getElementById("event-form").addEventListener("submit", function (event) {
  event.preventDefault();
  sendEvent(new FormData(event.target).get("event").trim());
  event.target.reset();
});

// Demo only: the Web SDK key block in the developer panel.
document.getElementById("key-status").textContent =
  DemoSettings.key ? "set (from " + DemoSettings.source + ")" : "not set";
document.getElementById("key-form").addEventListener("submit", function (event) {
  event.preventDefault();
  DemoSettings.save(new FormData(event.target).get("key"));
});
document.getElementById("key-reset").addEventListener("click", DemoSettings.reset);

// Page load.
if (!DemoSettings.key) {
  // No key: the snippet was skipped, so there is no PulsateSDK to call.
  document.getElementById("setup").open = true;
  showScreen("no-key");
  DemoLog.info("No Web SDK key set. The SDK is not loaded.");
} else {
  DemoLog.info("Page loaded. SDK loading from " + DemoSettings.sdkUrl);
  DemoLog.call("PulsateSDK.setErrorHandler");
  PulsateSDK.setErrorHandler(handlePulsateError);

  if (hasPulsateSession()) {
    // A Pulsate session already exists in this tab -> no init.
    DemoLog.info("Session found in this tab. No new init.");
    waitForSession();
  } else {
    showScreen("signin");
  }
}
