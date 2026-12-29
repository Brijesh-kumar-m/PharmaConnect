import { notFound } from "next/navigation";
import { demoEnabled } from "../../lib/access";
export const dynamic = "force-dynamic";
export default function SandboxLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!demoEnabled) notFound();
  return children;
}
