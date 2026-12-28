import SiteHeader from "../../components/SiteHeader";
import SiteFooter from "../../components/SiteFooter";

export const metadata = { title: "How it works · SafeCircl" };

export default function HowPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="wrap" style={{ paddingTop: 48, paddingBottom: 64 }}>
        <p className="eyebrow">How it works</p>
        <h1>You first. Then the people you named.</h1>
        <div className="grid cols-3">
          <article className="card"><h2>1. Name your circle</h2><p className="muted">Add trusted contacts in the order they should be reached. They do not need the app. They do need to agree before SafeCircl texts them.</p></article>
          <article className="card"><h2>2. Set a check-in</h2><p className="muted">Schedule a recurring check-in, a one-time time, or a walk-home timer. Pause it when you are traveling or resting.</p></article>
          <article className="card"><h2>3. Tap I’m OK</h2><p className="muted">One tap records that you are safe. If you miss the check-in, SafeCircl reminds you, then calls you, then notifies reachable contacts.</p></article>
        </div>
        <section className="card safety-explainer">
          <h2>Secure Safety Pages</h2>
          <p className="muted">On Plus and Family, you can prepare notes, a meeting place, vehicle details, and a photo. The private link opens only after a missed check-in, and you can revoke it.</p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
