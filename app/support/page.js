import SiteHeader from "../../components/SiteHeader";
import SiteFooter from "../../components/SiteFooter";
import { withBase } from "../../lib/base-path.js";

export const metadata = { title: "Support · SafeCircl" };

export default function SupportPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="wrap prose" style={{ paddingTop: 48, paddingBottom: 64 }}>
        <p className="eyebrow">Support</p>
        <h1>Help with SafeCircl.</h1>
        <p>Email <a href="mailto:information@safecircl.com">information@safecircl.com</a> or call 747-774-0966. Reply HELP to a SafeCircl text for the same contact. Reply STOP to stop texts.</p>
        <p>This demo simulates messages, so a HELP reply is recorded here and no real text is sent.</p>
        <p className="disclaimer">If you are in danger, call your local emergency number. SafeCircl cannot dispatch emergency services.</p>
        <p className="policy-links"><a href={withBase("/privacy")}>Privacy Policy</a> · <a href={withBase("/terms")}>Terms</a> · <a href={withBase("/sms-terms")}>SMS Terms</a></p>
      </main>
      <SiteFooter />
    </>
  );
}
