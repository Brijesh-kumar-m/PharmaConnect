import { paymentSetup } from "../../lib/razorpay";
import { notFound, redirect } from "next/navigation";
import { configured, identify } from "../../lib/platform";
import { personalMode } from "../../lib/access";
import Console from "./console";
import "./console.css";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Developer console | PharmaConnect",
  robots: { index: false, follow: false },
};
export default async function Admin() {
  if (!configured) notFound();
  const user = await identify(true);
  if (!user) redirect("/admin/login");
  if (!user.admin) notFound();
  return <Console payments={paymentSetup()} testing={personalMode()} />;
}
