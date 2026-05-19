"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarIcon, Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "@/lib/toast";
import { z } from "zod";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { LoadingScreen } from "@/components/shared/loading-screen";
import { getMyKycStatus } from "@/lib/api/kyc";
import { kycProvider } from "@/lib/adapters/kyc";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth.store";
import {
  ApiError,
  type BusinessType,
  type KycSubmission,
  type PrimaryDocType,
  type SupportingDocType,
} from "@/types";

// ---------- Constants ----------

const STEPS = ["personal", "agency", "documents", "review"] as const;
type StepKey = (typeof STEPS)[number];
const STEP_LABELS: Record<StepKey, string> = {
  personal: "Personal",
  agency: "Agency",
  documents: "Documents",
  review: "Review",
};

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ACCEPT_IMAGE = "image/*";
const ACCEPT_DOC = "image/*,application/pdf";

const PRIMARY_DOC_OPTIONS: Array<{ value: PrimaryDocType; label: string }> = [
  { value: "national_id", label: "National ID" },
  { value: "drivers_license", label: "Driver's License" },
  { value: "passport", label: "Passport" },
];

const SUPPORTING_DOC_OPTIONS: Array<{
  value: SupportingDocType;
  label: string;
}> = [
  { value: "utility_bill", label: "Utility Bill" },
  { value: "tin_certificate", label: "TIN Certificate" },
  { value: "business_license", label: "Business License" },
  { value: "other", label: "Other" },
];

const GENDER_OPTIONS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
  { value: "prefer_not_to_say", label: "Prefer not to say" },
] as const;

const NATIONALITY_OPTIONS = [
  { value: "GM", label: "Gambian" },
  { value: "SN", label: "Senegalese" },
  { value: "ML", label: "Malian" },
  { value: "GW", label: "Bissau-Guinean" },
  { value: "GN", label: "Guinean" },
  { value: "MR", label: "Mauritanian" },
  { value: "CV", label: "Cape Verdean" },
  { value: "OTHER", label: "Other" },
];

const BUSINESS_TYPE_OPTIONS: Array<{ value: BusinessType; label: string }> = [
  { value: "physical", label: "Physical storefront" },
  { value: "online", label: "Online only" },
  { value: "both", label: "Both physical and online" },
];

// ---------- Schemas ----------

const today = new Date();
const minBirthDate = new Date(
  today.getFullYear() - 18,
  today.getMonth(),
  today.getDate(),
);

const personalSchema = z.object({
  fullName: z.string().min(2, "Enter your full name"),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose your date of birth")
    .refine((iso) => new Date(iso) <= minBirthDate, "You must be 18 or older"),
  gender: z.enum(["male", "female", "other", "prefer_not_to_say"]),
  nationality: z.string().min(1, "Choose your nationality"),
  residentialAddress: z.string().min(5, "Enter your residential address"),
});

const agencySchema = z.object({
  agencyName: z.string().min(2, "Enter your agency name"),
  agencyAddress: z.string().min(5, "Enter your agency address"),
  businessType: z.enum(["physical", "online", "both"]),
  tin: z.string().optional(),
});

// Note: file fields are validated outside Zod because rendering File objects
// through react-hook-form is fussy and we already maintain file state at
// the page level. The page-level guard runs before allowing the step to advance.

const reviewSchema = z.object({
  consent: z
    .boolean()
    .refine((v) => v === true, "Please confirm before submitting"),
});

type PersonalValues = z.infer<typeof personalSchema>;
type AgencyValues = z.infer<typeof agencySchema>;
type ReviewValues = z.infer<typeof reviewSchema>;

// ---------- Page state shape ----------

interface DocumentState {
  primaryType: PrimaryDocType | null;
  primaryFront: File | null;
  primaryBack: File | null;
  selfie: File | null;
  supportingType: SupportingDocType | null;
  supporting: File | null;
}

const blankDocs: DocumentState = {
  primaryType: null,
  primaryFront: null,
  primaryBack: null,
  selfie: null,
  supportingType: null,
  supporting: null,
};

// ---------- Page ----------

