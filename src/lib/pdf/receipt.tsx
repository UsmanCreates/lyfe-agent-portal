import {
  Document,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";

import { formatGmd, formatIndicative } from "@/lib/currency/format";
import type {
  Agent,
  Currency,
  CustomerLookup,
  Transaction,
} from "@/types";

// All measurements are in points (1 pt = 1/72 inch). A4 = 595 x 842.
// Slate-700-ish palette so the receipt looks at home next to the rest of
// the app without depending on Tailwind's runtime CSS variables (PDFs are
// rendered totally separately).
const colors = {
  text: "#0f172a",
  muted: "#64748b",
  border: "#e2e8f0",
  accent: "#0f172a",
  success: "#15803d",
  successBg: "#dcfce7",
};

const styles = StyleSheet.create({
  page: {
    padding: 32,
    fontSize: 10,
    color: colors.text,
    fontFamily: "Helvetica",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  logo: { width: 40, height: 40 },
  title: { fontSize: 16, fontWeight: 700 },
  subtitle: { fontSize: 10, color: colors.muted, marginTop: 2 },

  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    fontSize: 9,
  },
  statusSuccess: {
    backgroundColor: colors.successBg,
    color: colors.success,
  },

  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  metaLabel: { color: colors.muted },
  metaValue: { fontWeight: 700 },

  sectionTitle: {
    fontSize: 11,
    fontWeight: 700,
    marginTop: 16,
    marginBottom: 6,
  },

  twoCol: {
    flexDirection: "row",
    gap: 16,
    marginTop: 4,
  },
  col: { flex: 1 },

  amountBlock: {
    marginTop: 18,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 6,
    backgroundColor: "#f8fafc",
  },
  amountLabel: { color: colors.muted, fontSize: 9 },
  amountValue: { fontSize: 28, fontWeight: 700, marginTop: 4 },
  amountSub: { fontSize: 9, color: colors.muted, marginTop: 6 },

  footer: {
    position: "absolute",
    bottom: 24,
    left: 32,
    right: 32,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    fontSize: 8,
    color: colors.muted,
    flexDirection: "row",
    justifyContent: "space-between",
  },
});

interface ReceiptProps {
  transaction: Transaction;
  agent: Agent;
  customer: CustomerLookup;
  rates: Partial<Record<Currency, number>>;
  // Where this PDF was generated from. In production the URL would point at
  // a real verification page; for now it's a placeholder under /verify/<ref>.
  baseUrl?: string;
  supportEmail?: string;
}

export function ReceiptDocument({
  transaction,
  agent,
  customer,
  rates,
  baseUrl = "https://lyfe.gm",
  supportEmail = "support@lyfe.gm",
}: ReceiptProps) {
  const generatedAt = new Date().toISOString();
  const verifyUrl = `${baseUrl}/verify/${transaction.referenceNumber}`;
  const indicative = formatIndicative(transaction.amount, rates);

  return (
    <Document
      title={`Lyfe receipt ${transaction.referenceNumber}`}
      author="Lyfe"
    >
      <Page size="A4" style={styles.page}>
        {/* Header — logo, title, status badge */}
        <View style={styles.header}>
          <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- @react-pdf's
                Image isn't an HTML <img>; PDFs don't use the alt attribute. */}
            <Image src="/lyfe-logo.png" style={styles.logo} />
            <View>
              <Text style={styles.title}>Cash Deposit Receipt</Text>
              <Text style={styles.subtitle}>{transaction.referenceNumber}</Text>
            </View>
          </View>
          <Text style={[styles.statusBadge, styles.statusSuccess]}>
            {transaction.status.toUpperCase()}
          </Text>
        </View>

        {/* Reference + when */}
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Reference</Text>
          <Text style={styles.metaValue}>{transaction.referenceNumber}</Text>
        </View>
        <View style={styles.metaRow}>
          {/* Times are stamped in UTC. The Gambia is on GMT year-round
              (no DST), so UTC and local time match — we say "GMT" to read
              naturally for Gambian agents. */}
          <Text style={styles.metaLabel}>Date / time (GMT)</Text>
          <Text style={styles.metaValue}>
            {formatUtc(transaction.createdAt)}
          </Text>
        </View>
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Type</Text>
          <Text style={styles.metaValue}>
            {labelForType(transaction.type)}
          </Text>
        </View>

        {/* Amount, indicative */}
        <View style={styles.amountBlock}>
          <Text style={styles.amountLabel}>Amount deposited</Text>
          <Text style={styles.amountValue}>
            {formatGmd(transaction.amount)}
          </Text>
          {indicative ? (
            <Text style={styles.amountSub}>{indicative}</Text>
          ) : null}
        </View>

        {/* Agent + customer side-by-side */}
        <View style={styles.twoCol}>
          <View style={styles.col}>
            <Text style={styles.sectionTitle}>Agent</Text>
            <Text>{agent.fullName}</Text>
            <Text style={{ color: colors.muted, fontSize: 9 }}>
              {agent.id}
            </Text>
            <Text style={{ marginTop: 4 }}>{agent.agencyName}</Text>
            {agent.agencyAddress ? (
              <Text style={{ color: colors.muted, fontSize: 9 }}>
                {agent.agencyAddress}
              </Text>
            ) : null}
          </View>
          <View style={styles.col}>
            <Text style={styles.sectionTitle}>Customer</Text>
            <Text>{customer.masked}</Text>
            <Text style={{ color: colors.muted, fontSize: 9 }}>
              {customer.maskedPhone}
            </Text>
          </View>
        </View>

        <Text
          style={{
            fontSize: 8,
            color: colors.muted,
            marginTop: 24,
          }}
        >
          Generated on {formatUtc(generatedAt)}
        </Text>

        <View style={styles.footer} fixed>
          <Text>Support: {supportEmail}</Text>
          <Text>Verify: {verifyUrl}</Text>
        </View>
      </Page>
    </Document>
  );
}

function labelForType(type: Transaction["type"]): string {
  switch (type) {
    case "cash_deposit":
      return "Cash deposit";
    case "pull":
      return "Pull";
    case "push":
      return "Push";
  }
}

function formatUtc(iso: string): string {
  // ISO ends in `Z`; we render the wall-clock time and label it GMT in the
  // adjacent meta row so the receipt is unambiguous to a Gambian reader.
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} GMT`;
}
