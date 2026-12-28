import StatusClient from "../../../components/StatusClient";

export const metadata = { title: "Check-in status · SafeCircl" };

export function generateStaticParams() {
  return [{ token: "-" }];
}

export default function StatusPage() {
  return <StatusClient />;
}
