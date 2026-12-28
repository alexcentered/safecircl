"use client";

import { Suspense, useEffect, useState } from "react";
import { api } from "../lib/api.js";
import { useResolvedToken } from "./TokenPage.js";

function SafetyBody() {
  const token = useResolvedToken();
  const [info, setInfo] = useState(null);
  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;
    (async () => {
      const data = await api(`/api/public/safety/${token}`);
      if (!cancelled) setInfo(data);
    })();
    return () => { cancelled = true; };
  }, [token]);

  if (!token) {
    return (
      <main id="main" className="wrap" style={{ padding: "48px 20px" }}>
        <p role="alert">This link is missing a token.</p>
      </main>
    );
  }

  return (
    <main id="main" className="wrap" style={{ padding: "48px 20px" }}>
      <p className="eyebrow">Secure Safety Page</p>
      {info?.ok ? (
        <article className="card">
          <h1>{info.title}</h1>
          <p>Prepared by {info.firstName}. This link opened because a check-in was missed.</p>
          <p>{info.eventDetails}</p>
          <p>{info.notes}</p>
          <p>{info.meetingLocation}</p>
          <p>{info.vehicle}</p>
          {info.photoData ? <img src={info.photoData} alt={info.photoName || "Safety page photo"} /> : null}
          <p className="disclaimer">{info.disclaimer}</p>
        </article>
      ) : <p>{info?.errors?.[0] || "Loading…"}</p>}
    </main>
  );
}

export default function SafetyClient() {
  return (
    <Suspense fallback={<main id="main" className="wrap" style={{ padding: "48px 20px" }}><p>Loading…</p></main>}>
      <SafetyBody />
    </Suspense>
  );
}
