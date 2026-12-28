"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { channelLabel, formatPhone, hoursLater, PHASE_LABEL, titleCase } from "../lib/format.js";
import { api, downloadExport, IS_STATIC_PREVIEW, withBase } from "../lib/api.js";
import { getFocusable, trapFocusKeydown } from "../lib/menu.js";
import HamburgerIcon from "./HamburgerIcon.js";

const NAV = [
  ["home", "Home"],
  ["checkin", "Check in"],
  ["circle", "My Circle"],
  ["schedule", "Schedule"],
  ["escalation", "If I miss"],
  ["safety", "Safety page"],
  ["history", "History"],
  ["inbox", "Demo inbox"],
  ["plans", "Plan"],
  ["family", "Family"],
  ["settings", "Settings"],
  ["help", "Help"],
];

const TEMPLATES = [
  "I'm okay",
  "I made it home safely.",
  "My flight landed safely.",
  "I arrived at my destination.",
  "Everything is good.",
  "I'm heading home.",
];

const COUNTRY_CODES = [
  ["+1", "US / CA +1"],
  ["+44", "UK +44"],
  ["+61", "AU +61"],
  ["+52", "MX +52"],
  ["+33", "FR +33"],
  ["+49", "DE +49"],
  ["+81", "JP +81"],
  ["+91", "IN +91"],
];

const TIMEZONES = [
  "America/Los_Angeles",
  "America/Denver",
  "America/Chicago",
  "America/New_York",
  "America/Phoenix",
  "America/Anchorage",
  "Pacific/Honolulu",
  "America/Toronto",
  "Europe/London",
  "Europe/Paris",
  "Asia/Tokyo",
  "Australia/Sydney",
];

function localPhone(contact) {
  const phone = contact?.phone || "";
  const country = contact?.phone_country || "+1";
  if (!phone) return "";
  if (country === "+1") return formatPhone(phone, country);
  return phone.startsWith(country) ? phone.slice(country.length) : phone;
}

const KIND_LABEL = {
  im_ok: "I’m OK",
  scheduled: "Check-in",
  help: "Help",
  check_on_me: "Please check on me",
};

function fmt(value, timeZone) {
  if (!value) return "Not set";
  return new Intl.DateTimeFormat(undefined, {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export default function AppClient() {
  const params = useSearchParams();
  const [state, setState] = useState(null);
  const [view, setView] = useState("home");
  const [authMode, setAuthMode] = useState(params.get("start") === "signup" ? "signup" : "login");
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [navOpen, setNavOpen] = useState(false);
  const [phoneNav, setPhoneNav] = useState(false);
  const menuButtonRef = useRef(null);
  const sideRef = useRef(null);
  const [pending, setPending] = useState(false);
  const [booting, setBooting] = useState(true);
  const [bootMessage, setBootMessage] = useState(
    IS_STATIC_PREVIEW
      ? "Preparing the browser preview. The first open can take several seconds on a phone."
      : "Loading your SafeCircl session.",
  );
  const [bootError, setBootError] = useState("");
  const loadId = useRef(0);

  async function refresh() {
    const id = ++loadId.current;
    const data = await api("/api/me");
    if (id !== loadId.current) return null;
    if (data.storage && !data.ok) {
      setBootError((data.errors || ["Could not start the browser preview."]).join(" "));
      setState(null);
      return null;
    }
    if (data.expired || !data.ok) {
      setState(null);
      return null;
    }
    setBootError("");
    setState(data);
    return data;
  }

  async function openDemo({ fromButton = false } = {}) {
    setBooting(true);
    setBootError("");
    setError("");
    setBootMessage(
      fromButton
        ? "Opening the sample household. This can take several seconds the first time while SafeCircl sets up storage in this browser."
        : "Opening the sample household. Please keep this page open.",
    );
    const started = await api("/api/auth/demo", { method: "POST", body: "{}" });
    if (!started.ok) {
      setBootError((started.errors || ["Could not open the demo."]).join(" "));
      setBooting(false);
      return false;
    }
    const loaded = await refresh();
    setBooting(false);
    window.scrollTo(0, 0);
    if (loaded && IS_STATIC_PREVIEW) {
      try {
        const { isBrowserDbEphemeral } = await import("../lib/db-browser.js");
        if (isBrowserDbEphemeral()) {
          note("This browser limited storage, so the preview may reset when you close the tab.");
        }
      } catch {
        // ignore
      }
    }
    return Boolean(loaded);
  }

  async function retryBoot() {
    setBootError("");
    setBooting(true);
    setBootMessage("Trying again…");
    if (IS_STATIC_PREVIEW) {
      try {
        const { resetBrowserDb } = await import("../lib/db-browser.js");
        await resetBrowserDb();
      } catch {
        // Continue and let the next open report a clearer error.
      }
    }
    if (params.get("demo") === "1") {
      await openDemo();
      return;
    }
    await refresh();
    setBooting(false);
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setBooting(true);
      setBootError("");
      if (params.get("demo") === "1") {
        if (!cancelled) await openDemo();
        return;
      }
      setBootMessage(
        IS_STATIC_PREVIEW
          ? "Preparing the browser preview. The first open can take several seconds on a phone."
          : "Loading your SafeCircl session.",
      );
      if (!cancelled) await refresh();
      if (!cancelled) {
        setBooting(false);
        window.scrollTo(0, 0);
      }
    })();
    const timer = setInterval(() => { refresh(); }, 30000);
    return () => { cancelled = true; clearInterval(timer); };
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 800px)");
    const sync = () => setPhoneNav(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    document.body.classList.toggle("nav-open", navOpen);
  }, [navOpen]);

  useEffect(() => {
    if (!navOpen || !phoneNav) return undefined;
    const side = sideRef.current;
    const previouslyFocused = document.activeElement;
    const items = getFocusable(side);
    (items[0] || side)?.focus?.();
    function onKey(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        setNavOpen(false);
        return;
      }
      trapFocusKeydown(event, side);
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (menuButtonRef.current) menuButtonRef.current.focus();
      else if (previouslyFocused && typeof previouslyFocused.focus === "function") previouslyFocused.focus();
    };
  }, [navOpen, phoneNav]);

  function note(message) {
    setToast(message);
    setTimeout(() => setToast(""), 4200);
  }

  async function send(path, body) {
    setPending(true);
    setError("");
    try {
      if (!navigator.onLine && path === "/api/checkin") {
        const queue = JSON.parse(localStorage.getItem("safecircl-queue") || "[]");
        queue.push(body);
        localStorage.setItem("safecircl-queue", JSON.stringify(queue));
        note("Check-in saved on this device. It is pending until you are back online.");
        return { ok: true, pending: true };
      }
      const data = await api(path, { method: "POST", body: JSON.stringify(body || {}) });
      if (!data.ok) setError((data.errors || ["Something went wrong."]).join(" "));
      else await refresh();
      return data;
    } finally {
      setPending(false);
    }
  }

  useEffect(() => {
    async function flush() {
      const queue = JSON.parse(localStorage.getItem("safecircl-queue") || "[]");
      if (!queue.length) return;
      for (const item of queue) await api("/api/checkin", { method: "POST", body: JSON.stringify(item) });
      localStorage.removeItem("safecircl-queue");
      note("Pending check-in sent.");
      refresh();
    }
    window.addEventListener("online", flush);
    return () => window.removeEventListener("online", flush);
  }, []);

  if ((booting && !state) || bootError) {
    return (
      <BootScreen
        message={bootMessage}
        error={bootError}
        onRetry={bootError ? retryBoot : null}
        onBack={bootError ? () => { setBootError(""); setBooting(false); } : null}
      />
    );
  }

  if (!state) {
    return (
      <AuthScreen
        mode={authMode}
        setMode={setAuthMode}
        error={error}
        setError={setError}
        onExploreDemo={() => openDemo({ fromButton: true })}
        onAuth={async (path, body) => {
          const showBoot = path.includes("signup") || path.includes("login");
          if (showBoot) {
            setBooting(true);
            setBootError("");
            setBootMessage(
              IS_STATIC_PREVIEW
                ? "Preparing browser storage and continuing…"
                : "Continuing…",
            );
          }
          const data = await api(path, { method: "POST", body: JSON.stringify(body) });
          if (!data.ok) {
            if (showBoot) setBooting(false);
            if (data.storage) setBootError((data.errors || []).join(" "));
            return data;
          }
          if (path.includes("forgot") || path.includes("reset")) return data;
          await refresh();
          setBooting(false);
          window.scrollTo(0, 0);
          return data;
        }}
      />
    );
  }

  const account = state.account;
  const simple = account.home_mode === "simple" && view === "home";
  function openView(id) {
    setView(id);
    setNavOpen(false);
    window.scrollTo(0, 0);
  }

  return (
    <>
      <div className="demo-banner">
        {IS_STATIC_PREVIEW
          ? "Browser preview. Data stays on this device. Messages, calls, and payments are simulated. Check-ins and escalation only run while this page is open."
          : "Demo. Messages, calls, and payments are simulated. Nothing is sent to a carrier or charged."}
      </div>
      <div className="app-shell">
        <aside
          className="app-side"
          id="app-more"
          ref={sideRef}
          aria-label="App"
          tabIndex={-1}
          aria-hidden={phoneNav && !navOpen ? true : undefined}
          inert={phoneNav && !navOpen ? true : undefined}
        >
          <a className="brand" href={withBase("/")}><img src={withBase("/icon.svg")} alt="" width="28" height="28" /> SafeCircl</a>
          <p className="muted who"><strong style={{ color: "var(--text)", display: "block" }}>{account.first_name} {account.last_name}</strong>{account.is_demo ? "Sample account" : account.email}</p>
          {NAV.map(([id, label]) => (
            <button key={id} type="button" aria-current={view === id ? "page" : undefined} onClick={() => openView(id)}>{label}</button>
          ))}
        </aside>
        <div className="scrim" onClick={() => setNavOpen(false)} aria-hidden="true" />
        <div className="app-main">
          <div className="app-top">
            <button
              ref={menuButtonRef}
              className="app-menu"
              type="button"
              aria-label="Menu"
              aria-expanded={navOpen}
              aria-controls="app-more"
              onClick={() => setNavOpen((open) => !open)}
            >
              <HamburgerIcon />
            </button>
            <strong>{NAV.find((item) => item[0] === view)?.[1] || "Home"}</strong>
          </div>
          <div className="view" id="main">
            {toast ? <div className="toast" role="status">{toast}</div> : null}
            {error ? <p className="error" role="alert">{error}</p> : null}
            {account.onboarding_step !== "done" ? (
              <Onboarding state={state} send={send} note={note} />
            ) : simple ? (
              <SimpleHome state={state} send={send} note={note} setView={openView} />
            ) : (
              <View view={view} state={state} send={send} note={note} setView={openView} pending={pending} />
            )}
          </div>
        </div>
      </div>
      {account.onboarding_step === "done" ? (
        <nav className="bottom-nav" aria-label="Primary">
          {[["home", "Home"], ["checkin", "Check in"], ["circle", "Circle"], ["settings", "Settings"]].map(([id, label]) => (
            <button key={id} type="button" aria-current={view === id ? "page" : undefined} onClick={() => openView(id)}>{label}</button>
          ))}
        </nav>
      ) : null}
      <div className="sr-only" aria-live="polite">{toast}</div>
    </>
  );
}

