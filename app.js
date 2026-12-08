// Demo Bank — Pulsate Web SDK calls, in the order you would add them.
// Steps 1 (Web SDK key) and 2 (snippet) are in index.html.

var loginForm = document.getElementById("login");
var inbox = document.getElementById("app");
var feedContainerId = "pulsate-feed"; // any element id you choose, without '#'

// ---------------------------------------------------------------------------
// 3. Session control
// ---------------------------------------------------------------------------

// 3a. Sign in: identify the member once, after your own login succeeds.
//     alias = the same member ID your mobile apps send; guid = the alias.
//     The SDK keeps the member in sessionStorage under "pws".
function signIn(member) {
  PulsateSDK.init({
    alias: member.alias,
    guid: member.alias,
    firstName: member.firstName,
    lastName: member.lastName,
    email: member.email,
  });
  showSignedIn();
}

// The rule for calling init: authenticated AND no "pws" in this tab.
// Reload or navigation in the same tab: "pws" exists, so no new init.
function hasPulsateSession() {
  return Boolean(sessionStorage.getItem("pws"));
}

// 3b. Sign out: end the session and clear the feed the SDK rendered.
function signOut() {
  PulsateSDK.endSession();
  document.getElementById(feedContainerId).innerHTML = "";
  inbox.hidden = true;
  loginForm.hidden = false;
}

// ---------------------------------------------------------------------------
// 4. Capabilities
// ---------------------------------------------------------------------------

// 4a. In-app messages: automatic. init starts the session and the SDK shows
//     the member's in-app (large only) as a modal. No code needed.
//     The in-app comes from a campaign or journey in the Pulsate CMS and is
//     shown once: it counts as read when delivered.
//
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

// 4b. Unread count: waits until the session is active. The value is a snapshot
//     from the last feed load; it does not update live.
function showUnreadCount(then) {
  PulsateSDK.getUnreadCount(function (data) {
    document.getElementById("unread").textContent = data.unreadCount;
    if (then) then();
  });
}

// 4c. Feed: renders into the container. Each call adds a list, so clear first.
function showFeed() {
  document.getElementById(feedContainerId).innerHTML = "";
  PulsateSDK.showFeed(feedContainerId);
}

// 4d. Custom events: new names are registered automatically.
function sendEvent(name) {
  PulsateSDK.saveEvent([name]);
}

// ---------------------------------------------------------------------------
// 5. Error handling
// ---------------------------------------------------------------------------

// error.status: 401 key or domain, 400 validation, 500 server, none = network.
PulsateSDK.setErrorHandler(function (error) {
  var box = document.getElementById("error");
  box.textContent = "Pulsate error " + (error.status || "") + ": " + error.message;
  box.hidden = false;
});

// ---------------------------------------------------------------------------
// Demo page wiring
// ---------------------------------------------------------------------------

function showSignedIn() {
  loginForm.hidden = true;
  inbox.hidden = false;
  // Badge first: its callback runs once the session is active, then the feed.
  showUnreadCount(showFeed);
}

loginForm.addEventListener("submit", function (event) {
  event.preventDefault();
  var form = new FormData(loginForm);
  signIn({
    alias: form.get("alias"),
    firstName: form.get("firstName"),
    lastName: form.get("lastName"),
    email: form.get("email"),
  });
});

document.getElementById("logout").addEventListener("click", signOut);
document.getElementById("show-inapp").addEventListener("click", showSampleInApp);

document.querySelectorAll("[data-event]").forEach(function (button) {
  button.addEventListener("click", function () {
    sendEvent(button.dataset.event);
  });
});

// Page load: a Pulsate session already exists in this tab -> no init.
if (hasPulsateSession()) {
  showSignedIn();
}
