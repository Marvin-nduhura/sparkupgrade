"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, HelpCircle, Info, ShieldAlert } from "lucide-react";
import { cn, formatCurrency, formatDateTime } from "@/lib/utils";
import {
  ACCOUNTING_BASIS,
  METRIC_HELP,
  type AccountabilityException,
  fundUsePercent,
} from "@/lib/accountability";

export function HelpTip({ metric }: { metric: keyof typeof METRIC_HELP | string }) {
  const info = METRIC_HELP[metric];
  if (!info) return null;
  return (
    <span className="relative inline-flex group/help align-middle ml-1">
      <HelpCircle className="w-3.5 h-3.5 text-muted-foreground cursor-help" />
      <span className="pointer-events-none absolute left-1/2 z-30 hidden w-72 -translate-x-1/2 rounded-xl border border-border bg-card p-3 text-left text-xs shadow-lg group-hover/help:block bottom-full mb-2">
        <span className="block font-semibold text-foreground mb-1">{info.label}</span>
        <span className="block text-muted-foreground mb-1.5">{info.definition}</span>
        {info.formula && (
          <span className="block text-[10px] font-mono text-muted-foreground mb-1">{info.formula}</span>
        )}
        <span className="block text-muted-foreground">Why it matters: {info.why}</span>
      </span>
    </span>
  );
}