function BootScreen({ message, error, onRetry, onBack }) {
  return (
    <main id="main" className="gate">
      <div className="card auth-card">
        <p className="eyebrow">SafeCircl</p>
        <h1>{error ? "Could not open the preview." : "Loading…"}</h1>
        {error ? (
          <>
            <p className="error" role="alert">{error}</p>
            <p className="muted">On iPhone, Private Browsing or Lockdown Mode can block the preview storage SafeCircl needs. Use a regular Safari tab, keep this page open, and try again.</p>
            <div className="auth-actions">
              {onRetry ? <button className="btn btn-primary" type="button" onClick={onRetry}>Try again</button> : null}
              {onBack ? <button className="btn btn-ghost" type="button" onClick={onBack}>Back to log in</button> : null}
            </div>
          </>
        ) : (
          <>
            <p className="muted" role="status">{message}</p>
            <div className="boot-progress" aria-hidden="true"><span /></div>
            {IS_STATIC_PREVIEW ? (
              <p className="fine">Nothing is sent to a carrier. The sample household stays in this browser only.</p>
            ) : null}
          </>
        )}
      </div>
    </main>
  );
}

function AuthScreen({ mode, setMode, error, setError, onAuth, onExploreDemo }) {
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const form = new FormData(event.target);
      const body = Object.fromEntries(form.entries());
      body.remember = form.get("remember") === "on";
      body.acceptTerms = form.get("acceptTerms") === "on";
      body.smsOptIn = form.get("smsOptIn") === "on";
      const path = mode === "signup" ? "/api/auth/signup" : mode === "forgot" ? "/api/auth/forgot" : mode === "reset" ? "/api/auth/reset" : "/api/auth/login";
      const data = await onAuth(path, body);
      if (!data.ok) setError((data.errors || ["Could not continue."]).join(" "));
      else if (mode === "forgot") { setError(""); setMode("forgot-sent"); }
      else if (mode === "reset") { setMode("login"); setError("Password updated. Log in with the new password."); }
    } finally {
      setBusy(false);
    }
  }
  async function demo() {
    setBusy(true);
    setError("");
    try {
      await onExploreDemo();
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="gate">
      <div className="card auth-card">
        <p className="eyebrow">SafeCircl</p>
        <h1>{mode === "signup" ? "Create your account." : mode === "login" ? "Welcome back." : mode === "forgot" || mode === "forgot-sent" ? "Reset your password." : "Choose a new password."}</h1>
        <p className="muted">This demo uses sample data. Messages, calls, and payments are simulated.</p>
        {IS_STATIC_PREVIEW ? (
          <div className="preview-notice" role="note">
            <p><strong>Browser preview.</strong> Everything stays in this browser. Nothing is sent to an outside service.</p>
            <p>Do not use a real password or real personal details. Passwords are hashed on this device and never stored as plain text.</p>
            <p>Check-ins and missed-check-in escalation only run while this page stays open in this browser.</p>
          </div>
        ) : null}
        {mode === "forgot" || mode === "forgot-sent" ? <p className="muted">This preview cannot send a real email, so a password-reset code is never shown here. If you are signed in, change the password in Settings. You can also explore the demo account.</p> : null}
        {mode === "forgot-sent" ? <p role="status">If that email has an account, a reset would be sent to it. No code was delivered, and none is displayed.</p> : null}
        {error ? <p className="error" role="alert">{error}</p> : null}
        {mode === "forgot-sent" ? null : <form className="auth-form" onSubmit={submit}>
          {mode === "signup" ? (
            <div className="form-grid two">
              <label className="fld"><span>First name</span><input name="firstName" required autoComplete="given-name" /></label>
              <label className="fld"><span>Last name</span><input name="lastName" required autoComplete="family-name" /></label>
            </div>
          ) : null}
          <label className="fld"><span>Email</span><input name="email" type="email" required autoComplete="email" /></label>
          {mode === "signup" ? (
            <div className="fld">
              <span>Mobile phone, optional</span>
              <div className="phone-row">
                <select name="phoneCountry" defaultValue="+1" aria-label="Country code">
                  {COUNTRY_CODES.map(([code, label]) => <option key={code + label} value={code}>{label}</option>)}
                </select>
                <input name="phone" inputMode="tel" autoComplete="tel" aria-label="Mobile phone" />
              </div>
            </div>
          ) : null}
          {mode !== "forgot" ? (
            <label className="fld"><span>{mode === "reset" ? "New password" : "Password"}</span>
              <input name="password" type={show ? "text" : "password"} required autoComplete={mode === "login" ? "current-password" : "new-password"} />
            </label>
          ) : null}
          {mode === "signup" || mode === "reset" ? (
            <>
              <label className="fld"><span>Confirm password</span><input name="confirm" type={show ? "text" : "password"} required /></label>
              <ul className="rules">
                <li>At least 8 characters</li>
                <li>Uppercase, lowercase, a number, and a special character</li>
              </ul>
            </>
          ) : null}
          {mode === "reset" ? <label className="fld"><span>Reset code</span><input name="code" required /></label> : null}
          {mode !== "forgot" ? <button className="btn btn-ghost auth-show" type="button" onClick={() => setShow(!show)}>{show ? "Hide password" : "Show password"}</button> : null}
          {mode === "login" ? (
            <label className="check-row">
              <input name="remember" type="checkbox" />
              <span>Remember me</span>
            </label>
          ) : null}
          {mode === "signup" ? (
            <div className="auth-consents">
              <label className="check-row">
                <input name="acceptTerms" type="checkbox" required />
                <span>I agree to the <a href={withBase("/terms")}>Terms</a> and <a href={withBase("/privacy")}>Privacy Policy</a>.</span>
              </label>
              <label className="check-row">
                <input name="smsOptIn" type="checkbox" />
                <span>Optional: text me check-in reminders from SafeCircl, operated by KeysToMyWishes.com LLC. Message frequency varies. Msg & data rates may apply. Reply HELP for help or STOP to opt out. See <a href={withBase("/sms-terms")}>SMS Terms</a>. This is not required to create an account.</span>
              </label>
            </div>
          ) : null}
          <div className="auth-actions">
            <button className="btn btn-primary" type="submit" disabled={busy}>{mode === "signup" ? "Create account" : mode === "forgot" ? "Request a reset" : mode === "reset" ? "Save new password" : "Log in"}</button>
            <button className="btn btn-ghost" type="button" disabled={busy} onClick={demo}>{busy ? "Opening demo…" : "Explore the demo account"}</button>
          </div>
        </form>}
        {mode === "forgot-sent" ? (
          <div className="auth-actions">
            <button className="btn btn-primary" type="button" disabled={busy} onClick={demo}>{busy ? "Opening demo…" : "Explore the demo account"}</button>
          </div>
        ) : null}
        <div className="auth-switch">
          {mode === "login" ? <button className="btn btn-ghost" type="button" onClick={() => setMode("signup")}>Create an account</button> : <button className="btn btn-ghost" type="button" onClick={() => { setError(""); setMode("login"); }}>Log in</button>}
          {mode === "login" ? <button className="btn btn-ghost" type="button" onClick={() => setMode("forgot")}>Forgot password</button> : null}
        </div>
        <p className="auth-links"><a href={withBase("/privacy")}>Privacy Policy</a> · <a href={withBase("/terms")}>Terms</a> · <a href={withBase("/sms-terms")}>SMS Terms</a></p>
        <p className="disclaimer">SafeCircl does not replace 911. In an emergency, call your local emergency number.</p>
      </div>
    </div>
  );
}