export default function KycPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);

  // Load any existing submission so rejected agents see their previous
  // values and can edit them. Pending agents who somehow arrive here also
  // get a populated view.
  const [existing, setExisting] = useState<KycSubmission | null | "loading">(
    "loading",
  );
  useEffect(() => {
    let cancelled = false;
    getMyKycStatus()
      .then((res) => {
        if (!cancelled) setExisting(res);
      })
      .catch(() => {
        if (!cancelled) setExisting(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (existing === "loading" || !user || user.role !== "agent") {
    return <LoadingScreen message="Loading your KYC…" />;
  }

  return (
    <KycWizard
      key={existing?.id ?? "new"}
      defaultFullName={user.fullName}
      defaultAgencyName={user.agencyName}
      defaultAgencyAddress={user.agencyAddress}
      existing={existing}
      onSubmitted={() => router.push("/kyc/pending")}
    />
  );
}

function KycWizard({
  defaultFullName,
  defaultAgencyName,
  defaultAgencyAddress,
  existing,
  onSubmitted,
}: {
  defaultFullName: string;
  defaultAgencyName: string;
  defaultAgencyAddress: string;
  existing: KycSubmission | null;
  onSubmitted: () => void;
}) {
  const [step, setStep] = useState<StepKey>("personal");

  // Per-step state lives at the wizard level so going back/forward never
  // loses input. Files survive remounts because we keep the File object
  // references here, outside react-hook-form.
  const [personal, setPersonal] = useState<PersonalValues>(() => ({
    fullName: existing?.personal.fullName ?? defaultFullName,
    dateOfBirth: existing?.personal.dateOfBirth ?? "",
    gender:
      (existing?.personal.gender as PersonalValues["gender"] | undefined) ??
      "prefer_not_to_say",
    nationality: existing?.personal.nationality ?? "GM",
    residentialAddress: existing?.personal.residentialAddress ?? "",
  }));
  const [agency, setAgency] = useState<AgencyValues>(() => ({
    agencyName: existing?.agency.agencyName ?? defaultAgencyName,
    agencyAddress: existing?.agency.agencyAddress ?? defaultAgencyAddress,
    businessType:
      (existing?.agency.businessType as BusinessType | undefined) ?? "physical",
    tin: existing?.agency.tin ?? "",
  }));
  const [docs, setDocs] = useState<DocumentState>(blankDocs);
  const [submitting, setSubmitting] = useState(false);

  return (
    <div className="mx-auto max-w-3xl p-6 sm:p-8">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">
          Complete your KYC
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          You can only start transacting once we&apos;ve verified your identity and
          agency.
        </p>
        {existing?.status === "rejected" && existing.rejectionReason && (
          <div className="mt-4 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">
            <strong>Previous submission rejected:</strong>{" "}
            {existing.rejectionReason}
          </div>
        )}
      </header>

      <StepIndicator step={step} />

      <div className="mt-6">
        {step === "personal" && (
          <PersonalStep
            defaultValues={personal}
            onNext={(values) => {
              setPersonal(values);
              setStep("agency");
            }}
          />
        )}
        {step === "agency" && (
          <AgencyStep
            defaultValues={agency}
            onBack={() => setStep("personal")}
            onNext={(values) => {
              setAgency(values);
              setStep("documents");
            }}
          />
        )}
        {step === "documents" && (
          <DocumentsStep
            value={docs}
            onChange={setDocs}
            onBack={() => setStep("agency")}
            onNext={() => setStep("review")}
          />
        )}
        {step === "review" && (
          <ReviewStep
            personal={personal}
            agency={agency}
            docs={docs}
            submitting={submitting}
            onEditStep={setStep}
            onBack={() => setStep("documents")}
            onSubmit={async () => {
              if (!docs.primaryType || !docs.primaryFront || !docs.selfie) {
                toast.error("Required documents are missing.");
                setStep("documents");
                return;
              }
              setSubmitting(true);
              try {
                const result = await kycProvider.submit(
                  {
                    primary: {
                      type: docs.primaryType,
                      front: docs.primaryFront,
                      back: docs.primaryBack ?? undefined,
                    },
                    selfie: docs.selfie,
                    supporting:
                      docs.supportingType && docs.supporting
                        ? {
                            type: docs.supportingType,
                            file: docs.supporting,
                          }
                        : undefined,
                  },
                  { personal, agency },
                );
                // Mirror the new pending status into the auth store so the
                // cookie hint flips immediately — otherwise middleware would
                // still see "approved/rejected" until the next refresh.
                const current = useAuthStore.getState();
                if (current.user && current.user.role === "agent") {
                  current.setSession({
                    user: { ...current.user, kycStatus: result.status },
                    accessToken: current.accessToken ?? "",
                    refreshToken: current.refreshToken ?? "",
                  });
                }
                toast.success("Submitted. We'll review and get back to you.");
                onSubmitted();
              } catch (err) {
                toast.error(
                  err instanceof ApiError
                    ? err.message
                    : "Couldn't submit. Try again.",
                );
              } finally {
                setSubmitting(false);
              }
            }}
          />
        )}
      </div>
    </div>
  );
}

// ---------- Step indicator ----------

function StepIndicator({ step }: { step: StepKey }) {
  const activeIndex = STEPS.indexOf(step);
  return (
    <ol className="flex items-center gap-2 text-sm" aria-label="Progress">
      {STEPS.map((s, i) => {
        const done = i < activeIndex;
        const active = i === activeIndex;
        return (
          <li key={s} className="flex flex-1 items-center gap-2">
            <span
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs",
                done && "border-primary bg-primary text-primary-foreground",
                active && "border-primary text-primary",
                !done && !active && "border-muted text-muted-foreground",
              )}
              aria-current={active ? "step" : undefined}
            >
              {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
            </span>
            <span
              className={cn(
                "text-xs",
                active ? "font-medium" : "text-muted-foreground",
              )}
            >
              {STEP_LABELS[s]}
            </span>
            {i < STEPS.length - 1 && (
              <span className="ml-1 hidden h-px flex-1 bg-border sm:block" />
            )}
          </li>
        );
      })}
    </ol>
  );
}

// ---------- Step 1: Personal ----------

function PersonalStep({
  defaultValues,
  onNext,
}: {
  defaultValues: PersonalValues;
  onNext: (values: PersonalValues) => void;
}) {
  const form = useForm<PersonalValues>({
    resolver: zodResolver(personalSchema),
    defaultValues,
  });

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onNext)}
        className="space-y-4"
        noValidate
      >
        <FormField
          control={form.control}
          name="fullName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Full name</FormLabel>
              <FormControl>
                <Input autoComplete="name" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="dateOfBirth"
          render={({ field }) => (
            <FormItem className="flex flex-col">
              <FormLabel>Date of birth</FormLabel>
              <DobPicker value={field.value} onChange={field.onChange} />
              <FormDescription>You must be 18 or older.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="gender"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Gender</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select gender" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {GENDER_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="nationality"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nationality</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {NATIONALITY_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="residentialAddress"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Residential address</FormLabel>
              <FormControl>
                <Textarea rows={3} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex justify-end">
          <Button type="submit">Next</Button>
        </div>
      </form>
    </Form>
  );
}

function DobPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (iso: string) => void;
}) {
  // Year navigation in the calendar dropdown lets the user jump back to
  // their birth year quickly. Constrained to dates that make the user 18+.
  const selected = value ? new Date(value) : undefined;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn(
            "justify-start font-normal",
            !value && "text-muted-foreground",
          )}
        >
          <CalendarIcon className="mr-2 h-4 w-4" />
          {value ? value : "Pick a date"}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={selected}
          onSelect={(date) => {
            if (!date) return;
            const iso = date.toISOString().slice(0, 10);
            onChange(iso);
          }}
          defaultMonth={selected ?? minBirthDate}
          captionLayout="dropdown"
          disabled={(date) => date > minBirthDate}
        />
      </PopoverContent>
    </Popover>
  );
}