export function ReportMeta({
  periodStart,
  periodEnd,
  generatedAt,
  filters,
  includeOffice,
  asOf,
}: {
  periodStart?: string | Date;
  periodEnd?: string | Date;
  generatedAt?: string | Date;
  filters?: string[];
  includeOffice?: boolean;
  asOf?: string | Date;
}) {
  const generated = generatedAt ? new Date(generatedAt) : new Date();
  return (
    <div className="mt-3 mb-4 rounded-2xl border border-border bg-muted/30 px-4 py-3 space-y-1.5">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {asOf ? (
          <span>
            <span className="font-medium text-foreground">As at</span> {new Date(asOf).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
          </span>
        ) : periodStart && periodEnd ? (
          <span>
            <span className="font-medium text-foreground">Period</span>{" "}
            {new Date(periodStart).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
            {" – "}
            {new Date(periodEnd).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
          </span>
        ) : null}
        <span>
          <span className="font-medium text-foreground">Generated</span> {formatDateTime(generated)}
        </span>
        <span>
          <span className="font-medium text-foreground">Currency</span> Uganda Shillings (UGX)
        </span>
        <span>
          <span className="font-medium text-foreground">Source</span> BuildSpark live records
        </span>
      </div>
      {filters && filters.length > 0 && (
        <p className="text-xs text-muted-foreground">
          <span className="font-medium text-foreground">Filters:</span> {filters.join(" · ")}
        </p>
      )}
      <p className="text-[11px] text-muted-foreground leading-relaxed">
        {includeOffice === false
          ? "Office income and office expenses are excluded because this view is scoped to assigned sites."
          : ACCOUNTING_BASIS}
      </p>
    </div>
  );
}

export function MetricCard({
  label,
  value,
  color,
  bg,
  help,
  hint,
  isCurrency = true,
}: {
  label: string;
  value: number | string;
  color: string;
  bg: string;
  help?: keyof typeof METRIC_HELP | string;
  hint?: string;
  isCurrency?: boolean;
}) {
  return (
    <div className={cn("p-4 rounded-2xl border border-border", bg)}>
      <p className="text-xs text-muted-foreground flex items-center">
        {label}
        {help && <HelpTip metric={help} />}
      </p>
      <p className={cn("text-xl font-bold font-display mt-1", color)}>
        {isCurrency && typeof value === "number" ? formatCurrency(value) : String(value)}
      </p>
      {hint && <p className="text-[10px] text-muted-foreground mt-1 leading-snug">{hint}</p>}
    </div>
  );
}

export function ExceptionsPanel({ items }: { items: AccountabilityException[] }) {
  if (!items?.length) {
    return (
      <div className="rounded-2xl border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950/20 p-4 flex items-start gap-3">
        <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-green-700 dark:text-green-400">No material exceptions in this view</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            No over-funds spend, missing site managers, or unpaid purchase balances were flagged. Always still check receipts and the daily log.
          </p>
        </div>
      </div>
    );
  }
  const icon = (s: AccountabilityException["severity"]) =>
    s === "critical" ? ShieldAlert : s === "warning" ? AlertTriangle : Info;
  const styles = {
    critical: "border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/20",
    warning: "border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/20",
    info: "border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/20",
  };
  const colors = {
    critical: "text-red-600",
    warning: "text-amber-600",
    info: "text-blue-600",
  };
  return (
    <div className="space-y-2">
      <h3 className="font-semibold text-sm">Items that need an owner</h3>
      <p className="text-xs text-muted-foreground -mt-1">
        Exceptions are listed so a named person can explain what happened, why, and what they will do next.
      </p>
      {items.map((ex) => {
        const Icon = icon(ex.severity);
        return (
          <div key={ex.id} className={cn("rounded-xl border p-3", styles[ex.severity])}>
            <div className="flex items-start gap-2">
              <Icon className={cn("w-4 h-4 mt-0.5 flex-shrink-0", colors[ex.severity])} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className={cn("text-sm font-semibold", colors[ex.severity])}>{ex.title}</p>
                  {typeof ex.amount === "number" && (
                    <p className={cn("text-sm font-bold", colors[ex.severity])}>{formatCurrency(ex.amount)}</p>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">{ex.detail}</p>
                <p className="text-[11px] mt-1">
                  {ex.projectName && <span className="font-medium">{ex.projectName}</span>}
                  {ex.owner && (
                    <span className="text-muted-foreground"> · Accountable: {ex.owner}</span>
                  )}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function GlossaryPanel() {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-4 py-3 text-left text-sm font-semibold flex items-center justify-between hover:bg-muted/30"
      >
        What these numbers mean
        <span className="text-xs font-normal text-muted-foreground">{open ? "Hide" : "Show"}</span>
      </button>
      {open && (
        <div className="px-4 pb-4 space-y-3 border-t border-border pt-3">
          {Object.entries(METRIC_HELP).map(([key, m]) => (
            <div key={key}>
              <p className="text-sm font-medium">{m.label}</p>
              <p className="text-xs text-muted-foreground">{m.definition}</p>
              {m.formula && <p className="text-[10px] font-mono text-muted-foreground mt-0.5">{m.formula}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function FundUseBar({ spent, received }: { spent: number; received: number }) {
  const pct = fundUsePercent(spent, received);
  if (pct == null) {
    return <span className="text-xs text-muted-foreground">No funds received in this period</span>;
  }
  return (
    <div className="flex items-center gap-2 min-w-[8rem]">
      <div className="flex-1 progress-bar">
        <div
          className="progress-bar-fill"
          style={{
            width: `${Math.min(pct, 100)}%`,
            background: pct > 100 ? "#ef4444" : pct > 90 ? "#ef4444" : pct > 70 ? "#f59e0b" : "#22c55e",
          }}
        />
      </div>
      <span className={cn("text-xs w-10 text-right", pct > 100 ? "text-red-500 font-semibold" : "text-muted-foreground")}>
        {pct}%
      </span>
    </div>
  );
}

export function PeriodNarrative({
  received,
  spent,
  closing,
  priorReceived,
  priorSpent,
  amountDue,
  officeNote,
}: {
  received: number;
  spent: number;
  closing: number;
  priorReceived?: number;
  priorSpent?: number;
  amountDue?: number;
  officeNote?: string;
}) {
  const recvDelta = priorReceived != null ? received - priorReceived : null;
  const spendDelta = priorSpent != null ? spent - priorSpent : null;
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-sm font-semibold mb-1">In plain language</p>
      <p className="text-sm text-muted-foreground leading-relaxed">
        This period the sites logged {formatCurrency(received)} in, and committed {formatCurrency(spent)} in costs.
        After the opening balance, the closing funds position is{" "}
        <span className={cn("font-semibold", closing >= 0 ? "text-blue-600" : "text-red-500")}>
          {formatCurrency(closing)}
        </span>
        {closing < 0 ? " (overspent)." : " remaining."}
        {recvDelta != null && (
          <> Money received is {recvDelta >= 0 ? "up" : "down"} {formatCurrency(Math.abs(recvDelta))} versus the previous period of the same length.</>
        )}
        {spendDelta != null && (
          <> Committed spend is {spendDelta >= 0 ? "up" : "down"} {formatCurrency(Math.abs(spendDelta))} versus that prior period.</>
        )}
        {(amountDue || 0) > 0 && (
          <> Suppliers are still owed {formatCurrency(amountDue || 0)} on purchases in this period — that amount is already inside committed spend, not on top of it.</>
        )}
        {officeNote ? ` ${officeNote}` : ""}
      </p>
    </div>
  );
}

export function OwnerLine({ managers }: { managers?: { name: string; assignedAt?: string }[] }) {
  if (!managers?.length) {
    return <p className="text-[11px] text-amber-600">No site manager assigned</p>;
  }
  return (
    <p className="text-[11px] text-muted-foreground">
      Accountable: {managers.map((m) => m.name).join(", ")}
    </p>
  );
}
