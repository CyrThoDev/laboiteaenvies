import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import App from "@/components/App";

export const dynamic = "force-dynamic";

export default async function Home() {
  const s = await getSession();
  if (!s) redirect("/login");
  return <App />;
}
