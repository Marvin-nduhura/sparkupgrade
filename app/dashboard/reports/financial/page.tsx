"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { TrendingUp, Download, Loader2, ArrowLeft } from "lucide-react";
import { cn, formatCurrency } from "@/lib/utils";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { PeriodSelector, usePeriodDates, type PeriodState } from "@/components/reports/period-selector";
import {
  ExceptionsPanel, GlossaryPanel, HelpTip, MetricCard, OwnerLine, PeriodNarrative,
  ReportMeta, FundUseBar,
} from "@/components/reports/accountability-ui";

export default function FinancialReportPage() {
  const router = useRouter();
  const [projectId, setProjectId] = useState("");
  const [ps, setPs] = useState<PeriodState>({
    period: "month", startDate: "", endDate: "",
    year: String(new Date().getFullYear()),
    month: String(new Date().getMonth() + 1).padStart(2, "0"),
  });
  const [downloading, setDownloading] = useState("");

  const { period: apiPeriod, startDate: apiStart, endDate: apiEnd } = usePeriodDates(ps);

  const { data: projectsData } = useQuery({
    queryKey: ["projects-list"],
    queryFn: async () => { const r = await fetch("/api/projects?limit=50"); return r.json(); },
  });

  const { data: reportData, isLoading } = useQuery({
    queryKey: ["financial-report", projectId, apiPeriod, apiStart, apiEnd],
    queryFn: async () => {
      const p = new URLSearchParams({ period: apiPeriod });
      if (projectId) p.set("projectId", projectId);
      if (apiStart) p.set("startDate", apiStart);
      if (apiEnd) p.set("endDate", apiEnd);
      const r = await fetch(`/api/reports/summary?${p}`);
      return r.json();
    },
  });

  const handleDownload = async (fmt: string) => {
    setDownloading(fmt);
    try {
      const p = new URLSearchParams({ format: fmt, period: apiPeriod });
      if (projectId) p.set("projectId", projectId);
      if (apiStart) p.set("startDate", apiStart);
      if (apiEnd) p.set("endDate", apiEnd);
      const res = await fetch(`/api/reports/download?${p}`);
      if (!res.ok) throw new Error("Download failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url;
      a.download = `financial-report-${Date.now()}.${fmt === "excel" ? "xlsx" : fmt === "word" ? "doc" : "html"}`;
      a.click(); URL.revokeObjectURL(url);
      toast.success(`Downloaded as ${fmt.toUpperCase()}`);
    } catch (e: any) { toast.error(e.message); }
    finally { setDownloading(""); }
  };

  const s = reportData?.summary || {};
  const projects = reportData?.projects || [];

  return (
    <div className="page-container">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => router.back()} className="p-2 hover:bg-muted rounded-xl transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1">
          <h1 className="text-2xl font-display font-bold">Financial report</h1>
          <p className="text-sm text-muted-foreground">Funds in, committed spend, opening/closing position, and who owns each site</p>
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
        selectedProject={projectId} onProjectChange={setProjectId}
      />

      {isLoading ? (
        <div className="flex items-center justify-center py-20 mt-4"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
      ) : (
        <div className="space-y-6 mt-4">
          <ReportMeta
            periodStart={s.period?.start || reportData?.meta?.period?.start}
            periodEnd={s.period?.end || reportData?.meta?.period?.end}
            generatedAt={reportData?.meta?.generatedAt}
            filters={[projectId ? "One project" : "All visible projects"]}
            includeOffice={reportData?.meta?.includeOffice}
          />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <MetricCard label="Balance brought forward" value={s.balanceBroughtForward || 0} help="bbf" color="text-slate-600" bg="bg-slate-50 dark:bg-slate-900/30" />
            <MetricCard label="Money received this period" value={s.totalReceived || 0} help="received" color="text-green-600" bg="bg-green-50 dark:bg-green-950/20" />
            <MetricCard label="Committed spend this period" value={s.totalSpent || 0} help="spent" color="text-red-500" bg="bg-red-50 dark:bg-red-950/20" />
            <MetricCard label="Closing funds position" value={s.closingBalance ?? ((s.totalReceived || 0) - (s.totalSpent || 0))} help="closing" color={(s.closingBalance ?? 0) >= 0 ? "text-blue-600" : "text-red-500"} bg="bg-blue-50 dark:bg-blue-950/20" />
          </div>
          <PeriodNarrative
            received={s.totalReceived || 0}
            spent={s.totalSpent || 0}
            closing={s.closingBalance ?? ((s.totalReceived || 0) - (s.totalSpent || 0))}
            priorReceived={s.prior?.received}
            priorSpent={s.prior?.spent}
            amountDue={s.amountDue}
          />
          <ExceptionsPanel items={reportData?.exceptions || []} />

          {/* Breakdown sub-totals */}
          {reportData?.breakdown && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {[
                { label: "Purchases (order value)", value: reportData.breakdown.purchases || 0, color: "text-orange-600", bg: "bg-orange-50 dark:bg-orange-950/20" },
                { label: "Utilities", value: reportData.breakdown.utilities || 0, color: "text-yellow-600", bg: "bg-yellow-50 dark:bg-yellow-950/20" },
                { label: "Site charges", value: reportData.breakdown.charges || 0, color: "text-purple-600", bg: "bg-purple-50 dark:bg-purple-950/20" },
                { label: "Other site costs", value: reportData.breakdown.otherExpenses || 0, color: "text-pink-600", bg: "bg-pink-50 dark:bg-pink-950/20" },
                { label: "Office expenses", value: reportData.breakdown.officeExpenses || 0, color: "text-cyan-600", bg: "bg-cyan-50 dark:bg-cyan-950/20" },
              ].map(item => (
                <div key={item.label} className={cn("p-3 rounded-xl text-center border border-border", item.bg)}>
                  <p className={cn("font-bold text-sm", item.color)}>{formatCurrency(item.value)}</p>
                  <p className="text-xs text-muted-foreground">{item.label}</p>
                </div>
              ))}
            </div>
          )}

          {/* Project breakdown */}
          {projects.length > 0 && (
            <div className="bg-card border border-border rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-border">
                <h3 className="font-semibold">Project breakdown</h3>
                <p className="text-xs text-muted-foreground">Totals in this table are sites only. Office income/expenses sit outside these rows. Closing funds include the opening balance.</p>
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
                    {projects.map((proj: any) => {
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
                    <tr className="bg-muted/30 font-bold">
                      <td>Sites subtotal (not including opening balance)</td>
                      <td className="text-right text-green-600">{formatCurrency(projects.reduce((sum: number, p: any) => sum + p.received, 0))}</td>
                      <td className="text-right text-red-500">{formatCurrency(projects.reduce((sum: number, p: any) => sum + p.spent, 0))}</td>
                      <td className="text-right">{formatCurrency(projects.reduce((sum: number, p: any) => sum + (p.received - p.spent), 0))}</td>
                      <td className="text-right">{formatCurrency(projects.reduce((sum: number, p: any) => sum + (p.amountDue || 0), 0))}</td>
                      <td />
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="p-4 border-t border-border">
                <GlossaryPanel />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
