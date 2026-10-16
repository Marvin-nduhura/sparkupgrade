export type ExceptionSeverity = "critical" | "warning" | "info";

export type AccountabilityException = {
  id: string;
  severity: ExceptionSeverity;
  title: string;
  detail: string;
  owner?: string;
  projectName?: string;
  amount?: number;
};

export const ACCOUNTING_BASIS =
  "These figures are a management job-cost view, not a statutory set of accounts. Purchases are counted at the full order value (committed cost) when the purchase is recorded. Cash already paid to suppliers is shown separately. Utilities, site charges, and other expenses are counted on the date they were recorded. Money received is cash/funds logged to a project or the office.";

export const METRIC_HELP: Record<
  string,
  { label: string; definition: string; formula?: string; why: string }
> = {
  received: {
    label: "Money received this period",
    definition:
      "Cash and transfers logged as received for the selected projects in this date range. For company-wide reports this also includes office (non-project) income.",
    formula: "Sum of money received records dated in the period (+ office income when included)",
    why: "Shows who sent money in, and how much each site had to work with.",
  },
  spent: {
    label: "Committed spend this period",
    definition:
      "What the company has obligated: full purchase order totals plus utilities, site charges, other site costs, and office expenses in the period — even if some purchase balances are still unpaid.",
    formula: "Purchase totals + utilities + site charges + other expenses + office expenses",
    why: "Unpaid orders still consume funds. Using only cash paid would hide money already promised to suppliers.",
  },
  cashPaid: {
    label: "Cash paid on purchases",
    definition: "Installments actually paid against purchases in the selected projects for this period.",
    formula: "Sum of purchase amount paid",
    why: "Separates cash that left the site from orders that are still owing.",
  },
  amountDue: {
    label: "Still owing suppliers",
    definition: "Unpaid balances on purchases recorded in this period. This is not extra spend on top of committed spend — it is the unpaid part of those purchases.",
    formula: "Sum of purchase amount due",
    why: "Names the debt the site manager still has to settle.",
  },
  bbf: {
    label: "Balance brought forward",
    definition:
      "Funds remaining from before this period: all earlier receipts minus all earlier committed spend (same rules as this report).",
    formula: "Received before period start − committed spend before period start",
    why: "A period surplus is not new money if prior periods already overspent.",
  },
  closing: {
    label: "Closing funds position",
    definition:
      "What is left after honouring this period’s committed spend. Negative means spend has overtaken funds received (including prior balance).",
    formula: "Balance brought forward + money received − committed spend",
    why: "The number a manager is accountable for at period close.",
  },
  fundUse: {
    label: "Share of funds used",
    definition:
      "Committed spend as a percentage of money received in this period only. It is not budget used, and it ignores the opening balance.",
    formula: "Committed spend ÷ money received this period",
    why: "Flags sites that spent more than they were given in the same window.",
  },
  budgetVar: {
    label: "Budget vs committed (to date)",
    definition:
      "Project budget set in the system minus all committed spend on that project to date. Missing if no budget was entered.",
    formula: "Project budget − lifetime committed spend",
    why: "Tells whether the site is still inside the approved envelope.",
  },
  netPosition: {
    label: "Company funds position",
    definition:
      "Lifetime money in minus lifetime committed spend, as at the chosen date. This is not a legal balance sheet of assets and liabilities.",
    formula: "All recorded income − all recorded committed spend, up to the as-of date",
    why: "Gives owners a single surplus/deficit of recorded site and office funds.",
  },
};

export function fundUsePercent(spent: number, received: number): number | null {
  if (!(received > 0)) return null;
  return Math.round((spent / received) * 100);
}

export function budgetVariance(budget: number | null | undefined, committed: number) {
  if (budget == null || !(budget > 0)) {
    return { hasBudget: false as const, remaining: null as number | null, pct: null as number | null, over: false };
  }
  const remaining = budget - committed;
  return {
    hasBudget: true as const,
    remaining,
    pct: Math.round((committed / budget) * 100),
    over: remaining < 0,
  };
}

export function ownerNames(managers: { name: string }[] | undefined): string {
  if (!managers?.length) return "No site manager assigned";
  return managers.map((m) => m.name).join(", ");
}

export function buildProjectExceptions(proj: {
  id: string;
  name: string;
  received: number;
  spent: number;
  amountDue?: number;
  budget?: number | null;
  lifetimeSpent?: number;
  currentManagers?: { name: string }[];
  missingReceipts?: number;
}): AccountabilityException[] {
  const owner = ownerNames(proj.currentManagers);
  const out: AccountabilityException[] = [];
  if (proj.spent > proj.received && proj.received >= 0) {
    out.push({
      id: `${proj.id}-over-funds`,
      severity: "critical",
      title: "Spent more than funds received this period",
      detail: `${proj.name} committed more cost than money logged as received in this period. The site manager should explain the source of the extra funds or the overrun.`,
      owner,
      projectName: proj.name,
      amount: proj.spent - proj.received,
    });
  }
  const lifetime = proj.lifetimeSpent ?? proj.spent;
  const bv = budgetVariance(proj.budget, lifetime);
  if (bv.hasBudget && bv.over) {
    out.push({
      id: `${proj.id}-over-budget`,
      severity: "critical",
      title: "Over approved project budget",
      detail: `${proj.name} committed spend is above the budget saved on the project. Remaining budget is negative.`,
      owner,
      projectName: proj.name,
      amount: Math.abs(bv.remaining || 0),
    });
  }
  if ((proj.amountDue || 0) > 0) {
    out.push({
      id: `${proj.id}-payables`,
      severity: "warning",
      title: "Unpaid supplier balances",
      detail: `${proj.name} still owes suppliers on purchases recorded this period. Committed spend already includes these amounts.`,
      owner,
      projectName: proj.name,
      amount: proj.amountDue,
    });
  }
  if (!proj.currentManagers?.length) {
    out.push({
      id: `${proj.id}-no-owner`,
      severity: "warning",
      title: "No accountable site manager",
      detail: `${proj.name} has no active assignment. Variances on this site have no named owner.`,
      projectName: proj.name,
    });
  }
  if ((proj.missingReceipts || 0) > 0) {
    out.push({
      id: `${proj.id}-receipts`,
      severity: "info",
      title: "Purchases without a receipt file",
      detail: `${proj.missingReceipts} purchase(s) on ${proj.name} have no uploaded receipt. Amounts are still included in spend.`,
      owner,
      projectName: proj.name,
    });
  }
  return out;
}

export function priorPeriodRange(start: Date, end: Date) {
  const duration = end.getTime() - start.getTime();
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - duration);
  return { prevStart, prevEnd };
}

export function varianceVsPrior(current: number, prior: number) {
  const delta = current - prior;
  const pct = prior === 0 ? (current === 0 ? 0 : null) : Math.round((delta / Math.abs(prior)) * 100);
  return { delta, pct, prior };
}
