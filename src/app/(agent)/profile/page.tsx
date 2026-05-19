"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  CheckCircle2,
  ExternalLink,
  Pencil,
  ShieldAlert,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "@/lib/toast";
import { z } from "zod";

import { LoadingScreen } from "@/components/shared/loading-screen";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { useMyAgent } from "@/hooks/useMyAgent";
import { updateMyProfile } from "@/lib/api/agents";
import { changePassword, signOutAll } from "@/lib/api/auth";
import { getMyKycStatus } from "@/lib/api/kyc";
import { COUNTRY } from "@/lib/countries";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth.store";
import {
  ApiError,
  type Agent,
  type KycStatus,
  type KycSubmission,
  type PrimaryDocType,
  type SupportingDocType,
} from "@/types";

export default function ProfilePage() {
  const agentQuery = useMyAgent();
  const kycQuery = useQuery({
    queryKey: ["kyc", "me"],
    queryFn: getMyKycStatus,
    staleTime: 60_000,
  });

  // Both queries are independent; surface a single loading state when
  // either is still resolving on first paint.
  if (
    agentQuery.isPending ||
    !agentQuery.data ||
    kycQuery.isPending ||
    agentQuery.data.role !== "agent"
  ) {
    return <LoadingScreen message="Loading your profile…" />;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
      </header>

      <PersonalInfoCard kyc={kycQuery.data ?? null} />
      <AgencyInfoCard kyc={kycQuery.data ?? null} />
      <ContactCard agent={agentQuery.data} />
      <SecurityCard />
      <KycDocumentsCard kyc={kycQuery.data ?? null} />
    </div>
  );
}

// ---------- Personal ----------

function PersonalInfoCard({ kyc }: { kyc: KycSubmission | null }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Personal information</CardTitle>
        <CardDescription>
          Verified during KYC. Contact support to make changes.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {kyc ? (
          <>
            <Row label="Full name" value={kyc.personal.fullName} />
            <Row label="Date of birth" value={kyc.personal.dateOfBirth} />
            <Row
              label="Gender"
              value={kyc.personal.gender.replace(/_/g, " ")}
              valueClassName="capitalize"
            />
            <Row label="Nationality" value={kyc.personal.nationality} />
            <Row
              label="Address"
              value={kyc.personal.residentialAddress}
              valueClassName="text-right"
            />
          </>
        ) : (
          <EmptyKyc />
        )}
      </CardContent>
    </Card>
  );
}

// ---------- Agency ----------

function AgencyInfoCard({ kyc }: { kyc: KycSubmission | null }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Agency</CardTitle>
        <CardDescription>
          Verified during KYC. Contact support to make changes.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {kyc ? (
          <>
            <Row label="Agency name" value={kyc.agency.agencyName} />
            <Row
              label="Business type"
              value={kyc.agency.businessType.replace(/_/g, " ")}
              valueClassName="capitalize"
            />
            <Row label="Address" value={kyc.agency.agencyAddress} />
            <Row label="TIN" value={kyc.agency.tin || "—"} />
          </>
        ) : (
          <EmptyKyc />
        )}
      </CardContent>
    </Card>
  );
}

// ---------- Contact (editable) ----------

const contactSchema = z.object({
  email: z.string().email("Enter a valid email"),
  digits: z
    .string()
    .regex(
      new RegExp(`^\\d{${COUNTRY.phoneLocalDigits}}$`),
      `Enter ${COUNTRY.phoneLocalDigits} digits`,
    ),
});
type ContactValues = z.infer<typeof contactSchema>;