function Onboarding({ state, send, note }) {
  const step = state.account.onboarding_step;
  return (
    <section className="card">
      <p className="eyebrow">Set up</p>
      {step === "welcome" ? (
        <>
          <h1>SafeCircl starts with you.</h1>
          <p>Check in so the people you choose know you are OK. SafeCircl does not replace 911.</p>
          <button className="btn btn-primary" type="button" onClick={() => send("/api/settings", { onboardingStep: "mode" })}>Continue</button>
        </>
      ) : null}
      {step === "mode" ? (
        <>
          <h1>Choose a home screen.</h1>
          <div className="btn-row">
            <button className="btn btn-primary" type="button" onClick={() => send("/api/settings", { homeMode: "standard", onboardingStep: "circle" })}>Standard Mode</button>
            <button className="btn btn-ghost" type="button" onClick={() => send("/api/settings", { homeMode: "simple", onboardingStep: "circle" })}>Simple Mode</button>
          </div>
        </>
      ) : null}
      {step === "circle" ? (
        <>
          <h1>Add someone you trust.</h1>
          <p className="muted">They stay pending until they agree. You can skip this and add them later.</p>
          <ContactForm send={send} note={note} onSaved={() => send("/api/settings", { onboardingStep: "schedule" })} />
          <button className="btn btn-ghost" type="button" onClick={() => send("/api/settings", { onboardingStep: "schedule" })}>Skip for now</button>
        </>
      ) : null}
      {step === "schedule" ? (
        <>
          <h1>When should we expect you?</h1>
          <p className="muted">A daily evening check-in is enough to start. You can change it later.</p>
          <form onSubmit={async (event) => {
            event.preventDefault();
            const body = Object.fromEntries(new FormData(event.target).entries());
            body.kind = "recurring";
            const result = await send("/api/schedule", body);
            if (result.ok) {
              note("Check-in saved.");
              await send("/api/settings", { onboardingStep: "done" });
            }
          }}>
            <label className="fld"><span>Frequency</span>
              <select name="frequency" defaultValue="daily">
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="mwf">Mon · Wed · Fri</option>
              </select>
            </label>
            <label className="fld"><span>Time</span><input name="localTime" type="time" defaultValue="21:00" required /></label>
            <button className="btn btn-primary" type="submit">Save check-in</button>
          </form>
          <p><button className="btn btn-ghost" type="button" onClick={() => send("/api/settings", { onboardingStep: "done" })}>Skip for now</button></p>
        </>
      ) : null}
    </section>
  );
}

