export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireRole } from "@/lib/errors";
import { endOfDay, parseISO } from "date-fns";
import { ACCOUNTING_BASIS, buildProjectExceptions } from "@/lib/accountability";

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    requireRole(session, "SYSTEM_ADMIN", "ACCOUNTANT");

    const url = new URL(req.url);
    const asOfStr = url.searchParams.get("asOf") || new Date().toISOString().split("T")[0];
    const asOf = endOfDay(parseISO(asOfStr));
    const dateBefore = { lte: asOf };

    const [
      totalReceived,
      purchasesTotal,
      purchasesDue,
      utilitiesTotal,
      chargesTotal,
      otherExpTotal,
      officeExpTotal,
      officeIncomeAgg,
      projectsData,
    ] = await Promise.all([
      prisma.moneyReceived.aggregate({ where: { receivedDate: dateBefore }, _sum: { amount: true } }),
      prisma.purchase.aggregate({ where: { purchaseDate: dateBefore }, _sum: { totalAmount: true, amountPaid: true, amountDue: true } }),
      prisma.purchase.aggregate({ where: { purchaseDate: dateBefore, paymentStatus: "PARTIAL" }, _sum: { amountDue: true } }),
      prisma.utility.aggregate({ where: { usageDate: dateBefore }, _sum: { amount: true } }),
      prisma.siteCharge.aggregate({ where: { chargeDate: dateBefore }, _sum: { amount: true } }),
      prisma.otherExpense.aggregate({ where: { expenseDate: dateBefore }, _sum: { amount: true } }),
      prisma.officeExpense.aggregate({ where: { expenseDate: dateBefore }, _sum: { amount: true } }),
      prisma.officeIncome.aggregate({ where: { receivedDate: dateBefore }, _sum: { amount: true } }),
      prisma.project.findMany({
        select: {
          id: true, name: true, status: true, location: true, budget: true,
          assignments: {
            where: { isActive: true },
            include: { user: { select: { name: true } } },
          },
        },
        orderBy: { name: "asc" },
      }),
    ]);

    const projectIncomeTotal = totalReceived._sum.amount || 0;
    const officeIncomeTotal = officeIncomeAgg._sum.amount || 0;
    const totalIncome = projectIncomeTotal + officeIncomeTotal;
    const purchaseAmount = purchasesTotal._sum.totalAmount || 0;
    const utilitiesAmount = utilitiesTotal._sum.amount || 0;
    const chargesAmount = chargesTotal._sum.amount || 0;
    const otherAmount = otherExpTotal._sum.amount || 0;
    const officeAmount = officeExpTotal._sum.amount || 0;
    const totalExpenditure = purchaseAmount + utilitiesAmount + chargesAmount + otherAmount + officeAmount;
    const netPosition = totalIncome - totalExpenditure;
    const outstandingPayables = purchasesDue._sum.amountDue || 0;

    // Per-project breakdown
    const projectBreakdowns = await Promise.all(
      projectsData.map(async (proj) => {
        const [recv, purch, util, charge, other] = await Promise.all([
          prisma.moneyReceived.aggregate({ where: { projectId: proj.id, receivedDate: dateBefore }, _sum: { amount: true } }),
          prisma.purchase.aggregate({ where: { projectId: proj.id, purchaseDate: dateBefore }, _sum: { totalAmount: true, amountPaid: true, amountDue: true }, _count: true }),
          prisma.utility.aggregate({ where: { projectId: proj.id, usageDate: dateBefore }, _sum: { amount: true } }),
          prisma.siteCharge.aggregate({ where: { projectId: proj.id, chargeDate: dateBefore }, _sum: { amount: true } }),
          prisma.otherExpense.aggregate({ where: { projectId: proj.id, expenseDate: dateBefore }, _sum: { amount: true } }),
        ]);

        const received = recv._sum.amount || 0;
        const purchases = purch._sum.totalAmount || 0;
        const utilities = util._sum.amount || 0;
        const charges = charge._sum.amount || 0;
        const otherExp = other._sum.amount || 0;
        const spent = purchases + utilities + charges + otherExp;
        const balance = received - spent;

        const currentManagers = proj.assignments.map((a) => ({ name: a.user.name }));
        return {
          id: proj.id,
          name: proj.name,
          status: proj.status,
          location: proj.location,
          budget: proj.budget,
          received,
          purchases,
          utilities,
          charges,
          otherExp,
          spent,
          balance,
          amountDue: purch._sum.amountDue || 0,
          amountPaid: purch._sum.amountPaid || 0,
          purchaseCount: purch._count,
          currentManagers,
        };
      })
    );

    const income = [
      { label: "Money received on projects", amount: projectIncomeTotal },
      { label: "Office income (not tied to a project)", amount: officeIncomeTotal },
      { label: "Total money in", amount: totalIncome, isTotal: true },
    ];

    const expenditure = [
      { label: "Purchases (full order value)", amount: purchaseAmount },
      { label: "Utilities", amount: utilitiesAmount },
      { label: "Site charges", amount: chargesAmount },
      { label: "Other site expenses", amount: otherAmount },
      { label: "Office expenses", amount: officeAmount },
      { label: "Total committed spend", amount: totalExpenditure, isTotal: true },
    ];

    const exceptions = projectBreakdowns.flatMap((p) =>
      buildProjectExceptions({
        id: p.id,
        name: p.name,
        received: p.received,
        spent: p.spent,
        amountDue: p.amountDue,
        budget: p.budget,
        lifetimeSpent: p.spent,
        currentManagers: p.currentManagers,
      })
    );

    return NextResponse.json({
      balanceSheet: {
        title: "Statement of funds (management view)",
        income,
        expenditure,
        netPosition,
        outstandingPayables,
        cashPaidOnPurchases: purchasesTotal._sum.amountPaid || 0,
        asOf,
        projectCount: projectsData.length,
        projectBreakdowns,
        exceptions,
      },
      meta: {
        generatedAt: new Date().toISOString(),
        generatedBy: session?.user?.name || "System",
        basis: ACCOUNTING_BASIS,
        disclaimer:
          "This is not a statutory balance sheet. It does not list bank cash, inventory assets, or all liabilities — only funds and costs recorded in BuildSpark up to the as-of date. Unpaid purchase balances are shown separately; they are already included in committed spend.",
      },
    });
  } catch (err) { return handleApiError(err); }
}
