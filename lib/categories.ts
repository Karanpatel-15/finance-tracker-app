export const CATEGORY_LABELS: Record<string, string> = {
  FOOD_AND_DRINK: 'Food & drink',
  GENERAL_MERCHANDISE: 'Shopping',
  TRANSPORTATION: 'Transportation',
  TRAVEL: 'Travel',
  ENTERTAINMENT: 'Entertainment',
  RENT_AND_UTILITIES: 'Rent & utilities',
  HOME_IMPROVEMENT: 'Home',
  MEDICAL: 'Medical',
  PERSONAL_CARE: 'Personal care',
  GENERAL_SERVICES: 'Services',
  GOVERNMENT_AND_NON_PROFIT: 'Gov & non-profit',
  BANK_FEES: 'Bank fees',
  LOAN_PAYMENTS: 'Loan payments',
  TRANSFER_IN: 'Transfer in',
  TRANSFER_OUT: 'Transfer out',
  INCOME: 'Income',
  UNCATEGORIZED: 'Uncategorized',
};

/** Categories that are not spending: moving money around or earning it. */
export const NON_SPEND = ['INCOME', 'TRANSFER_IN', 'TRANSFER_OUT', 'LOAN_PAYMENTS'];

export const SPEND_CATEGORIES = Object.keys(CATEGORY_LABELS).filter((c) => !NON_SPEND.includes(c));

export function categoryLabel(c: string | null | undefined): string {
  if (!c) return CATEGORY_LABELS.UNCATEGORIZED;
  return CATEGORY_LABELS[c] ?? c.toLowerCase().split('_').map((w) => w[0]?.toUpperCase() + w.slice(1)).join(' ');
}