function SimpleHome({ state, send, note, setView }) {
  return (
    <div className="simple-actions">
      <p className="eyebrow">Simple Mode</p>
      <h1>{state.greeting}</h1>
      <button className="checkin-btn" type="button" onClick={async () => { const result = await send("/api/checkin", { kind: "im_ok", idempotencyKey: crypto.randomUUID(), template: "I'm okay" }); if (result.ok) note("I'm OK recorded. Demo notices are in the inbox."); }}>I’m OK</button>
      {state.next ? <button className="btn btn-primary" type="button" onClick={() => setView("checkin")}>Check in</button> : null}
      <HelpButton state={state} send={send} note={note} />
      <p className="disclaimer">SafeCircl does not replace 911. Call your local emergency number if you are in danger.</p>
    </div>
  );
}

function View({ view, state, send, note, setView, pending }) {
  if (view === "home") return <Home state={state} send={send} note={note} setView={setView} pending={pending} />;
  if (view === "checkin") return <Checkin state={state} send={send} note={note} pending={pending} />;
  if (view === "circle") return <Circle state={state} send={send} note={note} />;
  if (view === "schedule") return <Schedule state={state} send={send} note={note} />;
  if (view === "escalation") return <Escalation state={state} send={send} note={note} />;
  if (view === "safety") return <Safety state={state} send={send} note={note} />;
  if (view === "history") return <History state={state} />;
  if (view === "inbox") return <Inbox state={state} send={send} note={note} />;
  if (view === "plans") return <Plans state={state} send={send} note={note} />;
  if (view === "family") return <Family state={state} send={send} note={note} />;
  if (view === "settings") return <Settings state={state} send={send} note={note} />;
  return <Help />;
}

function Home({ state, send, note, setView, pending }) {
  const optedIn = state.contacts.filter((contact) => contact.consent_status === "opted_in").length;
  const recent = state.checkins.slice(0, 3);
  return (
    <div className="home-layout">
      <div className="page-head"><p className="eyebrow home-kicker">Home</p><h1>{state.greeting}</h1><p className="muted home-quote">{state.quote}</p></div>
      <div className="home-grid">
        <section className="card checkin-card">
          <HomeCheckin state={state} send={send} note={note} pending={pending} />
        </section>
        <article className="card help-card">
          <p className="eyebrow">Emergency Help</p>
          <h2>Alert my circle</h2>
          <p className="muted">Hold if you need the people you named. SafeCircl does not call 911.</p>
          <HelpButton state={state} send={send} note={note} />
        </article>
        <div className="home-side">
          <article className="card">
            <h2>Next check-in</h2>
            <p>{state.next ? fmt(state.next.due, state.timezone) : "No check-in scheduled."}</p>
            <p className="muted">{state.next ? `${PHASE_LABEL[state.next.phase] || titleCase(state.next.phase)} · Streak ${state.next.streak || 0}` : "Add a schedule when you are ready."}</p>
            <button className="btn btn-ghost" type="button" onClick={() => setView("schedule")}>Manage schedule</button>
          </article>
          <article className="card">
            <h2>My Circle</h2>
            <p>{state.contacts.length} {state.contacts.length === 1 ? "person" : "people"} · {optedIn} opted in</p>
            <button className="btn btn-ghost" type="button" onClick={() => setView("circle")}>Manage circle</button>
          </article>
          <article className="card">
            <h2>Location</h2>
            <p>{state.account.location_enabled ? "Location can be attached to one action when you choose." : "Location is off."}</p>
            <p className="fine">SafeCircl does not track you in the background.</p>
            <button className="btn btn-ghost" type="button" onClick={() => setView("settings")}>Location settings</button>
          </article>
        </div>
      </div>
      <article className="card">
        <h2>Recent check-ins</h2>
        {recent.length ? recent.map((row) => (
          <p key={row.id} className="history-row"><strong>{KIND_LABEL[row.kind] || row.kind}</strong> · {fmt(row.created_at, state.timezone)}</p>
        )) : <p className="muted">No check-ins yet.</p>}
        <button className="btn btn-ghost" type="button" onClick={() => setView("history")}>See history</button>
      </article>
      <p className="disclaimer">SafeCircl does not replace 911. In an emergency, call your local emergency number.</p>
    </div>
  );
}

function HomeCheckin({ state, send, note, pending }) {
  async function act() {
    const kind = state.next ? "scheduled" : "im_ok";
    const result = await send("/api/checkin", {
      kind,
      template: "I'm okay",
      idempotencyKey: crypto.randomUUID(),
      scheduleId: state.next?.id,
    });
    if (result.ok) note(kind === "scheduled" ? "Checked in. Demo notices are in the inbox." : "I'm OK recorded.");
  }
  return (
    <div className="checkin-hero">
      <p className="eyebrow">Keep in touch</p>
      <h2>I’m OK.</h2>
      <p className="muted">{state.next?.phase === "missed" ? "This check-in is missed. Checking in stops the escalation." : "One tap tells your circle you are OK."}</p>
      <p>Next due · <strong>{state.next ? fmt(state.next.due, state.timezone) : "Not set"}</strong></p>
      <p>Streak · {state.next?.streak || 0}</p>
      <button className="checkin-btn" type="button" disabled={pending} onClick={act}>Check in</button>
    </div>
  );
}

function Checkin({ state, send, note, pending }) {
  const [template, setTemplate] = useState("I'm okay");
  const [share, setShare] = useState(false);
  async function act(kind) {
    const body = { kind, template, idempotencyKey: crypto.randomUUID(), shareLocation: share, scheduleId: state.next?.id };
    if (share && state.account.location_enabled && navigator.geolocation) {
      await new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => { body.lat = pos.coords.latitude; body.lng = pos.coords.longitude; resolve(); },
          () => resolve(),
          { enableHighAccuracy: false, timeout: 8000 },
        );
      });
    }
    const result = await send("/api/checkin", body);
    if (result.ok) note(kind === "scheduled" ? "Checked in. Demo notices are in the inbox." : "I'm OK recorded.");
  }
  return (
    <section className="card checkin-card">
    <div className="checkin-hero">
      <p className="eyebrow">Keep in touch</p>
      <h1>I’m OK.</h1>
      <p className="muted">{state.next?.phase === "missed" ? "This check-in is missed. Checking in stops the escalation." : "One tap tells your circle you are OK."}</p>
      <p>Next due · <strong>{state.next ? fmt(state.next.due, state.timezone) : "Not set"}</strong></p>
      <p>Streak · {state.next?.streak || 0}</p>
      <button className="checkin-btn" type="button" disabled={pending} onClick={() => act(state.next ? "scheduled" : "im_ok")}>Check in</button>
      <div className="chips">
        {TEMPLATES.map((item) => <button key={item} type="button" className={`chip${template === item ? " on" : ""}`} onClick={() => setTemplate(item)}>{item}</button>)}
      </div>
      <label className="check-row"><input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} disabled={!state.account.location_enabled} /><span>Attach location to this action only</span></label>
      {state.next ? (
        <div className="btn-row">
          {[15, 30, 60].map((mins) => <button key={mins} className="btn btn-ghost" type="button" onClick={() => send("/api/snooze", { scheduleId: state.next.id, minutes: mins })}>Need {mins} more minutes</button>)}
        </div>
      ) : null}
      <button className="btn btn-ghost" type="button" onClick={() => act("check_on_me")}>Please check on me</button>
      <HelpButton state={state} send={send} note={note} />
      {state.account.is_demo ? <button className="btn btn-ghost" type="button" onClick={() => send("/api/demo/miss", {})}>Preview a missed check-in</button> : null}
    </div>
    </section>
  );
}

