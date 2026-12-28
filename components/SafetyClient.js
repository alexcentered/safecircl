"use client";

import { useEffect, useState } from "react";

export default function SafetyClient({ token }) {
  const [info, setInfo] = useState(null);
  useEffect(() => {
    fetch(`/api/public/safety/${token}`).then((r) => r.json()).then(setInfo);
  }, [token]);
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
