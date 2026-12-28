import { Suspense } from "react";
import AppClient from "../../components/AppClient";
import { IS_STATIC_PREVIEW } from "../../lib/base-path.js";

export const metadata = { title: "SafeCircl app" };

function AppLoading() {
  return (
    <main id="main" className="gate">
      <div className="card auth-card">
        <p className="eyebrow">SafeCircl</p>
        <h1>Loading…</h1>
        <p className="muted" role="status">
          {IS_STATIC_PREVIEW
            ? "Preparing the browser preview. The first open can take several seconds on a phone."
            : "Loading SafeCircl…"}
        </p>
        <div className="boot-progress" aria-hidden="true"><span /></div>
      </div>
    </main>
  );
}

export default function AppPage() {
  return (
    <Suspense fallback={<AppLoading />}>
      <AppClient />
    </Suspense>
  );
}
