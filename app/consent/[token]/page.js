import ConsentClient from "../../../components/ConsentClient";

export const metadata = { title: "Trusted contact consent · SafeCircl" };

export function generateStaticParams() {
  return [{ token: "-" }];
}

export default function ConsentPage() {
  return <ConsentClient />;
}
