import { demoEnabled } from "../../lib/access";
import { Landing } from "../landing";
export const dynamic = "force-dynamic";
export const metadata = { title: "Compare plans | PharmaConnect" };
export default function Pricing() {
  return <Landing demoOnly={demoEnabled} library pricing />;
}
