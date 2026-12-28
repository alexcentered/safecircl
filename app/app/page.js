import { Suspense } from "react";
import AppClient from "../../components/AppClient";

export const metadata = { title: "SafeCircl app" };

export default function AppPage() {
  return (
    <Suspense fallback={<p className="wrap">Loading SafeCircl…</p>}>
      <AppClient />
    </Suspense>
  );
}
