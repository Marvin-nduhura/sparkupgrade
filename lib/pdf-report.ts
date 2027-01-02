import PDFDocument from "pdfkit";
import { format } from "date-fns";
import { ACCOUNTING_BASIS } from "@/lib/accountability";

function ugx(n: number) {
  const sign = n < 0 ? "-" : "";
  return `${sign}UGX ${Math.abs(Math.round(n || 0)).toLocaleString("en-UG")}`;
}

function money(n: number) {
  return Math.abs(Math.round(n || 0)).toLocaleString("en-UG");
}

export function buildPdfBuffer(ctx: any): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 42, info: {
      Title: "BuildSpark Accountability Report",
      Author: "BuildSpark",
      Creator: "BuildSpark",
    }});
    const chunks: Buffer[] = [];
    doc.on("data", (c) => chunks.push(c as Buffer));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const company = ctx.company?.companyName || "Spark Construction Limited";
    const periodStart = format(new Date(ctx.period.start), "dd MMM yyyy");
    const periodEnd = format(new Date(ctx.period.end), "dd MMM yyyy");
    const generated = format(new Date(), "dd MMM yyyy HH:mm");
    const orange = "#ea580c";
    const slate = "#334155";
    const muted = "#64748b";

    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

    const ensureSpace = (h: number) => {
      if (doc.y + h > doc.page.height - doc.page.margins.bottom) doc.addPage();
    };

    const heading = (text: string) => {
      ensureSpace(28);
      doc.moveDown(0.4);
      doc.fillColor(orange).font("Helvetica-Bold").fontSize(12).text(text);
      doc.moveTo(doc.page.margins.left, doc.y + 2)
        .lineTo(doc.page.margins.left + pageWidth, doc.y + 2)
        .strokeColor("#fed7aa").lineWidth(1).stroke();
      doc.moveDown(0.5);
      doc.fillColor(slate);
    };

    const kv = (label: string, value: string, bold = false) => {
      ensureSpace(16);
      const y = doc.y;
      doc.font("Helvetica").fontSize(9).fillColor(muted).text(label, doc.page.margins.left, y, { width: pageWidth * 0.62 });
      doc.font(bold ? "Helvetica-Bold" : "Helvetica").fillColor(slate)
        .text(value, doc.page.margins.left + pageWidth * 0.62, y, { width: pageWidth * 0.38, align: "right" });
      doc.y = y + 14;
    };

    const table = (headers: string[], rows: (string | number)[][], widths: number[]) => {
      ensureSpace(40);
      const startX = doc.page.margins.left;
      const rowH = 16;
      const drawRow = (cells: (string | number)[], header: boolean, y: number) => {
        if (header) {
          doc.rect(startX, y - 3, pageWidth, rowH).fill("#fff7ed");
        }
        let x = startX;
        cells.forEach((cell, i) => {
          const align = i === cells.length - 1 && headers[i].toLowerCase().includes("ugx") ? "right" : "left";
          doc.fillColor(header ? orange : slate)
            .font(header ? "Helvetica-Bold" : "Helvetica")
            .fontSize(8)
            .text(String(cell ?? ""), x + 2, y, { width: widths[i] - 4, align, ellipsis: true });
          x += widths[i];
        });
      };
      drawRow(headers, true, doc.y);
      doc.y += rowH;
      rows.forEach((row) => {
        ensureSpace(rowH + 4);
        drawRow(row, false, doc.y);
        doc.y += rowH;
      });
      doc.moveDown(0.3);
    };

    // Header
    doc.fillColor(orange).font("Helvetica-Bold").fontSize(18).text("BuildSpark");
    doc.fillColor(slate).font("Helvetica-Bold").fontSize(14).text("Accountability report");
    doc.font("Helvetica").fontSize(9).fillColor(muted)
      .text(company)
      .text(`Period: ${periodStart} – ${periodEnd}`)
      .text(`Generated ${generated} by ${ctx.generatedBy || "BuildSpark"}`);
    if (ctx.reportType && ctx.reportType !== "standard") {
      doc.text(`Report type: ${String(ctx.reportType)}`);
    }
    doc.moveDown(0.6);

    heading("Summary");
    kv("Balance brought forward", ugx(ctx.bbf));
    kv("Money received this period", ugx(ctx.totalReceived), true);
    kv("  Project funds received", ugx(ctx.totalProjectReceived || 0));
    if (ctx.includeOffice) kv("  Office income", ugx(ctx.totalOfficeIncome || 0));
    kv("Purchases (committed order value)", ugx(ctx.totalPurchases));
    kv("  Cash paid on those purchases", ugx(ctx.amountPaid || 0));
    kv("  Still owing suppliers", ugx(ctx.amountDue || 0));
    kv("Utilities", ugx(ctx.totalUtilities));
    kv("Site charges", ugx(ctx.totalCharges));
    kv("Other site costs", ugx(ctx.totalOther));
    if (ctx.includeOffice) kv("Office expenses", ugx(ctx.totalOffice));
    kv("Total committed spend", ugx(ctx.totalSpent), true);
    kv("Closing funds position", ugx(ctx.balance), true);

    heading("How to read this");
    doc.font("Helvetica").fontSize(8).fillColor(muted).text(ACCOUNTING_BASIS, { align: "left" });
    doc.fillColor(slate);

    if (ctx.projects?.length) {
      heading("Projects in this report");
      ctx.projects.forEach((p: any) => {
        const owner = p.assignments?.find((a: any) => a.isActive)?.user?.name
          || p.assignments?.[0]?.user?.name
          || "No site manager assigned";
        ensureSpace(14);
        doc.font("Helvetica-Bold").fontSize(9).fillColor(slate).text(p.name, { continued: true });
        doc.font("Helvetica").fillColor(muted).text(`  — ${p.location || ""} · ${owner}`);
      });
    }

    if (ctx.received?.length) {
      heading("Money received");
      table(
        ["Date", "Project / source", "By", "Amount (UGX)"],
        ctx.received.map((r: any) => [
          format(new Date(r.receivedDate), "dd/MM/yyyy"),
          `${r.project?.name || r.source || "—"}`,
          r.receivedBy?.name || r.recordedBy?.name || "—",
          money(r.amount),
        ]),
        [80, 210, 120, 90]
      );
    }

    if (ctx.officeIncome?.length) {
      heading("Office income");
      table(
        ["Date", "Source", "By", "Amount (UGX)"],
        ctx.officeIncome.map((o: any) => [
          format(new Date(o.receivedDate), "dd/MM/yyyy"),
          o.source || "—",
          o.recordedBy?.name || "—",
          money(o.amount),
        ]),
        [80, 210, 120, 90]
      );
    }

    if (ctx.purchases?.length) {
      heading("Purchases");
      table(
        ["Date", "Project / items", "Paid / due", "Total (UGX)"],
        ctx.purchases.map((p: any) => [
          format(new Date(p.purchaseDate), "dd/MM/yyyy"),
          `${p.project?.name || "—"} · ${(p.items || []).map((i: any) => i.item?.name || i.itemName).filter(Boolean).slice(0, 3).join(", ")}`,
          `${money(p.amountPaid)} / ${money(p.amountDue)}`,
          money(p.totalAmount),
        ]),
        [80, 220, 110, 90]
      );
    }

    if (ctx.utilities?.length) {
      heading("Utilities");
      table(
        ["Date", "Project", "Name", "Amount (UGX)"],
        ctx.utilities.map((u: any) => [
          format(new Date(u.usageDate), "dd/MM/yyyy"),
          u.project?.name || "—",
          u.name || "—",
          money(u.amount),
        ]),
        [80, 150, 180, 90]
      );
    }

    if (ctx.charges?.length) {
      heading("Site charges");
      table(
        ["Date", "Project", "Name", "Amount (UGX)"],
        ctx.charges.map((c: any) => [
          format(new Date(c.chargeDate), "dd/MM/yyyy"),
          c.project?.name || "—",
          c.name || "—",
          money(c.amount),
        ]),
        [80, 150, 180, 90]
      );
    }

    if (ctx.otherExpenses?.length) {
      heading("Other site costs");
      table(
        ["Date", "Project", "Name", "Amount (UGX)"],
        ctx.otherExpenses.map((o: any) => [
          format(new Date(o.expenseDate), "dd/MM/yyyy"),
          o.project?.name || "—",
          o.name || "—",
          money(o.amount),
        ]),
        [80, 150, 180, 90]
      );
    }

    if (ctx.officeExpenses?.length) {
      heading("Office expenses");
      table(
        ["Date", "By", "Name", "Amount (UGX)"],
        ctx.officeExpenses.map((o: any) => [
          format(new Date(o.expenseDate), "dd/MM/yyyy"),
          o.user?.name || "—",
          o.name || "—",
          money(o.amount),
        ]),
        [80, 150, 180, 90]
      );
    }

    if (ctx.usageRecords?.length) {
      heading("Inventory usage");
      table(
        ["Date", "Item", "Qty", "By"],
        ctx.usageRecords.map((u: any) => [
          format(new Date(u.usedDate), "dd/MM/yyyy"),
          `${u.item?.name || "—"} (${u.item?.unit || ""})`,
          `${u.type || ""} ${u.quantity ?? ""}`,
          u.recordedBy?.name || "—",
        ]),
        [80, 200, 90, 130]
      );
    }

    doc.moveDown(1);
    doc.font("Helvetica").fontSize(8).fillColor(muted)
      .text("This is a management job-cost report generated by BuildSpark. It is not a statutory set of accounts.", {
        align: "center",
      });

    doc.end();
  });
}
