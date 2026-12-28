import SiteHeader from "../../components/SiteHeader";
import SiteFooter from "../../components/SiteFooter";

export const metadata = { title: "FAQ · SafeCircl" };

const FAQ = [
  ["What is a check-in?", "You pick when SafeCircl should hear from you. One tap says you are OK. A scheduled check-in is the appointment. I’m OK can be sent any time."],
  ["What if I miss a check-in?", "SafeCircl reminds you first. If you still do not respond, it texts you, calls you, then notifies trusted contacts who can be reached. In this demo, those steps are recorded in the demo inbox."],
  ["Do contacts need the app?", "No. They use a private link. Texts and email notices go only to a contact who agreed on their own form."],
  ["Does SafeCircl track my location?", "No. Location is off by default. You can attach it to one I’m OK, check-in, or Help action."],
  ["Does this replace 911?", "No. In an emergency, call your local emergency number. SafeCircl is not a monitoring center and does not dispatch help."],
  ["Can I use it without texts?", "Yes. The app, plans, and email notices work with SMS turned off."],
  ["What about the GitHub Pages preview?", "The public Pages build keeps your data in this browser only. Check-ins and missed-check-in steps only run while the page is open. Do not enter a real password or real personal details."],
];

export default function FaqPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="wrap" style={{ paddingTop: 48, paddingBottom: 64 }}>
        <p className="eyebrow">FAQ</p>
        <h1>Questions, answered.</h1>
        <div className="faq">
          {FAQ.map(([q, a]) => (
            <details key={q}><summary>{q}</summary><div className="a"><p>{a}</p></div></details>
          ))}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