function HelpButton({ state, send, note }) {
  const [holding, setHolding] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const reachable = state.contacts.filter((c) => c.consent_status === "opted_in" || c.email_consent);
  useEffect(() => {
    if (!holding) return undefined;
    const timer = setTimeout(() => { setHolding(false); setConfirm(true); }, 1200);
    return () => clearTimeout(timer);
  }, [holding]);
  if (confirm) {
    return (
      <div className="card">
        <h2>Send Help?</h2>
        {reachable.length ? <p>These people can be reached: {reachable.map((c) => c.first_name).join(", ")}.</p> : <p>No reachable contacts yet. Add someone and wait for them to opt in before relying on Help.</p>}
        <p className="disclaimer">SafeCircl does not call 911 or dispatch help.</p>
        <div className="btn-row">
          <a className="btn btn-primary" href="tel:911">Call 911</a>
          <button className="btn btn-ghost" type="button" disabled={!reachable.length} onClick={async () => { const result = await send("/api/checkin", { kind: "help", idempotencyKey: crypto.randomUUID() }); if (result.ok) { note("Help recorded in the demo outbox. Delivery is simulated."); setConfirm(false); } }}>Notify my circle</button>
          <button className="btn btn-ghost" type="button" onClick={() => setConfirm(false)}>Cancel</button>
        </div>
      </div>
    );
  }
  return <button className="hold" type="button" onPointerDown={() => setHolding(true)} onPointerUp={() => setHolding(false)} onPointerLeave={() => setHolding(false)}>Hold for Emergency Help</button>;
}

function Circle({ state, send, note }) {
  const [editing, setEditing] = useState(null);
  return (
    <>
      <div className="page-head"><p className="eyebrow">My Circle</p><h1>People you trust.</h1><p className="muted">Up to {state.plan.contacts} on this plan. A contact stays pending until they agree.</p></div>
      {state.contacts.map((contact) => (
        <article className="item" key={contact.id}>
          <h2>{contact.sort_order}. {contact.first_name} {contact.last_name}</h2>
          <p className="muted">{contact.phone ? formatPhone(contact.phone, contact.phone_country) : "No phone"} · {contact.email || "No email"}</p>
          <p><span className="status-pill">{contact.consent_status === "opted_in" ? "Opted in" : contact.consent_status === "opted_out" ? "Opted out" : contact.email_consent ? "Email agreed" : "Pending"}</span></p>
          <p className="fine">
            {[
              contact.notify_im_ok ? "I’m OK" : null,
              contact.notify_checkin ? "Check-ins" : null,
              contact.notify_missed ? "Missed check-ins" : null,
              contact.notify_help ? "Help" : null,
            ].filter(Boolean).join(" · ") || "No notices selected"}
          </p>
          <div className="btn-row">
            <button className="btn btn-ghost" type="button" onClick={() => send("/api/contact/move", { id: contact.id, direction: -1 })}>Earlier</button>
            <button className="btn btn-ghost" type="button" onClick={() => send("/api/contact/move", { id: contact.id, direction: 1 })}>Later</button>
            <button className="btn btn-ghost" type="button" onClick={() => setEditing(contact.id)}>Edit</button>
            <button className="btn btn-ghost" type="button" onClick={async () => { const result = await send("/api/contact/invite", { id: contact.id }); if (result.ok) note("Invitation recorded by email. No text was sent."); }}>Send invitation</button>
            <a className="btn btn-ghost" href={withBase(`/consent/${contact.consent_token}`)}>Open consent form</a>
            {contact.consent_status === "opted_in" || contact.email_consent ? <a className="btn btn-ghost" href={withBase(`/status/${contact.status_token}`)}>Contact status page</a> : null}
            <button className="btn btn-ghost" type="button" onClick={() => send("/api/contact/delete", { id: contact.id })}>Remove</button>
          </div>
          {editing === contact.id ? <ContactForm send={send} note={note} contact={contact} onSaved={() => setEditing(null)} /> : null}
        </article>
      ))}
      <ContactForm send={send} note={note} />
    </>
  );
}

function ContactForm({ send, note, contact, onSaved }) {
  async function submit(event) {
    event.preventDefault();
    const form = event.target;
    const body = Object.fromEntries(new FormData(form).entries());
    body.notifyImOk = form.notifyImOk.checked;
    body.notifyCheckin = form.notifyCheckin.checked;
    body.notifyMissed = form.notifyMissed.checked;
    body.notifyHelp = form.notifyHelp.checked;
    if (contact) body.id = contact.id;
    const result = await send("/api/contact", body);
    if (result.ok) {
      note(contact ? "Contact updated." : "Contact saved. They are pending until they consent.");
      if (!contact) form.reset();
      onSaved?.();
    }
  }
  return (
    <form className="card" onSubmit={submit}>
      <h2>{contact ? "Edit contact" : "Add contact"}</h2>
      <div className="form-grid two">
        <label className="fld"><span>First name</span><input name="firstName" required defaultValue={contact?.first_name || ""} /></label>
        <label className="fld"><span>Last name</span><input name="lastName" required defaultValue={contact?.last_name || ""} /></label>
        <label className="fld"><span>Country code</span>
          <select name="phoneCountry" defaultValue={contact?.phone_country || "+1"}>
            {COUNTRY_CODES.map(([code, label]) => <option key={code + label} value={code}>{label}</option>)}
          </select>
        </label>
        <label className="fld"><span>Phone</span><input name="phone" inputMode="tel" defaultValue={localPhone(contact)} /></label>
        <label className="fld"><span>Email</span><input name="email" type="email" defaultValue={contact?.email || ""} /></label>
      </div>
      <fieldset className="fld">
        <legend>Send this person</legend>
        <label><input name="notifyImOk" type="checkbox" defaultChecked={contact ? contact.notify_im_ok : true} /> I’m OK</label>
        <label><input name="notifyCheckin" type="checkbox" defaultChecked={contact ? contact.notify_checkin : false} /> Scheduled check-ins</label>
        <label><input name="notifyMissed" type="checkbox" defaultChecked={contact ? contact.notify_missed : true} /> Missed check-ins</label>
        <label><input name="notifyHelp" type="checkbox" defaultChecked={contact ? contact.notify_help : true} /> Help</label>
      </fieldset>
      <p className="fine">Phone or email is required. Adding someone does not sign them up for texts.</p>
      <button className="btn btn-primary" type="submit">{contact ? "Save changes" : "Save contact"}</button>
    </form>
  );
}

