import SiteHeader from "../components/SiteHeader";
import SiteFooter from "../components/SiteFooter";
import { withBase, IS_STATIC_PREVIEW } from "../lib/base-path.js";

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <section className="hero">
          <div className="wrap">
            <div>
              <p className="eyebrow">Personal safety check-ins</p>
              <h1>Check in. <span className="accent">If you don’t, we start with you.</span></h1>
              <p className="lead">One tap says you are OK. A missed check-in texts you, then calls you, then the trusted contacts you put in order. No constant tracking. Only intentional messages.</p>
              <div className="btn-row">
                <a className="btn btn-primary" href={withBase("/app?demo=1")}>Explore the demo</a>
                <a className="btn btn-ghost" href={withBase("/how-it-works")}>How it works</a>
              </div>
              <p className="fine">
                {IS_STATIC_PREVIEW
                  ? "Browser preview on GitHub Pages. Data stays in your browser. Demo messages, calls, and payments are simulated."
                  : "Demo messages, calls, and payments are simulated. Nothing is sent to a carrier or charged."}
              </p>
            </div>
            <div className="device" aria-hidden="true">
              <div className="speaker" />
              <div className="phone-screen">
                <p className="eyebrow">Keep in touch</p>
                <h2>I’m OK.</h2>
                <p className="muted">One tap tells your circle you are OK.</p>
                <p>Next due · Sun, 9:00 PM</p>
                <p>Streak · 4</p>
                <div className="checkin-btn" style={{ display: "grid", placeItems: "center", margin: "12px auto" }}>Check in</div>
              </div>
            </div>
          </div>
        </section>
        <section className="alt">
          <div className="wrap grid cols-3">
            <article className="card"><h2>Your circle</h2><p className="muted">Add up to 6 people on Plus or Family. Each person opts in for themselves before any text is sent.</p></article>
            <article className="card"><h2>GPS only when you choose</h2><p className="muted">Location stays off until you attach it to I’m OK, a check-in, or Help. SafeCircl does not follow you around.</p></article>
            <article className="card"><h2>Two modes</h2><p className="muted">Standard shows the full dashboard. Simple Mode keeps three large actions: I’m OK, Check in, and Help.</p></article>
          </div>
        </section>
        <section>
          <div className="wrap">
            <p className="eyebrow">If you miss a check-in</p>
            <h2>You first. Then the people you named.</h2>
            <div className="grid cols-3">
              <article className="card"><h3>1. We remind you</h3><p className="muted">SafeCircl texts you, then calls you, before anyone else is contacted.</p></article>
              <article className="card"><h3>2. Your circle, in order</h3><p className="muted">Reachable contacts hear from SafeCircl only after you have had a chance to answer.</p></article>
              <article className="card"><h3>3. Safety page, if you prepared one</h3><p className="muted">On Plus and Family, a private page opens only after a missed check-in. You can revoke the link.</p></article>
            </div>
            <p style={{ marginTop: 24 }}><a className="btn btn-ghost" href={withBase("/pricing")}>See founding member pricing</a></p>
          </div>
        </section>
        <section className="alt">
          <div className="wrap">
            <p className="disclaimer">SafeCircl does not replace 911 or emergency services. In an emergency, call your local emergency number. SafeCircl is not a monitoring center.</p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
