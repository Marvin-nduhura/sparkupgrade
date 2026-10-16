export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/errors";
import { getPeriodDates } from "@/lib/dates";
import { ACCOUNTING_BASIS, buildProjectExceptions } from "@/lib/accountability";

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (session.user.role === "SITE_MANAGER") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const url = new URL(req.url);
    const projectId = url.searchParams.get("projectId") || "";
    const period = url.searchParams.get("period") || "month";
    const startDate = url.searchParams.get("startDate") || "";
    const endDate = url.searchParams.get("endDate") || "";
    const { start, end } = getPeriodDates(period, startDate, endDate);

    const projectWhere: any = {};
    if (projectId) projectWhere.id = projectId;

    const projects = await prisma.project.findMany({
      where: projectWhere,
      select: {
        id: true, name: true, location: true, status: true, budget: true,
        assignments: {
          where: { isActive: true },
          include: { user: { select: { name: true } } },
        },
      },
      orderBy: { name: "asc" },
    });
    const ids = projects.map((p) => p.id);
    const dateWhere = { gte: start, lte: end };
    const before = { lt: start };

    const [
      received, purchases, utilities, charges, otherExpenses, officeExpenses, officeIncome,
      recvBefore, purchBefore, utilBefore, chargeBefore, otherBefore, officeBefore, officeIncomeBefore,
    ] = await Promise.all([
      prisma.moneyReceived.findMany({ where: { projectId: { in: ids }, receivedDate: dateWhere }, include: { project: { select: { name: true } }, receivedBy: { select: { name: true } } }, orderBy: { receivedDate: "desc" } }),
      prisma.purchase.findMany({ where: { projectId: { in: ids }, purchaseDate: dateWhere }, include: { project: { select: { name: true } }, purchasedBy: { select: { name: true } }, items: { include: { item: { select: { name: true, unit: true } } } }, installments: { orderBy: { paymentDate: "asc" }, include: { receipt: { select: { id: true, fileUrl: true, fileName: true, fileType: true, aiVerified: true } } } }, receipt: { select: { id: true, fileUrl: true, fileName: true, fileType: true, aiVerified: true } } }, orderBy: { purchaseDate: "desc" } }),
      prisma.utility.findMany({ where: { projectId: { in: ids }, usageDate: dateWhere }, include: { project: { select: { name: true } }, receipt: { select: { id: true, fileUrl: true, fileName: true, fileType: true, aiVerified: true } } }, orderBy: { usageDate: "desc" } }),
      prisma.siteCharge.findMany({ where: { projectId: { in: ids }, chargeDate: dateWhere }, include: { project: { select: { name: true } }, receipt: { select: { id: true, fileUrl: true, fileName: true, fileType: true, aiVerified: true } } }, orderBy: { chargeDate: "desc" } }),
      prisma.otherExpense.findMany({ where: { projectId: { in: ids }, expenseDate: dateWhere }, include: { project: { select: { name: true } }, receipt: { select: { id: true, fileUrl: true, fileName: true, fileType: true, aiVerified: true } } }, orderBy: { expenseDate: "desc" } }),
      prisma.officeExpense.findMany({ where: { expenseDate: dateWhere }, include: { user: { select: { name: true } }, receipt: { select: { id: true, fileUrl: true, fileName: true, fileType: true, aiVerified: true } } }, orderBy: { expenseDate: "desc" } }),
      prisma.officeIncome.findMany({ where: { receivedDate: dateWhere }, include: { recordedBy: { select: { name: true } }, receipt: { select: { id: true, fileUrl: true, fileName: true, fileType: true, aiVerified: true } } }, orderBy: { receivedDate: "desc" } }),
      prisma.moneyReceived.aggregate({ where: { projectId: { in: ids }, receivedDate: before }, _sum: { amount: true } }),
      prisma.purchase.aggregate({ where: { projectId: { in: ids }, purchaseDate: before }, _sum: { totalAmount: true } }),
      prisma.utility.aggregate({ where: { projectId: { in: ids }, usageDate: before }, _sum: { amount: true } }),
      prisma.siteCharge.aggregate({ where: { projectId: { in: ids }, chargeDate: before }, _sum: { amount: true } }),
      prisma.otherExpense.aggregate({ where: { projectId: { in: ids }, expenseDate: before }, _sum: { amount: true } }),
      prisma.officeExpense.aggregate({ where: { expenseDate: before }, _sum: { amount: true } }),
      prisma.officeIncome.aggregate({ where: { receivedDate: before }, _sum: { amount: true } }),
    ]);

    const totalProjectReceived = received.reduce((s, r) => s + r.amount, 0);
    const totalOfficeIncome = officeIncome.reduce((s, o) => s + o.amount, 0);
    const totalReceived = totalProjectReceived + totalOfficeIncome;
    const totalPurchases = purchases.reduce((s, p) => s + p.totalAmount, 0);
    const totalUtilities = utilities.reduce((s, u) => s + u.amount, 0);
    const totalCharges = charges.reduce((s, c) => s + c.amount, 0);
    const totalOther = otherExpenses.reduce((s, o) => s + o.amount, 0);
    const totalOffice = officeExpenses.reduce((s, o) => s + o.amount, 0);
    const totalSpent = totalPurchases + totalUtilities + totalCharges + totalOther + totalOffice;
    const totalAmountDue = purchases.reduce((s, p) => s + p.amountDue, 0);
    const totalAmountPaid = purchases.reduce((s, p) => s + p.amountPaid, 0);

    const bbf =
      ((recvBefore._sum.amount || 0) + (officeIncomeBefore._sum.amount || 0)) -
      ((purchBefore._sum.totalAmount || 0) + (utilBefore._sum.amount || 0) +
       (chargeBefore._sum.amount || 0) + (otherBefore._sum.amount || 0) + (officeBefore._sum.amount || 0));
    const closingBalance = bbf + totalReceived - totalSpent;

    const company = await prisma.companySettings.findFirst();
    const missingPurchaseReceipts = purchases.filter((p) => !p.receiptId).length;
    const missingOtherReceipts =
      utilities.filter((u) => !u.receiptId).length +
      charges.filter((c) => !c.receiptId).length +
      otherExpenses.filter((o) => !o.receiptId).length +
      officeExpenses.filter((o) => !o.receiptId).length;

    const exceptions = projects.flatMap((proj) => {
      const recv = received.filter((r) => r.projectId === proj.id).reduce((s, r) => s + r.amount, 0);
      const purchList = purchases.filter((p) => p.projectId === proj.id);
      const spent =
        purchList.reduce((s, p) => s + p.totalAmount, 0) +
        utilities.filter((u) => u.projectId === proj.id).reduce((s, u) => s + u.amount, 0) +
        charges.filter((c) => c.projectId === proj.id).reduce((s, c) => s + c.amount, 0) +
        otherExpenses.filter((o) => o.projectId === proj.id).reduce((s, o) => s + o.amount, 0);
      return buildProjectExceptions({
        id: proj.id,
        name: proj.name,
        received: recv,
        spent,
        amountDue: purchList.reduce((s, p) => s + p.amountDue, 0),
        budget: proj.budget,
        currentManagers: proj.assignments.map((a) => ({ name: a.user.name })),
        missingReceipts: purchList.filter((p) => !p.receiptId).length,
      });
    });

    return NextResponse.json({
      period: { start, end },
      company,
      meta: {
        generatedAt: new Date().toISOString(),
        generatedBy: session.user.name,
        includeOffice: true,
        basis: ACCOUNTING_BASIS,
        projectFilter: projectId || null,
      },
      summary: {
        bbf,
        totalReceived,
        totalProjectReceived,
        totalOfficeIncome,
        totalPurchases,
        totalUtilities,
        totalCharges,
        totalOther,
        totalOffice,
        totalSpent,
        totalAmountDue,
        totalAmountPaid,
        closingBalance,
        missingPurchaseReceipts,
        missingOtherReceipts,
      },
      exceptions,
      received,
      purchases,
      utilities,
      charges,
      otherExpenses,
      officeExpenses,
      officeIncome,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
