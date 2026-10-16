"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { FileText, Download, BarChart3, TrendingUp, Loader2 } from "lucide-react";
import { cn, formatCurrency } from "@/lib/utils";
import { toast } from "sonner";
import { RevenueChart } from "@/components/charts/revenue-chart";
import { ExpenseBreakdownChart } from "@/components/charts/expense-breakdown-chart";
import { PeriodSelector, usePeriodDates, type PeriodState } from "@/components/reports/period-selector";
import {
  ExceptionsPanel, GlossaryPanel, HelpTip, MetricCard, OwnerLine, PeriodNarrative,
  ReportMeta, FundUseBar,
} from "@/components/reports/accountability-ui";

export default function ReportsPage() {
  const [selectedProject, setSelectedProject] = useState("");
  const [ps, setPs] = useState<PeriodState>({
    period: "month", startDate: "", endDate: "",
    year: String(new Date().getFullYear()),
    month: String(new Date().getMonth() + 1).padStart(2, "0"),
  });
  const [downloading, setDownloading] = useState<string>("");

  const { period: apiPeriod, startDate: apiStart, endDate: apiEnd } = usePeriodDates(ps);

  const { data: projectsData } = useQuery({
    queryKey: ["projects-list"],
    queryFn: async () => { const r = await fetch("/api/projects?limit=50"); return r.json(); },
  });

  const { data: reportData, isLoading } = useQuery({
    queryKey: ["report", selectedProject, apiPeriod, apiStart, apiEnd],
    queryFn: async () => {
      const p = new URLSearchParams({ period: apiPeriod });
      if (selectedProject) p.set("projectId", selectedProject);
      if (apiStart) p.set("startDate", apiStart);
      if (apiEnd) p.set("endDate", apiEnd);
      const r = await fetch(`/api/reports/summary?${p}`);
      return r.json();
    },
  });

  const handleDownload = async (fmt: "pdf" | "excel" | "word") => {
    setDownloading(fmt);
    try {
      const p = new URLSearchParams({ format: fmt, period: apiPeriod });
      if (selectedProject) p.set("projectId", selectedProject);
      if (apiStart) p.set("startDate", apiStart);
      if (apiEnd) p.set("endDate", apiEnd);
      const res = await fetch(`/api/reports/download?${p}`);
      if (!res.ok) throw new Error("Download failed");
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `report-${Date.now()}.${fmt === "excel" ? "xlsx" : fmt === "word" ? "doc" : "html"}`;
      a.click(); window.URL.revokeObjectURL(url);
      toast.success(`Downloaded as ${fmt.toUpperCase()}`);
    } catch (e: any) { toast.error(e.message); }
    finally { setDownloading(""); }
  };

  const summary = reportData?.summary || {};
  const closing = summary.closingBalance ?? ((summary.totalReceived || 0) - (summary.totalSpent || 0));
  const filters = [
    selectedProject ? (projectsData?.projects || []).find((p: any) => p.id === selectedProject)?.name || "One project" : "All projects you can see",
    `Period: ${ps.period}`,
  ];

  return (
    <div className="page-container">
      <div className="section-header">
        <div>
          <h1 className="text-2xl font-display font-bold">Accountability reports</h1>
          <p className="text-sm text-muted-foreground">Who received money, who spent it, versus what, and what still needs an explanation</p>
        </div>
        <div className="flex gap-2">
          {(["pdf", "excel", "word"] as const).map(fmt => (
            <motion.button key={fmt} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
              onClick={() => handleDownload(fmt)} disabled={!!downloading}
              className={cn("flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all",
                fmt === "pdf" ? "bg-red-50 dark:bg-red-950/20 text-red-600 border-red-200 dark:border-red-800" :
                fmt === "excel" ? "bg-green-50 dark:bg-green-950/20 text-green-600 border-green-200 dark:border-green-800" :
                "bg-blue-50 dark:bg-blue-950/20 text-blue-600 border-blue-200 dark:border-blue-800")}>
              {downloading === fmt ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
              {fmt.toUpperCase()}
            </motion.button>
          ))}
        </div>
      </div>

      <PeriodSelector
        state={ps} onChange={v => setPs(p => ({ ...p, ...v }))}
        projects={projectsData?.projects || []}
        selectedProject={selectedProject} onProjectChange={setSelectedProject}
      />

      <ReportMeta
        periodStart={summary.period?.start || reportData?.meta?.period?.start}
        periodEnd={summary.period?.end || reportData?.meta?.period?.end}
        generatedAt={reportData?.meta?.generatedAt}
        filters={filters}
        includeOffice={reportData?.meta?.includeOffice}
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <MetricCard label="Balance brought forward" value={summary.balanceBroughtForward || 0} help="bbf" color="text-slate-600" bg="bg-slate-50 dark:bg-slate-900/30" hint="Funds left from before this period" />
        <MetricCard label="Money received this period" value={summary.totalReceived || 0} help="received" color="text-green-600" bg="bg-green-50 dark:bg-green-950/20" hint={(summary.officeIncomeTotal || 0) > 0 ? `Includes ${formatCurrency(summary.officeIncomeTotal)} office income` : "Project funds logged in this date range"} />
        <MetricCard label="Committed spend this period" value={summary.totalSpent || 0} help="spent" color="text-red-500" bg="bg-red-50 dark:bg-red-950/20" hint={(summary.amountDue || 0) > 0 ? `Includes ${formatCurrency(summary.amountDue)} still owing suppliers` : "Purchase orders plus site and office costs"} />
        <MetricCard label="Closing funds position" value={closing} help="closing" color={closing >= 0 ? "text-blue-600" : "text-red-500"} bg="bg-blue-50 dark:bg-blue-950/20" hint="Opening + received − committed spend" />
      </div>

      <div className="mb-6">
        <PeriodNarrative
          received={summary.totalReceived || 0}
          spent={summary.totalSpent || 0}
          closing={closing}
          priorReceived={summary.prior?.received}
          priorSpent={summary.prior?.spent}
          amountDue={summary.amountDue}
        />
      </div>

      {!!reportData?.exceptions && (
        <div className="mb-6">
          <ExceptionsPanel items={reportData.exceptions} />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <div className="bg-card border border-border rounded-2xl p-4 sm:p-6">
          <h3 className="font-display font-semibold">Money in vs committed spend</h3>
          <p className="text-xs text-muted-foreground mb-4">Last six calendar months (purchases + site costs). Not limited to the period filter above.</p>
          <RevenueChart />
        </div>
        <div className="bg-card border border-border rounded-2xl p-4 sm:p-6">
          <h3 className="font-display font-semibold">Where spend went (all time)</h3>
          <p className="text-xs text-muted-foreground mb-4">Lifetime totals by type{selectedProject ? " for the selected project" : ""}. Office is excluded when a project is selected.</p>
          <ExpenseBreakdownChart projectId={selectedProject} />
        </div>
      </div>

      {reportData?.projects?.length > 0 && (
        <div className="bg-card border border-border rounded-2xl overflow-hidden mb-6">
          <div className="px-5 py-3 border-b border-border">
            <h3 className="font-semibold">Project breakdown this period</h3>
            <p className="text-xs text-muted-foreground">Period balance is money received minus committed spend for this date range only. Share of funds used ignores the opening balance.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full data-table">
              <thead><tr>
                <th className="text-left">Project / owner</th>
                <th className="text-right">Received</th>
                <th className="text-right">Committed spend</th>
                <th className="text-right">Period balance</th>
                <th className="text-right">Still owing</th>
                <th className="text-center">Share of funds used<HelpTip metric="fundUse" /></th>
              </tr></thead>
              <tbody>
                {reportData.projects.map((proj: any) => {
                  const bal = proj.received - proj.spent;
                  return (
                    <tr key={proj.id} className="hover:bg-muted/20">
                      <td>
                        <p className="font-medium">{proj.name}</p>
                        <OwnerLine managers={proj.currentManagers} />
                      </td>
                      <td className="text-right text-green-600 font-semibold">{formatCurrency(proj.received)}</td>
                      <td className="text-right text-red-500 font-semibold">{formatCurrency(proj.spent)}</td>
                      <td className={cn("text-right font-bold", bal >= 0 ? "text-blue-600" : "text-red-500")}>{formatCurrency(bal)}</td>
                      <td className="text-right">{formatCurrency(proj.amountDue || 0)}</td>
                      <td><FundUseBar spent={proj.spent} received={proj.received} /></td>
                    </tr>
                  );
                })}
                {reportData?.meta?.includeOffice && (summary.officeIncomeTotal || reportData.breakdown?.officeExpenses) ? (
                  <tr className="bg-muted/20">
                    <td>
                      <p className="font-medium">Office (not a project)</p>
                      <p className="text-[11px] text-muted-foreground">Accountable: accountant / admin</p>
                    </td>
                    <td className="text-right text-green-600 font-semibold">{formatCurrency(summary.officeIncomeTotal || 0)}</td>
                    <td className="text-right text-red-500 font-semibold">{formatCurrency(reportData.breakdown?.officeExpenses || 0)}</td>
                    <td className="text-right font-bold">{formatCurrency((summary.officeIncomeTotal || 0) - (reportData.breakdown?.officeExpenses || 0))}</td>
                    <td className="text-right">—</td>
                    <td />
                  </tr>
                ) : null}
                <tr className="bg-muted/30 font-bold">
                  <td>Closing (includes opening balance)</td>
                  <td className="text-right text-green-600">{formatCurrency(summary.totalReceived || 0)}</td>
                  <td className="text-right text-red-500">{formatCurrency(summary.totalSpent || 0)}</td>
                  <td className={cn("text-right", closing >= 0 ? "text-blue-600" : "text-red-500")}>{formatCurrency(closing)}</td>
                  <td className="text-right">{formatCurrency(summary.amountDue || 0)}</td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
      <GlossaryPanel />
    </div>
  );
}
