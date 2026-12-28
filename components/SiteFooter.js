import { withBase } from "../lib/base-path.js";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="cols">
          <div>
            <strong>SafeCircl</strong>
            <p>One tap says you are OK. If you do not check in, SafeCircl starts with you, then the people you named.</p>
          </div>
          <div>
            <h2>Product</h2>
            <a href={withBase("/how-it-works")}>How it works</a>
            <a href={withBase("/pricing")}>Pricing</a>
            <a href={withBase("/faq")}>FAQ</a>
            <a href={withBase("/app")}>Open the app</a>
          </div>
          <div>
            <h2>Policies</h2>
            <a href={withBase("/privacy")}>Privacy Policy</a>
            <a href={withBase("/terms")}>Terms</a>
            <a href={withBase("/sms-terms")}>SMS Terms</a>
            <a href={withBase("/support")}>Support</a>
          </div>
          <div>
            <h2>Contact</h2>
            <p>information@safecircl.com<br />747-774-0966</p>
          </div>
        </div>
        <p className="legal">
          <span>SafeCircl does not replace 911 or emergency services. In an emergency, call your local emergency number. SafeCircl is not a monitoring center.</span>
          <span>SafeCircl is operated by KeysToMyWishes.com LLC. This demo uses sample data. Messages, calls, and payments are simulated.</span>
        </p>
      </div>
    </footer>
  );
}
