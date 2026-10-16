export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getPeriodDates } from "@/lib/dates";
import { getAssignedProjectIds } from "@/lib/access";
import {
  ACCOUNTING_BASIS,
  buildProjectExceptions,
  priorPeriodRange,
  varianceVsPrior,
} from "@/lib/accountability";

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const url = new URL(req.url);
    const projectId = url.searchParams.get("projectId") || "";
    const period = url.searchParams.get("period") || "month";
    const startDate = url.searchParams.get("startDate") || "";
    const endDate = url.searchParams.get("endDate") || "";
    const { start, end } = getPeriodDates(period, startDate, endDate);

    const projectWhere: any = {};
    if (projectId) projectWhere.id = projectId;
    if (session.user.role === "SITE_MANAGER") {
      const ids = await getAssignedProjectIds(session.user.id);
      projectWhere.id = projectId && ids.includes(projectId) ? projectId : { in: ids };
    }

    const projects = await prisma.project.findMany({
      where: projectWhere,
      select: {
        id: true, name: true, status: true, location: true, budget: true,
        assignments: {
          orderBy: { assignedAt: "desc" },
          include: { user: { select: { id: true, name: true } } },
        },
      },
    });
    const projectIds = projects.map((p) => p.id);
    const dateWhere = { gte: start, lte: end };
    const before = { lt: start };
    const includeOffice = session.user.role !== "SITE_MANAGER";
    const { prevStart, prevEnd } = priorPeriodRange(start, end);
    const priorWhere = { gte: prevStart, lte: prevEnd };

    const [
      received, purchases, utilities, charges, otherExpenses, officeExpenses,
      officeIncome, officeIncomeBefore,
      recvBefore, purchBefore, utilBefore, chargeBefore, otherBefore, officeBefore,
      priorRecv, priorPurch, priorUtil, priorCharge, priorOther, priorOffice, priorOfficeIncome,
    ] = await Promise.all([
      prisma.moneyReceived.aggregate({ where: { projectId: { in: projectIds }, receivedDate: dateWhere }, _sum: { amount: true }, _count: true }),
      prisma.purchase.findMany({ where: { projectId: { in: projectIds }, purchaseDate: dateWhere }, select: { id: true, totalAmount: true, amountPaid: true, amountDue: true, projectId: true, receiptId: true } }),
      prisma.utility.aggregate({ where: { projectId: { in: projectIds }, usageDate: dateWhere }, _sum: { amount: true } }),
      prisma.siteCharge.aggregate({ where: { projectId: { in: projectIds }, chargeDate: dateWhere }, _sum: { amount: true } }),
      prisma.otherExpense.aggregate({ where: { projectId: { in: projectIds }, expenseDate: dateWhere }, _sum: { amount: true } }),
      includeOffice ? prisma.officeExpense.aggregate({ where: { expenseDate: dateWhere }, _sum: { amount: true } }) : Promise.resolve({ _sum: { amount: 0 } }),
      includeOffice ? prisma.officeIncome.aggregate({ where: { receivedDate: dateWhere }, _sum: { amount: true } }) : Promise.resolve({ _sum: { amount: 0 } }),
      includeOffice ? prisma.officeIncome.aggregate({ where: { receivedDate: before }, _sum: { amount: true } }) : Promise.resolve({ _sum: { amount: 0 } }),
      prisma.moneyReceived.aggregate({ where: { projectId: { in: projectIds }, receivedDate: before }, _sum: { amount: true } }),
      prisma.purchase.aggregate({ where: { projectId: { in: projectIds }, purchaseDate: before }, _sum: { totalAmount: true } }),
      prisma.utility.aggregate({ where: { projectId: { in: projectIds }, usageDate: before }, _sum: { amount: true } }),
      prisma.siteCharge.aggregate({ where: { projectId: { in: projectIds }, chargeDate: before }, _sum: { amount: true } }),
      prisma.otherExpense.aggregate({ where: { projectId: { in: projectIds }, expenseDate: before }, _sum: { amount: true } }),
      includeOffice ? prisma.officeExpense.aggregate({ where: { expenseDate: before }, _sum: { amount: true } }) : Promise.resolve({ _sum: { amount: 0 } }),
      prisma.moneyReceived.aggregate({ where: { projectId: { in: projectIds }, receivedDate: priorWhere }, _sum: { amount: true } }),
      prisma.purchase.aggregate({ where: { projectId: { in: projectIds }, purchaseDate: priorWhere }, _sum: { totalAmount: true } }),
      prisma.utility.aggregate({ where: { projectId: { in: projectIds }, usageDate: priorWhere }, _sum: { amount: true } }),
      prisma.siteCharge.aggregate({ where: { projectId: { in: projectIds }, chargeDate: priorWhere }, _sum: { amount: true } }),
      prisma.otherExpense.aggregate({ where: { projectId: { in: projectIds }, expenseDate: priorWhere }, _sum: { amount: true } }),
      includeOffice ? prisma.officeExpense.aggregate({ where: { expenseDate: priorWhere }, _sum: { amount: true } }) : Promise.resolve({ _sum: { amount: 0 } }),
      includeOffice ? prisma.officeIncome.aggregate({ where: { receivedDate: priorWhere }, _sum: { amount: true } }) : Promise.resolve({ _sum: { amount: 0 } }),
    ]);

    const purchaseTotal = purchases.reduce((s, p) => s + p.totalAmount, 0);
    const amountDue = purchases.reduce((s, p) => s + p.amountDue, 0);
    const amountPaid = purchases.reduce((s, p) => s + p.amountPaid, 0);
    const missingReceipts = purchases.filter((p) => !p.receiptId).length;
    const siteSpend = purchaseTotal + (utilities._sum.amount || 0) + (charges._sum.amount || 0) + (otherExpenses._sum.amount || 0);
    const periodSpent = siteSpend + (officeExpenses._sum.amount || 0);
    const officeIncomeTotal = officeIncome._sum.amount || 0;
    const projectReceived = received._sum.amount || 0;
    const periodReceived = projectReceived + officeIncomeTotal;
    const spentBefore = (purchBefore._sum.totalAmount || 0) + (utilBefore._sum.amount || 0) + (chargeBefore._sum.amount || 0) + (otherBefore._sum.amount || 0) + (officeBefore._sum.amount || 0);
    const receivedBefore = (recvBefore._sum.amount || 0) + (officeIncomeBefore._sum.amount || 0);
    const bbf = receivedBefore - spentBefore;
    const closingBalance = bbf + periodReceived - periodSpent;
    const priorReceived = (priorRecv._sum.amount || 0) + (priorOfficeIncome._sum.amount || 0);
    const priorSpent = (priorPurch._sum.totalAmount || 0) + (priorUtil._sum.amount || 0) + (priorCharge._sum.amount || 0) + (priorOther._sum.amount || 0) + (priorOffice._sum.amount || 0);

    const projectBreakdown = await Promise.all(
      projects.map(async (proj) => {
        const [recv, purch, util, charge, other, lifetimePurch, lifetimeUtil, lifetimeCharge, lifetimeOther, missing] = await Promise.all([
          prisma.moneyReceived.aggregate({ where: { projectId: proj.id, receivedDate: dateWhere }, _sum: { amount: true } }),
          prisma.purchase.aggregate({ where: { projectId: proj.id, purchaseDate: dateWhere }, _sum: { totalAmount: true, amountDue: true, amountPaid: true }, _count: true }),
          prisma.utility.aggregate({ where: { projectId: proj.id, usageDate: dateWhere }, _sum: { amount: true } }),
          prisma.siteCharge.aggregate({ where: { projectId: proj.id, chargeDate: dateWhere }, _sum: { amount: true } }),
          prisma.otherExpense.aggregate({ where: { projectId: proj.id, expenseDate: dateWhere }, _sum: { amount: true } }),
          prisma.purchase.aggregate({ where: { projectId: proj.id }, _sum: { totalAmount: true } }),
          prisma.utility.aggregate({ where: { projectId: proj.id }, _sum: { amount: true } }),
          prisma.siteCharge.aggregate({ where: { projectId: proj.id }, _sum: { amount: true } }),
          prisma.otherExpense.aggregate({ where: { projectId: proj.id }, _sum: { amount: true } }),
          prisma.purchase.count({ where: { projectId: proj.id, purchaseDate: dateWhere, receiptId: null } }),
        ]);
        const spent = (purch._sum.totalAmount || 0) + (util._sum.amount || 0) + (charge._sum.amount || 0) + (other._sum.amount || 0);
        const lifetimeSpent = (lifetimePurch._sum.totalAmount || 0) + (lifetimeUtil._sum.amount || 0) + (lifetimeCharge._sum.amount || 0) + (lifetimeOther._sum.amount || 0);
        const currentManagers = proj.assignments.filter((a) => a.isActive);
        const previousManagers = proj.assignments.filter((a) => !a.isActive);
        return {
          id: proj.id,
          name: proj.name,
          status: proj.status,
          location: proj.location,
          budget: proj.budget,
          received: recv._sum.amount || 0,
          spent,
          cashPaid: purch._sum.amountPaid || 0,
          amountDue: purch._sum.amountDue || 0,
          amountPaid: purch._sum.amountPaid || 0,
          purchaseCount: purch._count,
          lifetimeSpent,
          missingReceipts: missing,
          utilities: util._sum.amount || 0,
          charges: charge._sum.amount || 0,
          otherExpenses: other._sum.amount || 0,
          purchasesAmount: purch._sum.totalAmount || 0,
          currentManagers: currentManagers.map((a) => ({
            name: a.user.name,
            assignedAt: a.assignedAt,
            unassignedAt: a.unassignedAt,
          })),
          previousManagers: previousManagers.map((a) => ({
            name: a.user.name,
            assignedAt: a.assignedAt,
            unassignedAt: a.unassignedAt,
          })),
        };
      })
    );

    const exceptions = projectBreakdown.flatMap((p) => buildProjectExceptions(p));

    return NextResponse.json({
      meta: {
        generatedAt: new Date().toISOString(),
        generatedBy: session.user.name,
        includeOffice,
        basis: ACCOUNTING_BASIS,
        period: { start, end },
        priorPeriod: { start: prevStart, end: prevEnd },
        projectFilter: projectId || null,
      },
      summary: {
        balanceBroughtForward: bbf,
        totalReceived: periodReceived,
        projectReceived,
        officeIncomeTotal,
        totalSpent: periodSpent,
        siteSpend,
        cashPaid: amountPaid,
        amountDue,
        amountPaid,
        closingBalance,
        netBalance: closingBalance,
        purchaseCount: purchases.length,
        missingReceipts,
        period: { start, end },
        prior: {
          received: priorReceived,
          spent: priorSpent,
          receivedVariance: varianceVsPrior(periodReceived, priorReceived),
          spentVariance: varianceVsPrior(periodSpent, priorSpent),
        },
      },
      breakdown: {
        purchases: purchaseTotal,
        utilities: utilities._sum.amount || 0,
        charges: charges._sum.amount || 0,
        otherExpenses: otherExpenses._sum.amount || 0,
        officeExpenses: officeExpenses._sum.amount || 0,
        officeIncome: officeIncomeTotal,
      },
      exceptions,
      projects: projectBreakdown,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
