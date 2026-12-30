import Login from "../login/page";
export const dynamic = "force-dynamic";
export const metadata = { title: "Create account | PharmaConnect" };
export default function Signup() {
  return <Login searchParams={Promise.resolve({ action: "signup" })} />;
}
