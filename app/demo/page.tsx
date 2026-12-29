import WorkspaceApp from "../workspace-app";
export const metadata = {
  title: "PharmaConnect | Demo dashboard",
  robots: { index: false, follow: false },
};
export default function DemoDashboard() {
  return <WorkspaceApp demoOnly autoDemo />;
}
