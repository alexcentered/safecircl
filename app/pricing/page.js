import SiteHeader from "../../components/SiteHeader";
import SiteFooter from "../../components/SiteFooter";
import { withBase } from "../../lib/base-path.js";

export const metadata = { title: "Pricing · SafeCircl" };

export default function PricingPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="wrap" style={{ paddingTop: 48, paddingBottom: 64 }}>
        <p className="eyebrow">Founding member pricing</p>
        <h1>Start free. Upgrade when you want more of the circle.</h1>
        <p className="lead pricing-lead">Founding member prices. Free includes one scheduled check-in and one trusted contact. Plus and Family include up to 6 trusted contacts. Checkout in this demo does not charge a card. Text reminders are optional.</p>
        <div className="price-grid">
          <article className="price">
            <h2>Free</h2>
            <p className="amount">$0</p>
            <ul className="check">
              <li>1 scheduled check-in</li>
              <li>1 trusted contact</li>
              <li>I’m OK notifications</li>
              <li>Standard and Simple modes</li>
            </ul>
            <a className="btn btn-ghost" href={withBase("/app?start=signup")}>Start free</a>
          </article>
          <article className="price featured">
            <span className="tag">Popular</span>
            <h2>Plus</h2>
            <p className="amount">$5.99 <small>/ month</small></p>
            <p className="muted">or $59.99 / year</p>
            <ul className="check">
              <li>Unlimited check-ins</li>
              <li>Up to 6 trusted contacts</li>
              <li>Secure Safety Pages and photos</li>
            </ul>
            <a className="btn btn-primary" href={withBase("/app?start=signup")}>Choose Plus</a>
          </article>
          <article className="price">
            <h2>Family</h2>
            <p className="amount">$12.99 <small>/ month</small></p>
            <p className="muted">or $129.99 / year</p>
            <ul className="check">
              <li>Everything in Plus</li>
              <li>Up to 6 individual accounts</li>
              <li>Each person keeps their own circle</li>
            </ul>
            <a className="btn btn-ghost" href={withBase("/app?start=signup")}>Choose Family</a>
          </article>
        </div>
        <p className="fine pricing-note">Paid plans renew until you cancel. You can cancel from Plan in the app. This demo does not take payment.</p>
      </main>
      <SiteFooter />
    </>
  );
}
