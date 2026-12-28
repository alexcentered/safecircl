import SiteHeader from "../../components/SiteHeader";
import SiteFooter from "../../components/SiteFooter";

export const metadata = { title: "Privacy Policy · SafeCircl" };

export default function PrivacyPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="wrap prose" style={{ paddingTop: 48, paddingBottom: 64 }}>
        <p className="eyebrow">Privacy Policy</p>
        <h1>SafeCircl Privacy Policy</h1>
        <p className="fine">Draft dated December 28, 2026. This is not legal advice.</p>
        <p>SafeCircl is operated by KeysToMyWishes.com LLC. This policy describes the SafeCircl check-in service.</p>
        <h2>What we collect</h2>
        <p>Account details you enter, trusted-contact names and contact details, check-in history, optional location attached to a specific action, safety-page notes and photos you add, consent records, and plan status. This demo keeps the sample account and the details you enter. It does not send texts to a carrier. The GitHub Pages browser preview stores that data only in your browser; it is not uploaded to SafeCircl servers.</p>
        <h2>How we use it</h2>
        <p>To run check-ins, reminders, missed-check-in notices, support, security, and the plan you choose. Location is used only when you attach it to I’m OK, Check in, or Help.</p>
        <h2>Texts</h2>
        <p>Mobile numbers and text consent are used only to operate the SafeCircl message program. They are not sold or shared with third parties or affiliates for their marketing.</p>
        <h2>Sale and sharing</h2>
        <p>We do not sell personal information. We do not share it for cross-context advertising. We do not use third-party advertising trackers on this site.</p>
        <h2>Sensitive information</h2>
        <p>Precise location and account credentials are sensitive. Location is off unless you turn it on for an action. We use it only to provide that feature.</p>
        <h2>Your choices</h2>
        <p>You can download your data, correct your profile, turn texts off, and delete your account in the app. Contacts can decline texts or ask to be removed. California residents may request access, correction, deletion, and to know what is collected.</p>
        <h2>Retention and deletion</h2>
        <p>Deleting an account stops scheduled messages and removes the account profile and contacts from active use. Demo data can be discarded by deleting the demo account.</p>
        <h2>Children</h2>
        <p>SafeCircl is not directed to children under 13.</p>
        <h2>Where the service is offered</h2>
        <p>SafeCircl is offered for use in the United States.</p>
        <h2>Contact</h2>
        <p>information@safecircl.com · 747-774-0966</p>
      </main>
      <SiteFooter />
    </>
  );
}