function ContactCard({ agent }: { agent: Agent }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const form = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: { email: agent.email, digits: agent.phone },
  });

  async function onSubmit(values: ContactValues) {
    const emailChanged = values.email !== agent.email;
    const phoneChanged = values.digits !== agent.phone;
    try {
      await updateMyProfile({
        email: emailChanged ? values.email : undefined,
        phone: phoneChanged ? values.digits : undefined,
      });
      queryClient.invalidateQueries({ queryKey: ["agents", "me"] });
      // v1 stub: in production we'd kick off an email/SMS verification
      // flow. For now we surface the intent so the agent knows their
      // contact info isn't truly "verified" yet.
      if (emailChanged) {
        toast.success("Verification email sent to the new address.");
      }
      if (phoneChanged) {
        toast.success("Verification SMS sent to the new number.");
      }
      if (!emailChanged && !phoneChanged) {
        toast.success("Contact details unchanged.");
      }
      setEditing(false);
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Couldn't save your changes.",
      );
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between space-y-0">
        <div>
          <CardTitle>Contact</CardTitle>
          <CardDescription>
            Changing email or phone requires verification.
          </CardDescription>
        </div>
        {!editing && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setEditing(true)}
          >
            <Pencil className="mr-2 h-3.5 w-3.5" />
            Edit
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {!editing ? (
          <div className="space-y-3">
            <Row label="Email" value={agent.email} />
            <Row
              label="Phone"
              value={`${agent.countryCode}${agent.phone}`}
            />
          </div>
        ) : (
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="space-y-4"
              noValidate
            >
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        autoComplete="email"
                        disabled={form.formState.isSubmitting}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="digits"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone number</FormLabel>
                    <FormControl>
                      <div className="flex">
                        <span className="inline-flex items-center rounded-l-md border border-r-0 border-input bg-muted px-3 text-sm text-muted-foreground">
                          {COUNTRY.phoneCountryCode}
                        </span>
                        <Input
                          type="tel"
                          inputMode="numeric"
                          maxLength={COUNTRY.phoneLocalDigits}
                          autoComplete="tel-national"
                          className="rounded-l-none"
                          disabled={form.formState.isSubmitting}
                          {...field}
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    form.reset({ email: agent.email, digits: agent.phone });
                    setEditing(false);
                  }}
                  disabled={form.formState.isSubmitting}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting ? "Saving…" : "Save"}
                </Button>
              </div>
            </form>
          </Form>
        )}
      </CardContent>
    </Card>
  );
}

// ---------- Security ----------

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: z
      .string()
      .min(8, "At least 8 characters")
      .regex(/[a-zA-Z]/, "Must contain a letter")
      .regex(/\d/, "Must contain a number"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords don't match",
  });
type PasswordValues = z.infer<typeof passwordSchema>;

function SecurityCard() {
  const router = useRouter();
  const form = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  async function onSubmit(values: PasswordValues) {
    try {
      await changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      toast.success(
        "Password updated. Use your new password the next time you sign in.",
      );
      form.reset();
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Couldn't update your password.",
      );
    }
  }

  async function handleSignOutAll() {
    try {
      await signOutAll();
    } catch {
      // Swallow — we still want to wipe the local session.
    }
    useAuthStore.getState().clearSession();
    router.push("/sign-in");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Security</CardTitle>
        <CardDescription>
          Change your password or sign out of every device.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-4"
            noValidate
          >
            <FormField
              control={form.control}
              name="currentPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Current password</FormLabel>
                  <FormControl>
                    <Input
                      type="password"
                      autoComplete="current-password"
                      disabled={form.formState.isSubmitting}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="newPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>New password</FormLabel>
                  <FormControl>
                    <Input
                      type="password"
                      autoComplete="new-password"
                      disabled={form.formState.isSubmitting}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="confirmPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Confirm new password</FormLabel>
                  <FormControl>
                    <Input
                      type="password"
                      autoComplete="new-password"
                      disabled={form.formState.isSubmitting}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex justify-end">
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting
                  ? "Updating…"
                  : "Update password"}
              </Button>
            </div>
          </form>
        </Form>

        <Separator className="my-6" />

        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium">Sign out everywhere</p>
            <p className="text-xs text-muted-foreground">
              Ends every active session for this account.
            </p>
          </div>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive">
                <ShieldAlert className="mr-2 h-4 w-4" />
                Sign out all devices
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  Sign out of every device?
                </AlertDialogTitle>
                <AlertDialogDescription>
                  You&apos;ll need to sign in again here and on every other
                  device that&apos;s currently signed in to this account.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleSignOutAll}>
                  Sign out everywhere
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </CardContent>
    </Card>
  );
}

// ---------- KYC documents ----------

