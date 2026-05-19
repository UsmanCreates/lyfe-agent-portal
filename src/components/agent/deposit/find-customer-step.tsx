"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import dynamic from "next/dynamic";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "@/lib/toast";
import { z } from "zod";

import { InlineLoader } from "@/components/shared/loading-screen";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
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
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { lookupCustomer } from "@/lib/api/customers";
import { COUNTRY } from "@/lib/countries";
import { ApiError, type CustomerLookup } from "@/types";

const QrScanner = dynamic(() => import("./qr-scanner"), {
  ssr: false,
  loading: () => (
    <div className="rounded-lg border p-8">
      <InlineLoader message="Starting camera…" />
    </div>
  ),
});

const phoneSchema = z.object({
  digits: z
    .string()
    .regex(
      new RegExp(`^\\d{${COUNTRY.phoneLocalDigits}}$`),
      `Enter ${COUNTRY.phoneLocalDigits} digits`,
    ),
});
type PhoneValues = z.infer<typeof phoneSchema>;

// QR payload contract from the spec: a small JSON object with at least a
// `phone` field in international form. We deliberately parse strictly so a
// non-Lyfe QR (URL, vCard, ...) is rejected rather than misinterpreted.
function parseQrPayload(text: string): { phone: string } | null {
  try {
    const obj = JSON.parse(text) as Record<string, unknown>;
    if (
      obj &&
      typeof obj === "object" &&
      typeof obj.phone === "string" &&
      obj.phone.startsWith("+")
    ) {
      return { phone: obj.phone };
    }
  } catch {
    return null;
  }
  return null;
}

type LookupState =
  | { kind: "idle" }
  | { kind: "loading"; phone: string }
  | { kind: "found"; customer: CustomerLookup }
  | { kind: "error"; message: string };

interface Props {
  onCustomerConfirmed: (customer: CustomerLookup) => void;
}

export function FindCustomerStep({ onCustomerConfirmed }: Props) {
  const [state, setState] = useState<LookupState>({ kind: "idle" });

  async function doLookup(phone: string) {
    setState({ kind: "loading", phone });
    try {
      const customer = await lookupCustomer(phone);
      setState({ kind: "found", customer });
    } catch (err) {
      setState({
        kind: "error",
        message:
          err instanceof ApiError
            ? err.message
            : "Lookup failed. Try again.",
      });
    }
  }

  return (
    <div className="space-y-4">
      <Tabs defaultValue="phone">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="phone">Enter Phone</TabsTrigger>
          <TabsTrigger value="qr">Scan QR</TabsTrigger>
        </TabsList>
        <TabsContent value="phone" className="pt-4">
          <PhoneForm
            onSubmit={doLookup}
            disabled={state.kind === "loading"}
          />
        </TabsContent>
        <TabsContent value="qr" className="pt-4">
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Point your camera at the customer&apos;s QR code.
            </p>
            <QrScanner
              onScan={(text) => {
                const parsed = parseQrPayload(text);
                if (!parsed) {
                  toast.error(
                    "That QR isn't a valid Lyfe customer code.",
                  );
                  return;
                }
                void doLookup(parsed.phone);
              }}
            />
          </div>
        </TabsContent>
      </Tabs>

      {state.kind === "loading" && (
        <Card>
          <CardContent className="pt-6">
            <InlineLoader message={`Looking up ${state.phone}…`} />
          </CardContent>
        </Card>
      )}

      {state.kind === "error" && (
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-destructive">{state.message}</p>
          </CardContent>
        </Card>
      )}

      {state.kind === "found" && (
        <CustomerResultCard
          customer={state.customer}
          onConfirm={() => onCustomerConfirmed(state.customer)}
        />
      )}
    </div>
  );
}

function PhoneForm({
  onSubmit,
  disabled,
}: {
  onSubmit: (intlPhone: string) => void;
  disabled: boolean;
}) {
  const form = useForm<PhoneValues>({
    resolver: zodResolver(phoneSchema),
    defaultValues: { digits: "" },
  });

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(({ digits }) =>
          onSubmit(`${COUNTRY.phoneCountryCode}${digits}`),
        )}
        className="space-y-4"
        noValidate
      >
        <FormField
          control={form.control}
          name="digits"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Customer phone number</FormLabel>
              <FormControl>
                <div className="flex">
                  <span className="inline-flex items-center rounded-l-md border border-r-0 border-input bg-muted px-3 text-sm text-muted-foreground">
                    {COUNTRY.phoneCountryCode}
                  </span>
                  <Input
                    type="tel"
                    inputMode="numeric"
                    maxLength={COUNTRY.phoneLocalDigits}
                    autoComplete="off"
                    placeholder="7712345"
                    disabled={disabled}
                    className="rounded-l-none"
                    {...field}
                  />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" className="w-full" disabled={disabled}>
          {disabled ? "Looking up…" : "Continue"}
        </Button>
      </form>
    </Form>
  );
}

function CustomerResultCard({
  customer,
  onConfirm,
}: {
  customer: CustomerLookup;
  onConfirm: () => void;
}) {
  if (customer.walletStatus === "frozen") {
    return (
      <Card>
        <CardContent className="space-y-2 pt-6">
          <p className="text-xs text-muted-foreground">Customer</p>
          <p className="text-base font-medium">{customer.masked}</p>
          <p className="text-sm text-muted-foreground">
            {customer.maskedPhone}
          </p>
          <Separator className="my-3" />
          <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">
            <p className="font-medium text-destructive">
              This customer&apos;s wallet is frozen
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Ask them to contact Lyfe support before depositing.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }
  return (
    <Card>
      <CardContent className="space-y-1 pt-6">
        <p className="text-xs text-muted-foreground">Customer</p>
        <p className="text-base font-medium">{customer.masked}</p>
        <p className="text-sm text-muted-foreground">{customer.maskedPhone}</p>
      </CardContent>
      <CardFooter>
        <Button className="w-full" onClick={onConfirm}>
          Confirm this is the right customer
        </Button>
      </CardFooter>
    </Card>
  );
}
