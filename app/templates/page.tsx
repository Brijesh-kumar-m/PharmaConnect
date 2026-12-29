import { demoEnabled } from "../../lib/access";
import { Landing } from "../landing";
export const dynamic = "force-dynamic";
export const metadata = { title: "Website templates | PharmaConnect" };
export default function Templates() {
  return <Landing demoOnly={demoEnabled} library />;
}