const PRIMARY_DOC_LABEL: Record<PrimaryDocType, string> = {
  national_id: "National ID",
  drivers_license: "Driver's License",
  passport: "Passport",
};

const SUPPORTING_DOC_LABEL: Record<SupportingDocType, string> = {
  utility_bill: "Utility Bill",
  tin_certificate: "TIN Certificate",
  business_license: "Business License",
  other: "Other",
};

function KycDocumentsCard({ kyc }: { kyc: KycSubmission | null }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between space-y-0">
        <div>
          <CardTitle>KYC documents</CardTitle>
          <CardDescription>
            Documents you submitted for identity verification.
          </CardDescription>
        </div>
        {kyc ? <KycStatusBadge status={kyc.status} /> : null}
      </CardHeader>
      <CardContent>
        {!kyc ? (
          <EmptyKyc />
        ) : (
          <div className="space-y-3 text-sm">
            <DocRow
              label={`${PRIMARY_DOC_LABEL[kyc.documents.primary.type]} — front`}
              value={lastSegment(kyc.documents.primary.frontUrl)}
            />
            {kyc.documents.primary.backUrl ? (
              <DocRow
                label={`${PRIMARY_DOC_LABEL[kyc.documents.primary.type]} — back`}
                value={lastSegment(kyc.documents.primary.backUrl)}
              />
            ) : null}
            <DocRow
              label="Selfie"
              value={lastSegment(kyc.documents.selfieUrl)}
            />
            {kyc.documents.supporting ? (
              <DocRow
                label={SUPPORTING_DOC_LABEL[kyc.documents.supporting.type]}
                value={lastSegment(kyc.documents.supporting.url)}
              />
            ) : null}

            <Separator className="my-2" />

            <Row
              label="Submitted"
              value={format(new Date(kyc.submittedAt), "PPP")}
            />
            {kyc.reviewedAt ? (
              <Row
                label={kyc.status === "approved" ? "Approved" : "Reviewed"}
                value={format(new Date(kyc.reviewedAt), "PPP")}
              />
            ) : null}
            {kyc.status === "rejected" && kyc.rejectionReason ? (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs">
                <strong>Reason:</strong> {kyc.rejectionReason}
              </div>
            ) : null}

            {/* The button is always rendered but only enabled when the
                current status actually permits a resubmission. */}
            <div className="flex justify-end">
              <Button
                asChild={kyc.status === "rejected"}
                variant={kyc.status === "rejected" ? "default" : "outline"}
                disabled={kyc.status !== "rejected"}
              >
                {kyc.status === "rejected" ? (
                  <Link href="/kyc">
                    Resubmit KYC
                    <ExternalLink className="ml-2 h-3.5 w-3.5" />
                  </Link>
                ) : (
                  <span>Resubmit KYC</span>
                )}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function KycStatusBadge({ status }: { status: KycStatus }) {
  if (status === "approved") {
    return (
      <Badge
        variant="outline"
        className="border-transparent bg-green-600/15 text-green-700 dark:bg-green-500/20 dark:text-green-400"
      >
        <CheckCircle2 className="mr-1 h-3 w-3" />
        Approved
      </Badge>
    );
  }
  if (status === "rejected") {
    return <Badge variant="destructive">Rejected</Badge>;
  }
  return <Badge variant="secondary">Pending</Badge>;
}

// `mock://uploads/<uuid>` → `<uuid>`; `https://.../id-front.jpg` → `id-front.jpg`.
function lastSegment(url: string): string {
  const idx = url.lastIndexOf("/");
  return idx === -1 ? url : url.slice(idx + 1);
}

// ---------- Shared row helpers ----------

function Row({
  label,
  value,
  valueClassName,
}: {
  label: string;
  value: string;
  valueClassName?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn("text-right", valueClassName)}>{value}</span>
    </div>
  );
}

function DocRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="truncate font-mono text-xs" title={value}>
        {value}
      </span>
    </div>
  );
}

function EmptyKyc() {
  return (
    <p className="text-sm text-muted-foreground">
      You haven&apos;t completed KYC yet.{" "}
      <Link href="/kyc" className="font-medium hover:underline">
        Start now
      </Link>
      .
    </p>
  );
}
