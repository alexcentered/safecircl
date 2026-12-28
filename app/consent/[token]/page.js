import ConsentClient from "../../../components/ConsentClient";

export const metadata = { title: "Trusted contact consent · SafeCircl" };

export default async function ConsentPage({ params }) {
  const { token } = await params;
  return <ConsentClient token={token} />;
}
