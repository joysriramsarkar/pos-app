'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { v4 as uuidv4 } from 'uuid';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PackagePlus, Loader2, Wand2 } from 'lucide-react';
import { toast } from 'sonner';
import { useProductsStore, useSyncStore } from '@/stores/pos-store';
import { ProductsDB, SyncQueueDB } from '@/lib/offline/indexeddb';
import { useNumberFormat } from '@/hooks/use-number-format';
import { convertBengaliToEnglishNumerals } from '@/lib/utils';
import type { Product } from '@/types/pos';

interface SelectedStockUpdateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: Product[];
  onSuccess?: () => void;
}

/**
 * Mobile-friendly bulk stock entry for the products picked in the stock list.
 * Each selected product gets its own quantity field so a mixed cart/stock
 * delivery can be recorded in one pass, instead of opening the single-product
 * dialog once per item.
 */
export function SelectedStockUpdateDialog({
  open,
  onOpenChange,
  products,
  onSuccess,
}: SelectedStockUpdateDialogProps) {
  const t = useTranslations('Stock');
  const tc = useTranslations('Common');
  const locale = useLocale();
  const { formatNumber } = useNumberFormat();
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [commonQuantity, setCommonQuantity] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const updateProductStock = useProductsStore((state) => state.updateProductStock);
  const isOnline = useSyncStore((state) => state.isOnline);
  const pendingCount = useSyncStore((state) => state.pendingCount);
  const setPendingCount = useSyncStore((state) => state.setPendingCount);

  useEffect(() => {
    if (open) {
      setQuantities({});
      setCommonQuantity('');
      setIsSubmitting(false);
    }
  }, [open]);

  const entries = useMemo(
    () =>
      products
        .map((product) => ({
          product,
          quantity: parseFloat(convertBengaliToEnglishNumerals(quantities[product.id] ?? '')) || 0,
        }))
        .filter((entry) => entry.quantity > 0),
    [products, quantities]
  );

  const handleApplyCommon = () => {
    const value = convertBengaliToEnglishNumerals(commonQuantity);
    if (!value || Number(value) <= 0) return;
    setQuantities(
      Object.fromEntries(products.map((product) => [product.id, value]))
    );
  };

  const handleSubmit = async () => {
    if (entries.length === 0) {
      toast.error(t('bulk_no_quantity'));
      return;
    }

    setIsSubmitting(true);
    let successCount = 0;
    let failedCount = 0;
    let queuedCount = 0;

    try {
      for (const { product, quantity } of entries) {
        if (isOnline) {
          try {
            const res = await fetch('/api/stock-entry', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                productId: product.id,
                quantity,
                purchasePrice: product.buyingPrice || 0,
                date: new Date().toISOString(),
                notes: 'Bulk stock update from selection',
              }),
            });

            if (!res.ok) {
              failedCount++;
              continue;
            }

            const json = await res.json().catch(() => null);
            updateProductStock(product.id, quantity);
            if (json?.data) {
              await ProductsDB.upsert(json.data);
            }
            successCount++;
          } catch {
            failedCount++;
          }
        } else {
          updateProductStock(product.id, quantity);
          ProductsDB.updateStock(product.id, quantity).catch(console.error);
          await SyncQueueDB.add({
            id: uuidv4(),
            entityType: 'Product',
            entityId: product.id,
            action: 'update',
            payload: JSON.stringify({ productId: product.id, quantityChange: quantity }),
            synced: false,
            retryCount: 0,
            createdAt: new Date(),
          });
          queuedCount++;
          successCount++;
        }
      }

      if (queuedCount > 0) {
        setPendingCount(pendingCount + queuedCount);
      }

      if (failedCount === 0) {
        toast.success(t('bulk_stock_success', { count: formatNumber(successCount) }));
      } else if (successCount === 0) {
        toast.error(t('bulk_stock_failed'));
      } else {
        toast.warning(t('bulk_stock_partial', { success: formatNumber(successCount), failed: formatNumber(failedCount) }));
      }

      if (successCount > 0) {
        onSuccess?.();
        onOpenChange(false);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !isSubmitting && onOpenChange(next)}>
      <DialogContent className="w-[calc(100vw-1rem)] sm:max-w-md max-h-[90dvh] p-0 gap-0 flex flex-col overflow-hidden">
        <DialogHeader className="shrink-0 border-b px-4 py-3 pr-10">
          <DialogTitle className="flex items-center gap-2 text-base">
            <PackagePlus className="h-4 w-4 text-emerald-600" />
            {t('bulk_add_stock_title')}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {t('bulk_add_stock_desc', { count: formatNumber(products.length) })}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 space-y-3">
          <div className="rounded-lg border bg-muted/30 p-2.5 space-y-2">
            <Label htmlFor="bulk-common-qty" className="text-xs">
              {t('apply_same_quantity')}
            </Label>
            <div className="flex items-center gap-2">
              <Input
                id="bulk-common-qty"
                inputMode="decimal"
                value={commonQuantity}
                onChange={(event) => setCommonQuantity(convertBengaliToEnglishNumerals(event.target.value))}
                placeholder="0"
                className="h-9 flex-1"
                disabled={isSubmitting}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 shrink-0 gap-1.5"
                onClick={handleApplyCommon}
                disabled={isSubmitting || !commonQuantity}
              >
                <Wand2 className="h-3.5 w-3.5" />
                {t('apply_to_all')}
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            {products.map((product) => (
              <div
                key={product.id}
                className="flex items-center gap-3 rounded-lg border p-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {locale === 'bn'
                      ? (product.nameBn || product.name)
                      : (product.name || product.nameBn)}
                  </p>
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    {t('current_stock_label')}: {formatNumber(product.currentStock)} {product.unit}
                  </p>
                </div>
                <Input
                  inputMode="decimal"
                  value={quantities[product.id] ?? ''}
                  onChange={(event) =>
                    setQuantities((prev) => ({
                      ...prev,
                      [product.id]: convertBengaliToEnglishNumerals(event.target.value),
                    }))
                  }
                  placeholder="0"
                  className="h-9 w-20 shrink-0 text-right tabular-nums"
                  disabled={isSubmitting}
                  aria-label={`${t('quantity')} ${product.name}`}
                />
                <span className="w-10 shrink-0 truncate text-[11px] text-muted-foreground">
                  {product.unit}
                </span>
              </div>
            ))}
          </div>

          {entries.length > 0 && (
            <p className="text-xs text-muted-foreground">
              {t('bulk_total_items', { count: formatNumber(entries.length) })}
            </p>
          )}
        </div>

        <DialogFooter className="shrink-0 border-t bg-background px-4 py-3 gap-2">
          <Button
            type="button"
            variant="outline"
            className="flex-1 sm:flex-none"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            {tc('cancel')}
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting || entries.length === 0}
            className="flex-1 sm:flex-none bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600 gap-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t('saving')}
              </>
            ) : (
              t('bulk_add_stock_btn', { count: formatNumber(entries.length) })
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default SelectedStockUpdateDialog;
