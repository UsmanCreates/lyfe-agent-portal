import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { AUTH_HINT_COOKIE, decodeRoleHint } from "@/stores/auth-cookie";

// The root URL is just an entry point — there's no public landing page.
// Bounce signed-in users into their workspace, everyone else to sign-in.
// Reads the same role-hint cookie that src/middleware.ts protects routes
// with, so the decision is consistent across the app.
export default function Home() {
  const hint = decodeRoleHint(cookies().get(AUTH_HINT_COOKIE)?.value);
  if (!hint) redirect("/sign-in");
  if (hint.role === "super_admin") redirect("/overview");
  if (hint.role === "agent") {
    if (hint.kycStatus === "approved") redirect("/dashboard");
    if (hint.kycStatus === "pending") redirect("/kyc/pending");
    redirect("/kyc"); // rejected → wizard with existing submission
  }
  redirect("/sign-in");
}
