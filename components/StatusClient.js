"use client";

import { useEffect, useState } from "react";
import { PHASE_LABEL, titleCase } from "../lib/format.js";

export default function StatusClient({ token }) {
  const [info, setInfo] = useState(null);
  const [message, setMessage] = useState("");

  async function load() {
    const data = await fetch(`/api/public/status/${token}`).then((r) => r.json());
    setInfo(data);
  }
  useEffect(() => { load(); }, [token]);

  async function ack() {
    const data = await fetch(`/api/public/status/${token}/ack`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).then((r) => r.json());
    setMessage(data.ok ? "Thanks. The other contacts can see that you are checking on them." : (data.errors || []).join(" "));
    load();
  }

  return (
    <main id="main" className="wrap" style={{ padding: "48px 20px" }}>
      <p className="eyebrow">Contact view</p>
      <h1>{info?.memberName ? `${info.memberName}` : "Check-in status"}</h1>
      {info?.ok ? (
        <div className="card">
          <p>Hello {info.contactName}. Current check-in status: {PHASE_LABEL[info.phase] || titleCase(info.phase)}.</p>
          <p>{info.escalationOpen ? "A missed check-in is open." : "No missed check-in is open."}</p>
          {info.acknowledgements?.length ? <p>Already checking: {info.acknowledgements.join(", ")}</p> : null}
          {info.escalationOpen ? <button className="btn btn-primary" type="button" onClick={ack}>I’m checking on them</button> : null}
          {message ? <p role="status">{message}</p> : null}
          <p className="disclaimer">{info.disclaimer}</p>
        </div>
      ) : <p>{info?.errors?.[0] || "Loading…"}</p>}
    </main>
  );
}
