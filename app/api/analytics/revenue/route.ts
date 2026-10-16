export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { subMonths, startOfMonth, endOfMonth, format } from "date-fns";
import { scopedProjectIds } from "@/lib/access";

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const ids = await scopedProjectIds(session);
    const months = 6;
    const data = [];

    for (let i = months - 1; i >= 0; i--) {
      const date = subMonths(new Date(), i);
      const start = startOfMonth(date);
      const end = endOfMonth(date);
      const receivedWhere: any = { receivedDate: { gte: start, lte: end } };
      const spentWhere: any = { purchaseDate: { gte: start, lte: end } };
      if (ids) {
        receivedWhere.projectId = { in: ids };
        spentWhere.projectId = { in: ids };
      }

      const utilWhere: any = { usageDate: { gte: start, lte: end } };
      const chargeWhere: any = { chargeDate: { gte: start, lte: end } };
      const otherWhere: any = { expenseDate: { gte: start, lte: end } };
      if (ids) {
        utilWhere.projectId = { in: ids };
        chargeWhere.projectId = { in: ids };
        otherWhere.projectId = { in: ids };
      }

      const [received, spent, utilities, charges, other] = await Promise.all([
        prisma.moneyReceived.aggregate({
          where: receivedWhere,
          _sum: { amount: true },
        }),
        prisma.purchase.aggregate({
          where: spentWhere,
          _sum: { totalAmount: true },
        }),
        prisma.utility.aggregate({ where: utilWhere, _sum: { amount: true } }),
        prisma.siteCharge.aggregate({ where: chargeWhere, _sum: { amount: true } }),
        prisma.otherExpense.aggregate({ where: otherWhere, _sum: { amount: true } }),
      ]);

      data.push({
        month: format(date, "MMM"),
        received: received._sum.amount || 0,
        spent:
          (spent._sum.totalAmount || 0) +
          (utilities._sum.amount || 0) +
          (charges._sum.amount || 0) +
          (other._sum.amount || 0),
      });
    }

    return NextResponse.json({ data });
  } catch (err) {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
