import type { LucideIcon } from 'lucide-react';
import { Banknote, Clock, QrCode, Split, Wallet } from 'lucide-react';
import type { PaymentMethod } from '@/types/pos';
import { cn } from '@/lib/utils';

export type PaymentMethodMeta = {
  method: PaymentMethod;
  Icon: LucideIcon;
  labelKey: string;
  /** Tinted tile behind the glyph — keeps icon contrast readable in both themes. */
  tile: string;
};

export const paymentMethods: PaymentMethodMeta[] = [
  {
    method: 'Cash',
    Icon: Banknote,
    labelKey: 'cash',
    tile: 'bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
  },
  {
    method: 'UPI',
    Icon: QrCode,
    labelKey: 'upi',
    tile: 'bg-sky-500/10 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400',
  },
  {
    method: 'Mixed',
    Icon: Split,
    labelKey: 'mixed',
    tile: 'bg-violet-500/10 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400',
  },
  {
    method: 'Due',
    Icon: Clock,
    labelKey: 'due_payment',
    tile: 'bg-amber-500/10 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
  },
];

const prepaidMeta: PaymentMethodMeta = {
  method: 'Prepaid',
  Icon: Wallet,
  labelKey: 'prepaid',
  tile: 'bg-green-500/10 text-green-600 dark:bg-green-500/15 dark:text-green-400',
};

export function PaymentMethodIcon({
  method,
  className,
  iconClassName,
}: {
  method: string;
  className?: string;
  iconClassName?: string;
}) {
  const meta = method === 'Prepaid' ? prepaidMeta : paymentMethods.find((m) => m.method === method);
  if (!meta) return null;

  const Icon = meta.Icon;
  return (
    <span
      aria-hidden="true"
      className={cn('inline-flex items-center justify-center rounded-md', meta.tile, className)}
    >
      <Icon className={cn('h-3.5 w-3.5', iconClassName)} strokeWidth={2.25} />
    </span>
  );
}
