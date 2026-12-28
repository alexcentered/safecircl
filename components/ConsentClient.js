"use client";

import { Suspense, useEffect, useState } from "react";
import { formatPhone } from "../lib/format.js";
import { api, withBase } from "../lib/api.js";
import { useResolvedToken } from "./TokenPage.js";

function ConsentBody() {
  const token = useResolvedToken();
  const [info, setInfo] = useState(null);
  const [sms, setSms] = useState(false);
  const [email, setEmail] = useState(false);
  const [done, setDone] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;
    (async () => {
      const data = await api(`/api/public/consent/${token}`);
      if (!cancelled) setInfo(data);
    })();
    return () => { cancelled = true; };
  }, [token]);

  async function submit(agree) {
    setError("");
    const data = await api(`/api/public/consent/${token}`, {
      method: "POST",
      body: JSON.stringify({ agree, smsConsent: sms, emailConsent: email }),
    });
    if (!data.ok) setError((data.errors || ["Could not save that choice."]).join(" "));
    else setDone(data.status);
  }

  if (!token) {
    return (
      <main id="main" className="wrap" style={{ padding: "48px 20px" }}>
        <p role="alert">This link is missing a token.</p>
      </main>
    );
  }

  return (
    <main id="main" className="wrap" style={{ padding: "48px 20px" }}>
      <p className="eyebrow">Trusted contact</p>
      <h1>Choose whether SafeCircl may contact you.</h1>
      {!info ? <p>Loading…</p> : null}
      {info && !info.ok ? <p role="alert">{info.errors?.[0]}</p> : null}
      {info?.ok && !done ? (
        <div className="card">
          <p>{info.memberName} asked {info.contactName} to be a trusted contact. Adding you did not sign you up for texts or email notices.</p>
          <p>{info.disclosure}</p>
          <p><a href={withBase("/privacy")}>Privacy Policy</a> · <a href={withBase("/terms")}>Terms</a> · <a href={withBase("/sms-terms")}>SMS Terms</a></p>
          <div className="auth-consents">
            {info.phone ? (
              <label className="check-row"><input type="checkbox" checked={sms} onChange={(e) => setSms(e.target.checked)} /><span>I agree to receive SafeCircl texts at {formatPhone(info.phone)}.</span></label>
            ) : null}
            {info.email ? (
              <label className="check-row"><input type="checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} /><span>I agree to receive SafeCircl email notices at {info.email}.</span></label>
            ) : null}
          </div>
          {error ? <p className="error" role="alert">{error}</p> : null}
          <div className="btn-row">
            <button className="btn btn-primary" type="button" disabled={!sms && !email} onClick={() => submit(true)}>{sms && email ? "Save my choices" : sms ? "Agree to texts" : email ? "Agree to email notices" : "Save my choices"}</button>
            <button className="btn btn-ghost" type="button" onClick={() => submit(false)}>Decline notices</button>
          </div>
          <p className="disclaimer">{info.disclaimer}</p>
        </div>
      ) : null}
      {done ? (
        <div className="card">
          <h2>{done === "opted_in" ? "You are opted in." : done === "email_agreed" ? "You agreed to email notices." : "You declined notices."}</h2>
          <p>{done === "opted_in" ? "A confirmation was recorded in the demo outbox. No real text was sent." : done === "email_agreed" ? "SafeCircl will not text this number unless you also agree to texts." : "SafeCircl will not send this contact check-in notices."}</p>
        </div>
      ) : null}
    </main>
  );
}

export default function ConsentClient() {
  return (
    <Suspense fallback={<main id="main" className="wrap" style={{ padding: "48px 20px" }}><p>Loading…</p></main>}>
      <ConsentBody />
    </Suspense>
  );
}
