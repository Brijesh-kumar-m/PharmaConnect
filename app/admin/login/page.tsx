import { notFound } from "next/navigation";
import { configured } from "../../../lib/platform";
import { EmailForm } from "../../login/email";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Developer login | PharmaConnect",
  robots: { index: false, follow: false },
};
export default async function DeveloperLogin({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string; action?: string }>;
}) {
  if (!configured) notFound();
  const { reason, action } = await searchParams;
  return <EmailForm operator out={action === "out"} reason={reason} />;
}
