// Demo Bank — every Pulsate call the app makes, in the order you would add them.
//
// Every Pulsate call is a line starting with "pulsate().". The log.* lines next
// to them only feed the developer panel; leave them out of your app.
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import type { User } from "@pulsatehq/web-sdk";
import { LABELS, log, whenIdle } from "./log";
import { hasPulsateSession, pulsate, webSdkKey } from "./pulsate";

type Screen = "no-key" | "signin" | "pending" | "bank";
type View = "overview" | "transfers" | "loans" | "inbox";

const FEED_CONTAINER_ID = "pulsate-feed"; // any element id you choose, without '#'

// Custom events sent when the member opens a page.
const EVENT_ON_OPEN: Partial<Record<View, string>> = {
  transfers: "viewed_transfers",
  loans: "viewed_loan_offer",
};

interface PulsateError {
  message: string;
  status?: number;
}

export default function App() {
  const [screen, setScreen] = useState<Screen>(webSdkKey ? "signin" : "no-key");
  const [view, setView] = useState<View>("overview");
  const [member, setMember] = useState<Partial<User>>({});
  const [error, setError] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [transferDone, setTransferDone] = useState(false);
  // True after a sign-in with { showInapp: false }, until the in-app is shown.
  const [inAppHeldBack, setInAppHeldBack] = useState(false);

  // addUser returns nothing, and a wrong key or a blocked domain is only
  // reported to the error handler. getUnreadCount calls back once the session
  // is active, so its first callback is the "signed in" signal. It also gives
  // the number for the Inbox badge.
  const sessionAttempt = useRef(0);
  const waitingForSession = useRef(false);

  // -------------------------------------------------------------------------
  // 1. Session control
  // -------------------------------------------------------------------------

  // 1a. Sign in: identify the member once, after your own login succeeds.
  //     alias = the same member ID your mobile apps send; guid = the alias.
  //     Everything else is optional; send only the fields you have.
  //     { showInapp: false } keeps the waiting in-app back (see 2b).
  function signIn(newMember: User, showInapp: boolean) {
    setError(null);
    if (showInapp) {
      log.call("pulsate().addUser", [newMember]);
      pulsate().addUser(newMember);
    } else {
      log.call("pulsate().addUser", [newMember, { showInapp: false }]);
      pulsate().addUser(newMember, { showInapp: false });
    }
    setInAppHeldBack(!showInapp);
    waitForSession();
  }

  function waitForSession() {
    const attempt = ++sessionAttempt.current;
    waitingForSession.current = true;
    setScreen("pending");

    log.call("pulsate().getUnreadCount");
    pulsate().getUnreadCount((data) => {
      if (attempt !== sessionAttempt.current) return; // an older attempt
      log.result("Session active. getUnreadCount", data);
      setUnreadCount(data.unreadCount);
      sessionStarted();
    });
  }

  // Runs once per sign-in: from the callback above, or from the error handler
  // when the session started but a later request failed (step 3).
  function sessionStarted() {
    if (!waitingForSession.current) return;
    waitingForSession.current = false;
    // The SDK's own copy of the member also survives a reload.
    setMember(JSON.parse(sessionStorage.getItem("pws") ?? "{}"));
    setView("overview");
    setScreen("bank");
  }

  function signInFailed() {
    waitingForSession.current = false;
    sessionAttempt.current++;
    // A session the SDK restored from this tab but Pulsate refused: end it, so
    // a reload does not try it again.
    if (hasPulsateSession()) pulsate().endSession();
    setScreen("signin");
  }

  // 1b. Sign out: end the session, then leave the page, as your own sign-out
  //     does when it goes back to the login page. Start the next member on a
  //     fresh page load: the SDK keeps the last member's feed in memory until then.
  function signOut() {
    log.call("pulsate().endSession");
    pulsate().endSession();
    // Demo only: wait for the request to finish, so it shows in the log.
    whenIdle(() => location.reload());
  }

  // -------------------------------------------------------------------------
  // 2. Capabilities
  // -------------------------------------------------------------------------

  // 2a. In-app messages: automatic. addUser starts the session and the SDK
  //     shows the member's in-app (large only) as a modal. No code needed.

  // 2b. In-app messages, at a moment you choose: sign in with
  //     { showInapp: false }, then call getInappNotification when the screen is
  //     ready for it. It shows the in-app that came with sign-in, every time it
  //     is called, so call it once. The callback gets null when there is none;
  //     otherwise do not rely on the value. The SDK keeps that in-app in memory
  //     only, so it is lost on a page reload.
  function showWaitingInApp() {
    setInAppHeldBack(false);
    log.call("pulsate().getInappNotification");
    pulsate().getInappNotification((inApp) => {
      log.result("getInappNotification", inApp === null ? "No in-app is waiting" : "In-app shown");
    });
  }

  // 2c. Feed: call showFeed when the member opens the page that holds it. The
  //     SDK counts a message as seen once it is on screen, so do not render the
  //     feed while its page is hidden. The SDK renders into the element with
  //     this id; React must not render children into it. Each call adds a
  //     list, so clear first.
  // 2d. Unread count: the number comes from the last feed load and does not
  //     update live. Ask again after showFeed to refresh the badge.
  //     Ask once the feed is on the page. showFeed has no callback, and asking
  //     while it is still loading makes the SDK load the feed a second time.
  //     So watch the element: the SDK adds the feed to it when the load is done.
  const feedWatcher = useRef<MutationObserver | null>(null);

  function openInbox() {
    const container = document.getElementById(FEED_CONTAINER_ID);
    if (!container) return;

    container.replaceChildren();
    log.call("pulsate().showFeed", FEED_CONTAINER_ID);
    pulsate().showFeed(FEED_CONTAINER_ID);

    feedWatcher.current?.disconnect();
    feedWatcher.current = new MutationObserver(() => {
      feedWatcher.current?.disconnect();
      log.call("pulsate().getUnreadCount");
      pulsate().getUnreadCount((data) => {
        log.result("getUnreadCount", data);
        setUnreadCount(data.unreadCount);
      });
    });
    feedWatcher.current.observe(container, { childList: true });
  }

  // 2e. Custom events: send one when the member does something worth reacting
  //     to. Here: opening Transfers or Loans, finishing a transfer, clicking
  //     the loan offer. New names are registered automatically. There is no
  //     callback; a failure goes to the error handler.
  function sendEvent(name: string) {
    log.call("pulsate().saveEvent", [name]);
    pulsate().saveEvent([name]);
  }

  // -------------------------------------------------------------------------
  // 3. Error handling and start-up
  // -------------------------------------------------------------------------

  // error.status: 401 key or domain, 400 validation, 500 server, none = network.
  //
  // Every failed request lands here, also during sign-in. The SDK writes "pws"
  // only after the session has started, so that tells the two cases apart:
  // - no "pws", or a 401: the session did not start, or Pulsate refused it
  // - "pws" is there: the session is active and a later request failed, for
  //   example the member's details. The member stays signed in.
  function handlePulsateError(pulsateError: PulsateError) {
    log.error("Error handler", { status: pulsateError.status, message: pulsateError.message });
    setError(`Pulsate error ${pulsateError.status ?? ""}: ${pulsateError.message}`);

    if (!waitingForSession.current) return;
    if (!hasPulsateSession() || pulsateError.status === 401) {
      signInFailed();
    } else {
      sessionStarted();
    }
  }

  // React's StrictMode runs effects twice in development. Start only once.
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    if (!webSdkKey) {
      log.info("No Web SDK key set. The SDK is not started.");
      return;
    }
    log.info("Page loaded.");
    log.call("pulsate().setErrorHandler");
    pulsate().setErrorHandler(handlePulsateError);

    // A Pulsate session already exists in this tab -> no new addUser.
    if (hasPulsateSession()) {
      log.info("Session found in this tab. No new addUser.");
      waitForSession();
    }
  }, []);

  // -------------------------------------------------------------------------
  // Demo app wiring: screens, sidebar and the developer panel
  // -------------------------------------------------------------------------

  function openView(next: View) {
    setError(null);
    setView(next);
    if (next === "inbox") openInbox();
    const eventName = EVENT_ON_OPEN[next];
    if (eventName) sendEvent(eventName);
  }

  const name = [member.firstName, member.lastName].filter(Boolean).join(" ") || "Demo member";
  const initials = name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();

  return (
    <div className="page">
      <div className="stage">
        {error && <p className="banner-error">{error}</p>}

        {screen === "no-key" && (
          <section className="auth">
            <div className="auth-card">
              <Brand dark />
              <h1>Add your Web SDK key</h1>
              <p className="muted">
                Paste it into <code>.env.local</code> as <code>VITE_PULSATE_KEY</code>, then restart{" "}
                <code>npm run dev</code>.
              </p>
            </div>
          </section>
        )}

        {screen === "signin" && <SignInForm onSignIn={signIn} />}

        {screen === "pending" && (
          <section className="auth">
            <div className="auth-card center">
              <div className="spinner" />
              <p className="muted">Signing in…</p>
            </div>
          </section>
        )}

        {/* Kept mounted, so the feed element is always there for the SDK. */}
        <div className="bank" hidden={screen !== "bank"}>
          <nav className="sidebar">
            <Brand />
            <div className="nav">
              <NavItem view="overview" current={view} onOpen={openView} icon="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z">
                Overview
              </NavItem>
              <NavItem view="transfers" current={view} onOpen={openView} icon="M4 8h14l-4-4M20 16H6l4 4">
                Transfers
              </NavItem>
              <NavItem view="loans" current={view} onOpen={openView} icon="M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18">
                Loans
              </NavItem>
              <NavItem view="inbox" current={view} onOpen={openView} icon="M3 13l3-8h12l3 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM3 13h5l1 3h6l1-3h5">
                Inbox
                {unreadCount > 0 && <span className="badge">{unreadCount}</span>}
              </NavItem>
            </div>

            <div className="member">
              <span className="avatar">{initials}</span>
              <div className="member-text">
                <strong>{name}</strong>
                <span>{member.alias}</span>
              </div>
              <button className="ghost" onClick={signOut}>Sign out</button>
            </div>
          </nav>

          <main className="content">
            <section hidden={view !== "overview"}>
              <h1>Good day{member.firstName ? `, ${member.firstName}` : ""}</h1>
              <p className="muted">Here is where your money stands today.</p>

              <div className="accounts">
                <article className="account">
                  <span className="muted">Everyday Checking · 4821</span>
                  <strong>$4,280.15</strong>
                  <span className="trend up">+$1,250.00 this month</span>
                </article>
                <article className="account">
                  <span className="muted">High-Yield Savings · 7730</span>
                  <strong>$12,930.00</strong>
                  <span className="trend up">4.10% APY</span>
                </article>
                <article className="account">
                  <span className="muted">Rewards Card · 0094</span>
                  <strong>$642.37</strong>
                  <span className="trend">Payment due Dec 28</span>
                </article>
              </div>

              <button className="teaser" onClick={() => openView("inbox")}>
                <span>
                  You have <strong>{unreadCount}</strong> unread messages from Demo Bank
                </span>
                <span className="link">Open inbox →</span>
              </button>

              <h2>Recent activity</h2>
              <table className="activity">
                <tbody>
                  <tr><td>Blue Bottle Coffee</td><td className="muted">Dec 8 · Rewards Card</td><td className="amount">-$6.40</td></tr>
                  <tr><td>Payroll, Acme Corp</td><td className="muted">Dec 5 · Checking</td><td className="amount up">+$3,150.00</td></tr>
                  <tr><td>City Power &amp; Light</td><td className="muted">Dec 4 · Checking</td><td className="amount">-$84.12</td></tr>
                  <tr><td>Transfer to Savings</td><td className="muted">Dec 1 · Checking</td><td className="amount">-$500.00</td></tr>
                  <tr><td>Trader Joe's</td><td className="muted">Nov 30 · Rewards Card</td><td className="amount">-$57.83</td></tr>
                </tbody>
              </table>
            </section>

            {/* Transfers: opening this page sends the custom event viewed_transfers */}
            <section hidden={view !== "transfers"}>
              <h1>Transfers</h1>
              <p className="muted">Move money between your accounts.</p>
              <p className="event-note">
                Opening this page sent the custom event <code>viewed_transfers</code> to Pulsate.
              </p>

              <form
                className="card form-grid"
                onSubmit={(event) => {
                  event.preventDefault();
                  sendEvent("completed_transfer");
                  setTransferDone(true);
                }}
              >
                <label>
                  From
                  <select><option>Everyday Checking · 4821</option><option>High-Yield Savings · 7730</option></select>
                </label>
                <label>
                  To
                  <select><option>High-Yield Savings · 7730</option><option>Everyday Checking · 4821</option></select>
                </label>
                <label className="wide">
                  Amount <input type="number" min={1} step={0.01} placeholder="0.00" required />
                </label>
                <button type="submit" className="primary wide">Send transfer</button>
                {transferDone && (
                  <p className="muted wide">
                    Demo only: no money moved. The custom event <code>completed_transfer</code> was sent to Pulsate.
                  </p>
                )}
              </form>
            </section>

            {/* Loans: opening this page sends the custom event viewed_loan_offer */}
            <section hidden={view !== "loans"}>
              <h1>Loans</h1>
              <p className="muted">Offers picked for you.</p>
              <p className="event-note">
                Opening this page sent the custom event <code>viewed_loan_offer</code> to Pulsate.
              </p>

              <article className="offer">
                <div>
                  <span className="pill">Pre-approved</span>
                  <h2>Personal loan up to $25,000</h2>
                  <p>Fixed rates from 6.90% APR. No fees, funds in your account the next business day.</p>
                </div>
                <button className="primary" onClick={() => sendEvent("clicked_loan_offer")}>
                  I am interested
                </button>
              </article>
            </section>

            {/* Inbox: the Pulsate feed */}
            <section hidden={view !== "inbox"}>
              <div className="head-row">
                <div>
                  <h1>Inbox</h1>
                  <p className="muted">Messages from Demo Bank. This list is the Pulsate feed.</p>
                </div>
                <button className="ghost-dark" onClick={openInbox}>Reload</button>
              </div>
              {/* The SDK owns this element's children. Keep it empty in JSX. */}
              <div id={FEED_CONTAINER_ID} />
            </section>
          </main>
        </div>
      </div>

      <DeveloperPanel
        signedIn={screen === "bank"}
        inAppHeldBack={inAppHeldBack}
        onShowWaitingInApp={showWaitingInApp}
        onSendEvent={sendEvent}
      />
    </div>
  );
}

