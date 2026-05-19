import { NextResponse, type NextRequest } from "next/server";

import {
  AUTH_HINT_COOKIE,
  decodeRoleHint,
  type RoleHint,
} from "@/stores/auth-cookie";

// Agent-role URL prefixes that require an approved KYC. /kyc and /kyc/pending
// are deliberately excluded from this list — they're the resolution surfaces
// agents land on when their KYC isn't approved yet.
const APPROVED_ONLY_PREFIXES = [
  "/dashboard",
  "/deposit",
  "/transactions",
  "/profile",
];
const ADMIN_PREFIXES = [
  "/overview",
  "/agents",
  "/admins",
  "/kyc-queue",
  "/audit-log",
];

function isUnder(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

function redirect(request: NextRequest, to: string): NextResponse {
  return NextResponse.redirect(new URL(to, request.url));
}

function readHint(request: NextRequest): RoleHint | null {
  return decodeRoleHint(request.cookies.get(AUTH_HINT_COOKIE)?.value);
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hint = readHint(request);

  // Bucket the requested path. Each bucket has its own access rules so we
  // can keep the matching readable.
  const wantsApprovedOnly = isUnder(pathname, APPROVED_ONLY_PREFIXES);
  const wantsAdmin = isUnder(pathname, ADMIN_PREFIXES);
  const wantsKycWizard = pathname === "/kyc" || pathname.startsWith("/kyc/");
  const wantsKycPending = pathname.startsWith("/kyc/pending");

  // Unauthenticated requests on every protected surface get bounced to sign-in.
  if (!hint) {
    if (wantsApprovedOnly || wantsAdmin || wantsKycWizard) {
      return redirect(request, "/sign-in");
    }
    return NextResponse.next();
  }

  // Super-admins live in the admin route group; agents live in the agent
  // group. Wrong group → bounce to the canonical landing page.
  if (wantsAdmin && hint.role !== "super_admin") {
    return redirect(request, agentLanding(hint));
  }
  if (wantsApprovedOnly && hint.role === "super_admin") {
    return redirect(request, "/overview");
  }
  if (wantsKycWizard && hint.role === "super_admin") {
    return redirect(request, "/overview");
  }

  // KYC-gated rules for agents on the regular agent routes.
  if (wantsApprovedOnly && hint.role === "agent") {
    if (hint.kycStatus === "pending") {
      return redirect(request, "/kyc/pending");
    }
    if (hint.kycStatus === "rejected") {
      return redirect(request, "/kyc");
    }
    // approved → fall through
  }

  // /kyc/pending only makes sense for pending agents — approved agents bounce
  // to /dashboard, rejected agents bounce to /kyc.
  if (wantsKycPending && hint.role === "agent") {
    if (hint.kycStatus === "approved") return redirect(request, "/dashboard");
    if (hint.kycStatus === "rejected") return redirect(request, "/kyc");
  }

  // /kyc itself (the wizard) — approved agents have nothing to do here;
  // pending and rejected agents are allowed in (pending to edit a submission
  // they made, or for fresh agents to make their first one; rejected to
  // resubmit). The page itself decides whether to show the wizard or a
  // status summary based on whether a submission exists.
  if (
    wantsKycWizard &&
    !wantsKycPending &&
    hint.role === "agent" &&
    hint.kycStatus === "approved"
  ) {
    return redirect(request, "/dashboard");
  }

  return NextResponse.next();
}

// Where an agent should be given their current KYC status. Used when an
// agent hits an admin URL.
function agentLanding(hint: RoleHint): string {
  if (hint.role !== "agent") return "/sign-in";
  switch (hint.kycStatus) {
    case "approved":
      return "/dashboard";
    case "pending":
      return "/kyc/pending";
    case "rejected":
      return "/kyc";
  }
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/deposit/:path*",
    "/transactions/:path*",
    "/profile/:path*",
    "/overview/:path*",
    "/agents/:path*",
    "/admins/:path*",
    "/kyc-queue/:path*",
    "/audit-log/:path*",
    "/kyc/:path*",
  ],
};
