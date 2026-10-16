export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/errors";
import { scopedProjectIds } from "@/lib/access";

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const ids = await scopedProjectIds(session);
    const receivedWhere: any = {};
    const purchaseWhere: any = {};
    const projectWhere: any = { status: "ACTIVE" };
    if (ids) {
      receivedWhere.projectId = { in: ids };
      purchaseWhere.projectId = { in: ids };
      projectWhere.id = { in: ids };
    }

    const includeOffice = session.user.role !== "SITE_MANAGER";
    const [totalReceived, purchases, utilities, charges, other, office, officeIncome, activeProjects, inventoryItems, activeUsers] = await Promise.all([
      prisma.moneyReceived.aggregate({ where: receivedWhere, _sum: { amount: true } }),
      prisma.purchase.aggregate({ where: purchaseWhere, _sum: { totalAmount: true, amountDue: true } }),
      prisma.utility.aggregate({ where: ids ? { projectId: { in: ids } } : {}, _sum: { amount: true } }),
      prisma.siteCharge.aggregate({ where: ids ? { projectId: { in: ids } } : {}, _sum: { amount: true } }),
      prisma.otherExpense.aggregate({ where: ids ? { projectId: { in: ids } } : {}, _sum: { amount: true } }),
      includeOffice ? prisma.officeExpense.aggregate({ _sum: { amount: true } }) : Promise.resolve({ _sum: { amount: 0 } }),
      includeOffice ? prisma.officeIncome.aggregate({ _sum: { amount: true } }) : Promise.resolve({ _sum: { amount: 0 } }),
      prisma.project.count({ where: projectWhere }),
      prisma.inventoryItem.count(),
      session.user.role === "SITE_MANAGER"
        ? Promise.resolve(0)
        : prisma.user.count({ where: { isActive: true } }),
    ]);

    const committed =
      (purchases._sum.totalAmount || 0) +
      (utilities._sum.amount || 0) +
      (charges._sum.amount || 0) +
      (other._sum.amount || 0) +
      (office._sum.amount || 0);
    const received = (totalReceived._sum.amount || 0) + (officeIncome._sum.amount || 0);

    return NextResponse.json({
      data: {
        totalReceived: received,
        projectReceived: totalReceived._sum.amount || 0,
        totalSpent: committed,
        amountDue: purchases._sum.amountDue || 0,
        activeProjects,
        inventoryItems,
        activeUsers,
        note: "Received is project funds" + (includeOffice ? " plus office income" : "") + ". Spent is committed purchase totals plus utilities, site charges, other site costs" + (includeOffice ? ", and office expenses" : "") + ".",
      },
    });
  } catch (err) { return handleApiError(err); }
}