function Schedule({ state, send, note }) {
  async function submit(event) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.target).entries());
    const result = await send("/api/schedule", body);
    if (result.ok) note("Schedule saved.");
  }
  return (
    <>
      <div className="page-head"><p className="eyebrow">Schedule</p><h1>When should SafeCircl expect you?</h1></div>
      {state.schedules.map((schedule) => (
        <article className="item" key={schedule.id}>
          <h2>{schedule.title}</h2>
          <p className="muted">{titleCase(schedule.status)} · Next {fmt(schedule.next_due_at, state.timezone)} · Streak {schedule.streak}</p>
          {schedule.paused_until ? <p className="fine">Paused until {fmt(schedule.paused_until, state.timezone)}.</p> : null}
          <div className="btn-row">
            {schedule.paused_until || schedule.status === "paused" ? (
              <button className="btn btn-ghost" type="button" onClick={() => send("/api/schedule/pause", { scheduleId: schedule.id, until: null })}>Resume</button>
            ) : (
              <button className="btn btn-ghost" type="button" onClick={() => send("/api/schedule/pause", { scheduleId: schedule.id, until: new Date(Date.now() + 7 * 86400000).toISOString() })}>Pause 7 days</button>
            )}
            <button className="btn btn-ghost" type="button" onClick={() => send("/api/schedule/cancel", { scheduleId: schedule.id })}>Cancel</button>
          </div>
        </article>
      ))}
      <form className="card" onSubmit={submit}>
        <h2>New schedule</h2>
        <label className="fld"><span>Title</span><input name="title" defaultValue="Check-in" /></label>
        <label className="fld"><span>Type</span>
          <select name="kind" defaultValue="recurring"><option value="recurring">Recurring</option><option value="one_off">One time</option><option value="timer">Walk-home timer</option></select>
        </label>
        <label className="fld"><span>Frequency</span>
          <select name="frequency" defaultValue="daily">
            <option value="daily">Daily</option><option value="mwf">Mon · Wed · Fri</option><option value="tts">Tue · Thu · Sat</option>
            <option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="yearly">Yearly</option>
          </select>
        </label>
        <label className="fld"><span>Time</span><input name="localTime" type="time" defaultValue="21:00" /></label>
        <label className="fld"><span>One-time or timer due</span><input name="dueAt" type="datetime-local" /></label>
        <div className="form-grid two">
          <label className="fld"><span>Hours until text</span><input name="textHours" type="number" min="0" max="72" defaultValue="1" /></label>
          <label className="fld"><span>Hours until call</span><input name="callHours" type="number" min="0" max="72" defaultValue="2" /></label>
          <label className="fld"><span>Hours until contacts</span><input name="contactHours" type="number" min="0" max="72" defaultValue="4" /></label>
        </div>
        <button className="btn btn-primary" type="submit">Save schedule</button>
      </form>
    </>
  );
}

function stepLabel(step) {
  return {
    missed: "The grace period has ended.",
    text_member: "SafeCircl texted you.",
    call_member: "SafeCircl called you.",
    notify_contacts: "Reachable contacts were notified.",
    release_safety: "The safety page was released.",
  }[step] || "Follow the steps above.";
}

const ESCALATION_STEPS = ["missed", "text_member", "call_member", "notify_contacts", "release_safety"];

function stepState(escalation, key) {
  if (!escalation) return "upcoming";
  const current = ESCALATION_STEPS.indexOf(escalation.step);
  const index = ESCALATION_STEPS.indexOf(key);
  if (index < current || (escalation.step === "release_safety" && key === "release_safety")) return "done";
  if (index === current) return "current";
  return "upcoming";
}

function stepStateLabel(stateName) {
  if (stateName === "done") return "Done";
  if (stateName === "current") return "Happening now";
  return "Up next";
}

function Escalation({ state, send, note }) {
  const schedule = state.schedules.find((row) => row.status === "active");
  const steps = [
    ["missed", "Missed check-in", state.escalation ? fmt(state.escalation.missed_at, state.timezone) : (state.next ? fmt(state.next.due, state.timezone) : "No schedule")],
    ["text_member", "Text you", schedule ? hoursLater(schedule.text_hours) : ""],
    ["call_member", "Call you", schedule ? hoursLater(schedule.call_hours, "after the miss") : ""],
    ["notify_contacts", "Trusted contacts, in order", state.contacts.map((c) => `${c.sort_order}. ${c.first_name} ${c.last_name}`).join(" · ") || "Add contacts first."],
    ["release_safety", "Release the safety page you prepared", "Only after the contact step, and only on Plus or Family."],
  ];
  return (
    <>
      <div className="page-head"><p className="eyebrow">If I miss</p><h1>You first. Then the people you named.</h1></div>
      <p className="muted">If a check-in is missed, SafeCircl texts you, then calls you, then notifies reachable contacts in order. In this demo, those steps are recorded in the demo inbox. Nothing is sent to a carrier.</p>
      <ol className="timeline">
        {steps.map(([key, title, detail]) => {
          const stateName = stepState(state.escalation, key);
          return (
            <li key={key} className={stateName}>
              <strong>{title}</strong>
              {state.escalation ? <span className="step-state">{stepStateLabel(stateName)}</span> : null}
              <br />{detail}
            </li>
          );
        })}
      </ol>
      {state.escalation ? <p className="hint">An escalation is open. {stepLabel(state.escalation.step)}</p> : null}
      {state.acknowledgements?.length ? <p>{state.acknowledgements.map((row) => `${row.first_name} is checking on you.`).join(" ")}</p> : null}
      {state.account.is_demo ? (
        <div className="btn-row">
          <button className="btn btn-primary" type="button" onClick={() => send("/api/demo/miss", {})}>Preview a missed check-in</button>
          <button className="btn btn-ghost" type="button" onClick={async () => { await send("/api/demo/advance", { hours: 5 }); note("Demo clock advanced. Check the inbox and safety page."); }}>Advance demo clock 5 hours</button>
        </div>
      ) : null}
    </>
  );
}

function Safety({ state, send, note }) {
  async function submit(event) {
    event.preventDefault();
    const form = event.target;
    const body = Object.fromEntries(new FormData(form).entries());
    const file = form.photo.files?.[0];
    if (file) {
      body.photoName = file.name;
      body.photoData = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.readAsDataURL(file);
      });
    }
    const result = await send("/api/safety", body);
    if (result.ok) note("Safety page saved. It stays private until a missed check-in releases it.");
  }
  const page = state.safety;
  return (
    <>
      <div className="page-head"><p className="eyebrow">Secure Safety Page</p><h1>Shared only if you miss a check-in.</h1></div>
      {!state.plan.safetyPages ? <p>Safety pages are included with Plus and Family.</p> : null}
      {page ? <p>Status: {page.released_at && !page.revoked_at ? "Released" : "Private"} {page.released_at ? <a href={withBase(`/safety/${page.share_token}`)}>Open released page</a> : null}</p> : null}
      <form className="card" onSubmit={submit}>
        <label className="fld"><span>Title</span><input name="title" defaultValue={page?.title || ""} required /></label>
        <label className="fld"><span>Event details</span><textarea name="eventDetails" defaultValue={page?.event_details || ""} /></label>
        <label className="fld"><span>Notes and instructions</span><textarea name="notes" defaultValue={page?.notes || ""} /></label>
        <label className="fld"><span>Meeting location</span><input name="meetingLocation" defaultValue={page?.meeting_location || ""} /></label>
        <label className="fld"><span>Vehicle</span><input name="vehicle" defaultValue={page?.vehicle || ""} /></label>
        <label className="fld"><span>Photo</span><input name="photo" type="file" accept="image/*" /></label>
        <div className="btn-row">
          <button className="btn btn-primary" type="submit">Save safety page</button>
          <button className="btn btn-ghost" type="button" onClick={() => send("/api/safety/revoke", {})}>Revoke link</button>
        </div>
      </form>
    </>
  );
}

