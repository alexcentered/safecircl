import SafetyClient from "../../../components/SafetyClient";

export default async function SafetyPage({ params }) {
  const { token } = await params;
  return <SafetyClient token={token} />;
}