function Brand({ dark = false }: { dark?: boolean }) {
  return (
    <div className={dark ? "brand brand-dark" : "brand"}>
      <span className="brand-mark">D</span>Demo Bank
    </div>
  );
}

function NavItem(props: {
  view: View;
  current: View;
  icon: string;
  onOpen: (view: View) => void;
  children: ReactNode;
}) {
  return (
    <button
      className={props.view === props.current ? "nav-item active" : "nav-item"}
      onClick={() => props.onOpen(props.view)}
    >
      <svg viewBox="0 0 24 24"><path d={props.icon} /></svg>
      {props.children}
    </button>
  );
}

// Empty form fields are left out, so they do not overwrite what Pulsate has.
function readMember(form: FormData): User {
  const text = (field: string) => String(form.get(field) ?? "").trim();
  const alias = text("alias");
  const member: User = { alias, guid: alias };

  if (text("firstName")) member.firstName = text("firstName");
  if (text("lastName")) member.lastName = text("lastName");
  if (text("email")) member.email = text("email");
  if (text("phone")) member.phone = text("phone");
  if (text("age")) member.age = Number(text("age"));
  const gender = text("gender");
  if (gender === "man" || gender === "woman") member.gender = gender;
  return member;
}

function SignInForm({ onSignIn }: { onSignIn: (member: User, showInapp: boolean) => void }) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onSignIn(readMember(form), form.get("showInapp") === "on");
  }

  return (
    <section className="auth">
      <form className="auth-card" onSubmit={submit}>
        <Brand dark />
        <h1>Welcome back</h1>
        <p className="muted">Sign in with any test member ID.</p>

        <label>Member ID (alias) <input name="alias" required autoComplete="off" /></label>

        <details className="more">
          <summary>More member details (optional)</summary>
          <div className="fields">
            <label>First name <input name="firstName" /></label>
            <label>Last name <input name="lastName" /></label>
            <label className="wide">Email <input name="email" type="email" /></label>
            <label className="wide">Phone <input name="phone" type="tel" placeholder="+15551234567" /></label>
            <label>Age <input name="age" type="number" min={0} max={150} /></label>
            <label>
              Gender
              <select name="gender" defaultValue="">
                <option value="">Not set</option>
                <option value="man">Man</option>
                <option value="woman">Woman</option>
              </select>
            </label>
          </div>
        </details>

        <label className="check">
          <input name="showInapp" type="checkbox" defaultChecked />
          Show the waiting in-app message right after sign-in
        </label>
        <button type="submit" className="primary">Sign in</button>
      </form>
    </section>
  );
}

