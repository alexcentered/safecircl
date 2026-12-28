import SafetyClient from "../../../components/SafetyClient";

export const metadata = { title: "Safety page · SafeCircl" };

export function generateStaticParams() {
  return [{ token: "-" }];
}

export default function SafetyPage() {
  return <SafetyClient />;
}