function History({ state }) {
  return (
    <>
      <div className="page-head"><p className="eyebrow">History</p><h1>What SafeCircl recorded.</h1></div>
      {state.checkins.length ? state.checkins.map((row) => (
        <article className="item" key={row.id}><strong>{KIND_LABEL[row.kind] || row.kind}</strong><p className="muted">{fmt(row.created_at, state.timezone)} · {row.delivery_status === "simulated" ? "Recorded in the demo inbox" : titleCase(row.delivery_status)}{row.location_shared ? " · location attached" : ""}</p></article>
      )) : <div className="card"><p>No check-ins yet.</p></div>}
      <h2>Activity</h2>
      {state.activity.map((row) => <p key={row.id} className="muted">{fmt(row.created_at, state.timezone)} · {row.detail}</p>)}
    </>
  );
}

function Inbox({ state, send, note }) {
  async function inbound(event) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.target).entries());
    const result = await send("/api/demo/inbound", body);
    if (result.reply) note(result.reply);
  }
  return (
    <>
      <div className="page-head"><p className="eyebrow">Demo inbox</p><h1>Simulated messages.</h1><p className="muted">Nothing here was sent by SMS, phone, or email.</p></div>
      {state.messages.map((row) => (
        <article className="item" key={row.id}><strong>{channelLabel(row.channel)} · {row.recipient.includes("@") ? row.recipient : formatPhone(row.recipient)}</strong><p>{row.subject}</p><p className="muted">{row.body}</p></article>
      ))}
      {!state.messages.length ? <div className="card"><p>No simulated messages yet.</p></div> : null}
      {state.account.is_demo ? (
        <form className="card" onSubmit={inbound}>
          <h2>Simulate an inbound text</h2>
          <label className="fld"><span>From number</span><input name="phone" defaultValue={formatPhone(state.account.phone, state.account.phone_country)} /></label>
          <label className="fld"><span>Message</span><input name="body" placeholder="STOP or HELP" /></label>
          <button className="btn btn-primary" type="submit">Send demo reply</button>
        </form>
      ) : null}
    </>
  );
}

function Plans({ state, send, note }) {
  const [smsOptIn, setSms] = useState(false);
  async function buy(plan, period) {
    const result = await send("/api/plan/checkout", { plan, period, smsOptIn });
    if (result.ok) note("Demo checkout complete. No card was charged.");
  }
  return (
    <>
      <div className="page-head"><p className="eyebrow">Plan</p><h1>{state.plan.name}</h1></div>
      <p>Status: {state.account.cancel_at_period_end ? "Cancels at the end of the period" : "Active"}{state.account.plan_renews_at ? ` · Renews ${fmt(state.account.plan_renews_at, state.timezone)}` : ""}</p>
      <p className="muted">Plus is $5.99/month or $59.99/year. Family is $12.99/month or $129.99/year. Plans renew until you cancel. Checkout here is a demo.</p>
      <p className="fine">{state.memberDisclosure}</p>
      <label className="check-row plan-consent"><input type="checkbox" checked={smsOptIn} onChange={(e) => setSms(e.target.checked)} /><span>Optional: text me check-in reminders. Leave unchecked to buy with texts off. See <a href={withBase("/sms-terms")}>SMS Terms</a>.</span></label>
      <div className="btn-row">
        <button className="btn btn-primary" type="button" onClick={() => buy("plus", "monthly")}>Plus $5.99 monthly</button>
        <button className="btn btn-ghost" type="button" onClick={() => buy("plus", "yearly")}>Plus $59.99 yearly</button>
        <button className="btn btn-ghost" type="button" onClick={() => buy("family", "monthly")}>Family $12.99 monthly</button>
        <button className="btn btn-ghost" type="button" onClick={() => buy("family", "yearly")}>Family $129.99 yearly</button>
        <button className="btn btn-ghost" type="button" onClick={() => send("/api/plan/cancel", {})}>Cancel plan</button>
      </div>
      <p className="fine"><a href={withBase("/terms")}>Terms</a> · <a href={withBase("/privacy")}>Privacy Policy</a></p>
    </>
  );
}

function Family({ state, send, note }) {
  async function submit(event) {
    event.preventDefault();
    const email = new FormData(event.target).get("email");
    const result = await send("/api/family/invite", { email });
    if (result.ok) note("Family invitation recorded in the demo inbox.");
  }
  return (
    <>
      <div className="page-head"><p className="eyebrow">Family</p><h1>Each person keeps their own account.</h1></div>
      {state.account.plan !== "family" ? <div className="card"><p>Family status appears after you choose a Family plan. You can invite people once that plan is active.</p></div> : null}
      {state.familyStatus.map((member) => <article className="item" key={member.id}><strong>{member.name}</strong><p className="muted">{titleCase(member.role || "member")} · {PHASE_LABEL[member.phase] || titleCase(member.phase)}</p></article>)}
      {state.account.family_role === "owner" ? (
        <form className="card" onSubmit={submit}>
          <label className="fld"><span>Invite by email</span><input name="email" type="email" required /></label>
          <button className="btn btn-primary" type="submit">Send family invitation</button>
        </form>
      ) : null}
    </>
  );
}