// Demo only: the developer panel.
function DeveloperPanel(props: {
  signedIn: boolean;
  inAppHeldBack: boolean;
  onShowWaitingInApp: () => void;
  onSendEvent: (name: string) => void;
}) {
  const entries = useSyncExternalStore(log.subscribe, log.getSnapshot);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [entries]);

  function submitEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("event") ?? "").trim();
    if (name) props.onSendEvent(name);
    event.currentTarget.reset();
  }

  return (
    <aside className="dev">
      <div className="dev-head">
        <h2>Developer panel</h2>
        <span className="muted">Not part of the bank. Shows what the SDK does.</span>
      </div>

      <div className="dev-block">
        <strong>Web SDK key: {webSdkKey ? "set (from .env.local)" : "not set"}</strong>
      </div>

      {props.signedIn && (
        <div className="dev-block">
          <h3>Try it</h3>
          {props.inAppHeldBack && (
            <div className="row">
              <button onClick={props.onShowWaitingInApp}>Show waiting in-app</button>
            </div>
          )}
          <form className="row" onSubmit={submitEvent}>
            <input name="event" placeholder="Custom event name" required />
            <button type="submit">Send event</button>
          </form>
        </div>
      )}

      <div className="dev-block log">
        <div className="head-row">
          <h3>Log</h3>
          <div className="row">
            <button onClick={() => navigator.clipboard.writeText(log.asText())}>Copy</button>
            <button onClick={log.clear}>Clear</button>
          </div>
        </div>
        {entries.length === 0 && (
          <p className="muted">Nothing yet. Every Pulsate call, result, request and error shows up here.</p>
        )}
        <ol ref={list}>
          {entries.map((entry) => (
            <li key={entry.id} className={`log-${entry.kind}`}>
              <div>
                {entry.time}  {LABELS[entry.kind]}  {entry.title}
              </div>
              {entry.detail && <code>{entry.detail}</code>}
            </li>
          ))}
        </ol>
      </div>
    </aside>
  );
}
