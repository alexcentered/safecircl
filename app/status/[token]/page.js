import StatusClient from "../../../components/StatusClient";

export default async function StatusPage({ params }) {
  const { token } = await params;
  return <StatusClient token={token} />;
}