function Settings({ state, send, note }) {
  const account = state.account;
  const [smsPanel, setSmsPanel] = useState(false);
  async function saveProfile(event) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.target).entries());
    const result = await send("/api/profile", body);
    if (result.ok) note("Profile saved.");
  }
  return (
    <>
      <div className="page-head"><p className="eyebrow">Settings</p><h1>Your account.</h1></div>
      <div className="btn-row" style={{ marginBottom: 16 }}>
        <button className="btn btn-ghost" type="button" onClick={() => send("/api/settings", { homeMode: account.home_mode === "simple" ? "standard" : "simple" })}>{account.home_mode === "simple" ? "Use Standard Mode" : "Use Simple Mode"}</button>
        <button className="btn btn-ghost" type="button" onClick={() => send("/api/settings", { locationEnabled: !account.location_enabled })}>{account.location_enabled ? "Turn location off" : "Allow location for one action at a time"}</button>
        <button className="btn btn-ghost" type="button" onClick={() => account.sms_opt_in ? send("/api/settings", { smsOptIn: false }) : setSmsPanel(true)}>{account.sms_opt_in ? "Turn texts off" : "Turn texts on"}</button>
      </div>
      {smsPanel && !account.sms_opt_in ? (
        <form className="card" style={{ marginBottom: 16 }} onSubmit={async (event) => {
          event.preventDefault();
          if (!event.target.smsAgree.checked) { note("Check the box only if you want texts."); return; }
          const result = await send("/api/settings", { smsOptIn: true });
          if (result.ok) { setSmsPanel(false); note("Text reminders are on. A demo confirmation is in the inbox."); }
        }}>
          <h2>Text reminders</h2>
          <p>{state.memberDisclosure}</p>
          <p className="fine"><a href={withBase("/privacy")}>Privacy Policy</a> · <a href={withBase("/terms")}>Terms</a> · <a href={withBase("/sms-terms")}>SMS Terms</a></p>
          <label className="check-row"><input name="smsAgree" type="checkbox" /><span>I agree to receive SafeCircl texts at {account.phone ? formatPhone(account.phone, account.phone_country) : "a number I add to my profile"}.</span></label>
          <div className="btn-row">
            <button className="btn btn-primary" type="submit">Agree to texts</button>
            <button className="btn btn-ghost" type="button" onClick={() => setSmsPanel(false)}>Cancel</button>
          </div>
        </form>
      ) : null}
      <form className="card" onSubmit={saveProfile}>
        <h2>Profile</h2>
        <div className="form-grid two">
          <label className="fld"><span>First name</span><input name="firstName" defaultValue={account.first_name} /></label>
          <label className="fld"><span>Last name</span><input name="lastName" defaultValue={account.last_name} /></label>
          <label className="fld"><span>Phone</span><input name="phone" defaultValue={formatPhone(account.phone, account.phone_country)} /></label>
          <label className="fld"><span>Address</span><input name="address" defaultValue={account.address} /></label>
          <label className="fld"><span>Address line 2</span><input name="address2" defaultValue={account.address2} /></label>
          <label className="fld"><span>City</span><input name="city" defaultValue={account.city} /></label>
          <label className="fld"><span>State or region</span><input name="region" defaultValue={account.region} /></label>
          <label className="fld"><span>Postal code</span><input name="postalCode" defaultValue={account.postal_code} /></label>
          <label className="fld"><span>Timezone</span>
            <select name="timezone" defaultValue={account.timezone}>
              {TIMEZONES.map((zone) => <option key={zone} value={zone}>{zone.replaceAll("_", " ")}</option>)}
            </select>
          </label>
          <label className="fld"><span>Travel timezone</span>
            <select name="travelTimezone" defaultValue={account.travel_timezone || ""}>
              <option value="">Same as home timezone</option>
              {TIMEZONES.map((zone) => <option key={zone} value={zone}>{zone.replaceAll("_", " ")}</option>)}
            </select>
          </label>
          <label className="fld"><span>Birth year</span><input name="birthYear" inputMode="numeric" defaultValue={account.birth_year || ""} /></label>
          <label className="fld"><span>Gender</span>
            <select name="gender" defaultValue={account.gender || ""}>
              <option value="">Prefer not to say</option>
              <option value="woman">Woman</option>
              <option value="man">Man</option>
              <option value="self">Prefer to self-describe</option>
            </select>
          </label>
          <label className="fld"><span>Self-description</span><input name="genderSelfDescribe" defaultValue={account.gender_self_describe} /></label>
        </div>
        <label className="fld"><span>Notes</span><textarea name="notes" defaultValue={account.notes} /></label>
        <button className="btn btn-primary" type="submit">Save profile</button>
      </form>
      <form className="card" style={{ marginTop: 16 }} onSubmit={async (event) => {
        event.preventDefault();
        const body = Object.fromEntries(new FormData(event.target).entries());
        const result = await send("/api/password", body);
        if (result.ok) note("Password changed.");
      }}>
        <h2>Change password</h2>
        <label className="fld"><span>Current password</span><input name="current" type="password" required /></label>
        <label className="fld"><span>New password</span><input name="password" type="password" required /></label>
        <label className="fld"><span>Confirm new password</span><input name="confirm" type="password" required /></label>
        <button className="btn btn-primary" type="submit">Change password</button>
      </form>
      <form className="card" style={{ marginTop: 16 }} onSubmit={async (event) => {
        event.preventDefault();
        const form = event.target;
        const result = await send("/api/settings", {
          notifyEmail: form.notifyEmail.checked,
          quietStart: form.quietStart.value,
          quietEnd: form.quietEnd.value,
        });
        if (result.ok) note("Notification settings saved.");
      }}>
        <h2>Reminders</h2>
        <label className="check-row"><input name="notifyEmail" type="checkbox" defaultChecked={account.notify_email} /><span>Email me missed check-in notices</span></label>
        <div className="form-grid two">
          <label className="fld"><span>Quiet hours start</span><input name="quietStart" type="time" defaultValue={account.quiet_start || ""} /></label>
          <label className="fld"><span>Quiet hours end</span><input name="quietEnd" type="time" defaultValue={account.quiet_end || ""} /></label>
        </div>
        <p className="fine">Quiet hours pause the routine check-in reminder. I’m OK, Help, and a missed check-in still go through.</p>
        <button className="btn btn-primary" type="submit">Save reminders</button>
      </form>
      <form className="card" style={{ marginTop: 16 }} onSubmit={async (event) => {
        event.preventDefault();
        const body = Object.fromEntries(new FormData(event.target).entries());
        const result = await send("/api/settings", body);
        if (result.ok) note("Message text saved.");
      }}>
        <h2>Missed check-in message</h2>
        <label className="fld"><span>Text, 160 characters max</span><textarea name="missedSms" maxLength={160} defaultValue={account.missed_sms || "SafeCircl: I missed a check-in. Please contact me directly. Reply STOP to opt out."} /></label>
        <button className="btn btn-primary" type="submit">Save message</button>
      </form>
      <div className="card" style={{ marginTop: 16 }}>
        <h2>Your data</h2>
        <div className="btn-row">
          <button className="btn btn-ghost" type="button" onClick={async () => {
            const result = await downloadExport();
            if (result.ok) note("Download started.");
            else note((result.errors || ["Could not download your data."]).join(" "));
          }}>Download my data</button>
          <button className="btn btn-ghost" type="button" onClick={async () => {
            if (!confirm("Delete this account and stop its check-ins?")) return;
            const result = await api("/api/account/delete", { method: "POST", body: "{}" });
            if (result.ok) location.href = withBase("/");
          }}>Delete account</button>
          <button className="btn btn-ghost" type="button" onClick={async () => {
            if (!confirm("Log out of SafeCircl?")) return;
            await api("/api/auth/logout", { method: "POST", body: "{}" });
            location.href = withBase("/app");
          }}>Log out</button>
        </div>
      </div>
      <p className="policy-links"><a href={withBase("/privacy")}>Privacy Policy</a> · <a href={withBase("/terms")}>Terms</a> · <a href={withBase("/sms-terms")}>SMS Terms</a></p>
    </>
  );
}

function Help() {
  return (
    <div className="prose">
      <p className="eyebrow">Help</p>
      <h1>SafeCircl help</h1>
      <p>Does this replace 911? No. In an emergency, call your local emergency number.</p>
      <p>Contacts do not need the app. They opt in on their own form before texts are sent.</p>
      <p><a href={withBase("/support")}>Support</a> · <a href={withBase("/faq")}>FAQ</a></p>
    </div>
  );
}
