// Called only on the server. Empty configuration must never open a personal account to the public.
export function personalMode() {
  return process.env.PERSONAL_TEST_ONLY === "true";
}
export function permittedEmail(email: string) {
  if (!personalMode()) return true;
  const allowed = process.env.PERSONAL_TEST_EMAIL?.trim().toLowerCase();
  return !!allowed && email.trim().toLowerCase() === allowed;
}
export const demoEnabled =
  (process.env.DEMO_ONLY === "true" &&
    process.env.VERCEL_ENV !== "production") ||
  (process.env.NODE_ENV === "development" && !process.env.DEMO_ONLY);