// ---------- Step 2: Agency ----------

function AgencyStep({
  defaultValues,
  onNext,
  onBack,
}: {
  defaultValues: AgencyValues;
  onNext: (values: AgencyValues) => void;
  onBack: () => void;
}) {
  const form = useForm<AgencyValues>({
    resolver: zodResolver(agencySchema),
    defaultValues,
  });

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onNext)}
        className="space-y-4"
        noValidate
      >
        <FormField
          control={form.control}
          name="agencyName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Agency name</FormLabel>
              <FormControl>
                <Input autoComplete="organization" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="agencyAddress"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Agency address</FormLabel>
              <FormControl>
                <Textarea rows={3} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="businessType"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Business type</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {BUSINESS_TYPE_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="tin"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Tax Identification Number (TIN)</FormLabel>
              <FormControl>
                <Input placeholder="Optional" {...field} />
              </FormControl>
              <FormDescription>
                Leave blank if your agency doesn&apos;t have one yet.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex justify-between">
          <Button type="button" variant="outline" onClick={onBack}>
            Back
          </Button>
          <Button type="submit">Next</Button>
        </div>
      </form>
    </Form>
  );
}

// ---------- Step 3: Documents ----------

function DocumentsStep({
  value,
  onChange,
  onBack,
  onNext,
}: {
  value: DocumentState;
  onChange: (next: DocumentState) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const [errors, setErrors] = useState<string[]>([]);
  const requiresBack =
    value.primaryType === "national_id" ||
    value.primaryType === "drivers_license";

  function patch(p: Partial<DocumentState>) {
    onChange({ ...value, ...p });
  }

  function validate(): string[] {
    const errs: string[] = [];
    if (!value.primaryType) errs.push("Choose a primary ID type.");
    if (!value.primaryFront) errs.push("Upload the front of your primary ID.");
    if (requiresBack && !value.primaryBack)
      errs.push("Upload the back of your primary ID.");
    if (!value.selfie) errs.push("Upload a selfie.");
    if (value.supportingType && !value.supporting)
      errs.push("Upload your supporting document or remove the type.");
    if (value.supporting && !value.supportingType)
      errs.push("Choose a supporting document type.");
    return errs;
  }

  function handleNext() {
    const errs = validate();
    setErrors(errs);
    if (errs.length === 0) onNext();
  }

  return (
    <div className="space-y-6">
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Primary ID document</legend>
        <RadioGroup
          value={value.primaryType ?? ""}
          onValueChange={(v) =>
            patch({
              primaryType: v as PrimaryDocType,
              // Clear the back upload when the type doesn't need one.
              primaryBack: v === "passport" ? null : value.primaryBack,
            })
          }
          className="flex flex-wrap gap-4"
        >
          {PRIMARY_DOC_OPTIONS.map((o) => (
            <label key={o.value} className="flex items-center gap-2 text-sm">
              <RadioGroupItem value={o.value} id={`primary-${o.value}`} />
              {o.label}
            </label>
          ))}
        </RadioGroup>
        <div className="grid gap-4 sm:grid-cols-2">
          <FileSlot
            label="Front of ID"
            accept={ACCEPT_IMAGE}
            file={value.primaryFront}
            onChange={(f) => patch({ primaryFront: f })}
            required
          />
          {requiresBack && (
            <FileSlot
              label="Back of ID"
              accept={ACCEPT_IMAGE}
              file={value.primaryBack}
              onChange={(f) => patch({ primaryBack: f })}
              required
            />
          )}
        </div>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Selfie</legend>
        <FileSlot
          label="A clear, well-lit photo of your face"
          accept={ACCEPT_IMAGE}
          file={value.selfie}
          onChange={(f) => patch({ selfie: f })}
          required
        />
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">
          Supporting document (optional)
        </legend>
        <RadioGroup
          value={value.supportingType ?? ""}
          onValueChange={(v) => patch({ supportingType: v as SupportingDocType })}
          className="flex flex-wrap gap-4"
        >
          {SUPPORTING_DOC_OPTIONS.map((o) => (
            <label key={o.value} className="flex items-center gap-2 text-sm">
              <RadioGroupItem value={o.value} id={`supp-${o.value}`} />
              {o.label}
            </label>
          ))}
        </RadioGroup>
        <FileSlot
          label="Upload supporting document"
          accept={ACCEPT_DOC}
          file={value.supporting}
          onChange={(f) => patch({ supporting: f })}
        />
      </fieldset>

      {errors.length > 0 && (
        <ul className="space-y-1 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}

      <div className="flex justify-between">
        <Button type="button" variant="outline" onClick={onBack}>
          Back
        </Button>
        <Button type="button" onClick={handleNext}>
          Review
        </Button>
      </div>
    </div>
  );
}

function FileSlot({
  label,
  accept,
  file,
  onChange,
  required,
}: {
  label: string;
  accept: string;
  file: File | null;
  onChange: (f: File | null) => void;
  required?: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const id = useMemo(
    () => `file-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    [label],
  );
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
        {required && <span className="ml-1 text-destructive">*</span>}
      </label>
      <Input
        id={id}
        type="file"
        accept={accept}
        onChange={(e) => {
          const f = e.target.files?.[0] ?? null;
          if (f && f.size > MAX_FILE_BYTES) {
            setError("File must be 5 MB or smaller.");
            onChange(null);
            return;
          }
          setError(null);
          onChange(f);
        }}
      />
      {file && (
        <p className="text-xs text-muted-foreground">
          {file.name} · {(file.size / 1024).toFixed(0)} KB
        </p>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

// ---------- Step 4: Review ----------

function ReviewStep({
  personal,
  agency,
  docs,
  submitting,
  onEditStep,
  onBack,
  onSubmit,
}: {
  personal: PersonalValues;
  agency: AgencyValues;
  docs: DocumentState;
  submitting: boolean;
  onEditStep: (step: StepKey) => void;
  onBack: () => void;
  onSubmit: () => void;
}) {
  const form = useForm<ReviewValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: { consent: false },
  });

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm">Personal</CardTitle>
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto p-0 text-xs"
            onClick={() => onEditStep("personal")}
          >
            Edit
          </Button>
        </CardHeader>
        <CardContent className="space-y-1 text-sm">
          <KvRow label="Full name" value={personal.fullName} />
          <KvRow label="Date of birth" value={personal.dateOfBirth} />
          <KvRow label="Gender" value={personal.gender.replace(/_/g, " ")} />
          <KvRow label="Nationality" value={personal.nationality} />
          <KvRow label="Address" value={personal.residentialAddress} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm">Agency</CardTitle>
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto p-0 text-xs"
            onClick={() => onEditStep("agency")}
          >
            Edit
          </Button>
        </CardHeader>
        <CardContent className="space-y-1 text-sm">
          <KvRow label="Agency" value={agency.agencyName} />
          <KvRow label="Address" value={agency.agencyAddress} />
          <KvRow
            label="Business type"
            value={agency.businessType.replace(/_/g, " ")}
          />
          <KvRow label="TIN" value={agency.tin || "—"} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm">Documents</CardTitle>
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto p-0 text-xs"
            onClick={() => onEditStep("documents")}
          >
            Edit
          </Button>
        </CardHeader>
        <CardContent className="space-y-1 text-sm">
          <KvRow
            label="Primary ID"
            value={
              docs.primaryType
                ? PRIMARY_DOC_OPTIONS.find((o) => o.value === docs.primaryType)
                    ?.label ?? docs.primaryType
                : "—"
            }
          />
          <KvRow
            label="Front"
            value={docs.primaryFront ? docs.primaryFront.name : "—"}
          />
          <KvRow
            label="Back"
            value={docs.primaryBack ? docs.primaryBack.name : "—"}
          />
          <KvRow
            label="Selfie"
            value={docs.selfie ? docs.selfie.name : "—"}
          />
          {docs.supporting && (
            <KvRow
              label={
                SUPPORTING_DOC_OPTIONS.find(
                  (o) => o.value === docs.supportingType,
                )?.label ?? "Supporting"
              }
              value={docs.supporting.name}
            />
          )}
        </CardContent>
      </Card>

      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="space-y-4"
          noValidate
        >
          <FormField
            control={form.control}
            name="consent"
            render={({ field }) => (
              <FormItem className="flex items-start gap-3 rounded-md border p-3">
                <FormControl>
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={submitting}
                  />
                </FormControl>
                <div className="space-y-1">
                  <FormLabel className="font-normal">
                    I confirm all information is accurate and I consent to
                    verification.
                  </FormLabel>
                  <FormMessage />
                </div>
              </FormItem>
            )}
          />
          <div className="flex items-center justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={onBack}
              disabled={submitting}
            >
              Back
            </Button>
            <div className="flex items-center gap-3">
              <Badge variant="secondary">Pending review</Badge>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Submitting…" : "Submit for review"}
              </Button>
            </div>
          </div>
        </form>
      </Form>
    </div>
  );
}

function KvRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right">{value}</span>
    </div>
  );
}
