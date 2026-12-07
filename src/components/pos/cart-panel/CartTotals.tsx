'use client';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { CreditCard, Check, Mic } from 'lucide-react';
import { cn } from '@/lib/utils';
import { paymentMethods } from './paymentMethods';

interface CartTotalsProps {
  paymentMethod: string;
  setPaymentMethod: (method: any) => void;
  customerName: string | null | undefined;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  isCartEmpty: boolean;
  onCheckout: () => void;
  onVoice?: () => void;
  formatPrice: (n: number) => string;
  t: (key: string) => string;
}

export function CartTotals({
  paymentMethod,
  setPaymentMethod,
  customerName,
  subtotal,
  discount,
  tax,
  total,
  isCartEmpty,
  onCheckout,
  onVoice,
  formatPrice,
  t,
}: CartTotalsProps) {
  const visibleMethods = paymentMethods.filter(({ method }) => method !== 'Due' || customerName);

  return (
    <div className="flex-none mt-auto bg-background border-t px-1.5 md:px-0 pt-1.5 md:pt-0 pb-20 lg:pb-0 shadow-[0_-8px_20px_-10px_rgba(0,0,0,0.12)] md:shadow-none z-10 shrink-0">

      <div className="p-1.5 md:p-3">
        <Label className="text-[9px] md:text-[10px] font-semibold text-muted-foreground mb-1 block uppercase tracking-wider">{t('payment_method')}</Label>
        <div className={cn("grid gap-1.5", visibleMethods.length === 3 ? "grid-cols-3" : "grid-cols-4")}>
          {visibleMethods.map(({ method, Icon, labelKey, tile }) => {
            const active = paymentMethod === method;
            return (
              <button
                key={method}
                type="button"
                onClick={() => setPaymentMethod(method)}
                aria-pressed={active}
                className={cn(
                  'relative flex flex-col items-center justify-center gap-1 min-w-0 rounded-xl border px-1 py-1 h-12 transition-all duration-200 touch-manipulation',
                  active
                    ? 'border-emerald-600 bg-emerald-500/10 shadow-sm shadow-emerald-500/10'
                    : 'border-border/60 bg-background hover:bg-muted/70 hover:border-emerald-500/30'
                )}
              >
                {active && (
                  <span className="absolute top-0.5 right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-emerald-600 shadow-sm">
                    <Check className="h-2 w-2 text-white" strokeWidth={3} />
                  </span>
                )}
                <span className={cn('flex h-6 w-6 items-center justify-center rounded-lg', tile)}>
                  <Icon aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2.25} />
                </span>
                <span className={cn(
                  'text-[9px] sm:text-[10px] font-semibold leading-none tracking-tight truncate w-full text-center',
                  active ? 'text-emerald-700 dark:text-emerald-400' : 'text-foreground/75'
                )}>
                  {t(labelKey as any)}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex justify-between text-[11px] md:text-xs mt-1.5 border-t pt-1">
          <span className="text-muted-foreground font-medium">{t('subtotal')}</span>
          <span className="font-semibold tabular-nums">{formatPrice(subtotal)}</span>
        </div>

        {discount > 0 && (
          <div className="flex justify-between items-center text-[11px] md:text-xs mt-0.5">
            <span className="text-muted-foreground font-medium">{t('discount')}</span>
            <span className="font-semibold text-destructive tabular-nums">-{formatPrice(discount)}</span>
          </div>
        )}

        {tax > 0 && (
          <div className="flex justify-between text-[11px] md:text-xs mt-0.5">
            <span className="text-muted-foreground font-medium">{t('tax')}</span>
            <span className="font-semibold tabular-nums">{formatPrice(tax)}</span>
          </div>
        )}

        <Separator className="my-1.5 md:my-2 bg-border/60" />

        <div className="flex flex-col gap-1.5">
          <div className="flex items-end justify-between">
            <span className="text-[10px] md:text-xs font-bold text-muted-foreground uppercase tracking-wider">{t('total')}</span>
            <span className="text-lg md:text-2xl font-black text-emerald-600 dark:text-emerald-400 tracking-tight tabular-nums">{formatPrice(total)}</span>
          </div>
          <div className="flex items-center gap-1.5">
            {onVoice && (
              <Button
                type="button"
                variant="outline"
                onClick={onVoice}
                className="h-10 w-10 md:h-12 md:w-12 rounded-lg md:rounded-xl p-0 shrink-0 border-emerald-500/40 bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20 dark:text-emerald-400 touch-manipulation"
                title="comam AI — ভয়েস বিলিং অ্যাসিস্ট্যান্ট (Alt+V)"
                aria-label="comam AI ভয়েস বিলিং"
              >
                <Mic className="w-5 h-5 md:w-5 md:h-5" />
              </Button>
            )}
            <Button
              size="lg"
              className={cn(
                "flex-1 h-10 md:h-12 text-sm md:text-base font-bold rounded-lg md:rounded-xl shadow-md md:shadow-lg transition-all duration-300 touch-manipulation flex items-center justify-center gap-1.5 btn-shimmer-overlay active:scale-[0.99]",
                isCartEmpty || total <= 0
                  ? "bg-muted text-muted-foreground shadow-none pointer-events-none"
                  : "bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600 hover:shadow-emerald-600/25 hover:-translate-y-0.5 active:translate-y-0"
              )}
              disabled={isCartEmpty || total <= 0}
              onClick={onCheckout}
            >
              <CreditCard className="w-4 h-4 md:w-5 md:h-5" />
              {t('complete_checkout')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
