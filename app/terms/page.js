import SiteHeader from "../../components/SiteHeader";
import SiteFooter from "../../components/SiteFooter";
import { withBase } from "../../lib/base-path.js";

export const metadata = { title: "Terms · SafeCircl" };

export default function TermsPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="wrap prose" style={{ paddingTop: 48, paddingBottom: 64 }}>
        <p className="eyebrow">Terms</p>
        <h1>SafeCircl Terms</h1>
        <p className="fine">Draft dated December 28, 2026. This is not legal advice.</p>
        <h2>The service</h2>
        <p>SafeCircl lets you check in and ask trusted contacts to be notified if you miss a check-in. KeysToMyWishes.com LLC operates the service.</p>
        <h2>Not an emergency service</h2>
        <p>SafeCircl does not replace 911 or emergency services. In an emergency, call your local emergency number. SafeCircl is not a monitoring center and does not promise that anyone was reached unless delivery is confirmed.</p>
        <h2>Texts</h2>
        <p>Text messages are optional. See the <a href={withBase("/sms-terms")}>SMS Terms</a>. You can use SafeCircl without agreeing to texts.</p>
        <h2>Plans</h2>
        <p>Free, Plus, and Family are described on the Pricing page. Paid plans renew until cancelled. The price, billing period, and renewal terms are shown before checkout. In this demo, checkout is simulated and no charge is made. Cancel from Plan in the app.</p>
        <h2>Acceptable use</h2>
        <p>Do not use SafeCircl to harass anyone, to add a contact who has not agreed to be contacted, or to interfere with the service.</p>
        <h2>Limitation</h2>
        <p>The service is provided as a communication aid. It can fail if a phone is off, a contact does not answer, or a message is not delivered. To the extent the law allows, KeysToMyWishes.com LLC is not liable for a missed message or for harm that emergency services, not this app, are meant to address.</p>
      </main>
      <SiteFooter />
    </>
  );
}
