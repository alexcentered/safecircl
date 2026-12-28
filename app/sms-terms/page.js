import SiteHeader from "../../components/SiteHeader";
import SiteFooter from "../../components/SiteFooter";
import { withBase } from "../../lib/base-path.js";

export const metadata = { title: "SMS Terms · SafeCircl" };

export default function SmsTermsPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="wrap prose" style={{ paddingTop: 48, paddingBottom: 64 }}>
        <p className="eyebrow">SMS Terms</p>
        <h1>SafeCircl text program</h1>
        <p className="fine">Draft dated December 28, 2026. This demo does not send real texts.</p>
        <p>SafeCircl texts are sent by KeysToMyWishes.com LLC for check-in reminders, I’m OK notices, missed-check-in alerts, and check-on-me requests. They are not marketing messages.</p>
        <h2>How to opt in</h2>
        <p>Members opt in with a separate unchecked box. A member adding a contact does not enroll that contact. Each contact opts in on their own form. Invitations go by email or a link the member shares, not by an unsolicited text.</p>
        <h2>Frequency and rates</h2>
        <p>Message frequency varies. Message and data rates may apply.</p>
        <h2>HELP and STOP</h2>
        <p>Reply HELP for help. Reply STOP, or STOPALL, UNSUBSCRIBE, CANCEL, END, or QUIT, to stop texts to that number. Consent is not a condition of purchase or of using the app.</p>
        <h2>Privacy</h2>
        <p>Mobile numbers and consent records are not sold or shared with third parties for marketing. See the <a href={withBase("/privacy")}>Privacy Policy</a>.</p>
        <h2>Support</h2>
        <p>information@safecircl.com · 747-774-0966</p>
      </main>
      <SiteFooter />
    </>
  );
}
