'use client';

import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Users,
  IndianRupee,
  FileText,
  Edit,
  PlusCircle,
  Search,
  X,
  MoreHorizontal,
} from 'lucide-react';
import type { Supplier } from '@/types/pos';
import { cn } from '@/lib/utils';
import { toMoneyNumber } from '@/lib/money';
import { useTranslations } from 'next-intl';
import { useNumberFormat } from '@/hooks/use-number-format';
import { getInitialsBg } from './parties-utils';
import type { SupplierWithBalances } from './types';
import { useViewportResizeKey } from '@/hooks/use-viewport-resize-key';
import { Virtuoso } from 'react-virtuoso';

interface SuppliersPanelProps {
  suppliers: Supplier[];
  formatPrice: (value: number | string | null | undefined) => string;
  onEdit: (supplier: Supplier) => void;
  onViewLedger: (supplier: Supplier) => void;
  onRecordDueEntry: (supplier: Supplier) => void;
  onRecordPayment: (supplier: Supplier) => void;
  searchInput: string;
  onSearchChange: (v: string) => void;
  onClearSearch: () => void;
  sortValue: string;
  onSortChange: (v: string) => void;
}

interface SupplierCardProps {
  index?: number;
  supplier: Supplier;
  formatPrice: (value: number | string | null | undefined) => string;
  t: any;
  onEdit: (supplier: Supplier) => void;
  onViewLedger: (supplier: Supplier) => void;
  onRecordDueEntry: (supplier: Supplier) => void;
  onRecordPayment: (supplier: Supplier) => void;
}

const SupplierCard = React.memo(function SupplierCard({
  index,
  supplier,
  formatPrice,
  t,
  onEdit,
  onViewLedger,
  onRecordDueEntry,
  onRecordPayment,
}: SupplierCardProps) {
  const { isBn } = useNumberFormat();
  const s = supplier as SupplierWithBalances;
  const primaryName = !isBn && supplier.nameEn ? supplier.nameEn : supplier.name;
  const secondaryName = !isBn && supplier.nameEn ? supplier.name : supplier.nameEn;
  const initials = primaryName.charAt(0).toUpperCase();
  const avatarColor = getInitialsBg(primaryName);
  const isDue = toMoneyNumber(s.totalDue || 0) > 0;
  const meta = [
    secondaryName && secondaryName !== primaryName ? secondaryName : null,
    supplier.phone || t('no_phone'),
  ].filter(Boolean).join(' · ');

  return (
    <div data-index={index} className="px-2 pb-1.5 md:px-2.5">
      <Card className="py-0 gap-0 overflow-hidden border-border/60 hover:shadow-sm transition-shadow duration-200">
        <CardContent className="p-2 md:p-2.5">
          <div className="w-full flex items-center gap-2 text-left min-w-0">
            <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center font-bold text-[12px] shrink-0 shadow-sm", avatarColor)}>
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-bold text-[12px] md:text-sm text-foreground truncate leading-tight" title={primaryName}>{primaryName}</h3>
              <p className="text-[9px] md:text-[10px] text-muted-foreground truncate leading-tight mt-0.5" title={meta}>{meta}</p>
            </div>
            {isDue && (
              <Badge variant="destructive" className="font-bold text-[9px] md:text-[10px] px-1.5 py-0 h-5 shrink-0">
                {formatPrice(Math.round(s.totalDue || 0))}
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-1.5 mt-1.5">
            <Button
              variant="outline"
              size="sm"
              className="flex-1 h-7 text-[10px] gap-1 px-1.5 touch-manipulation text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/40 hover:bg-emerald-50 dark:hover:bg-emerald-950/20"
              onClick={() => isDue ? onRecordPayment(supplier) : onRecordDueEntry(supplier)}
            >
              <IndianRupee className="w-3 h-3" />
              <span>{isDue ? t('payment') : t('due_entry')}</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-[10px] gap-1 px-2 touch-manipulation"
              onClick={() => onViewLedger(supplier)}
            >
              <FileText className="w-3 h-3" />
              <span>{t('ledger')}</span>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 w-7 p-0 shrink-0 touch-manipulation"
                  aria-label={`${primaryName} — আরও`}
                >
                  <MoreHorizontal className="w-3.5 h-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="text-xs">
                <DropdownMenuItem onClick={() => onEdit(supplier)}>
                  <Edit className="w-3.5 h-3.5 mr-2" />
                  {t('edit')}
                </DropdownMenuItem>
                {isDue ? (
                  <DropdownMenuItem onClick={() => onRecordDueEntry(supplier)}>
                    <PlusCircle className="w-3.5 h-3.5 mr-2" />
                    {t('due_entry')}
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onClick={() => onRecordPayment(supplier)}>
                    <IndianRupee className="w-3.5 h-3.5 mr-2" />
                    {t('payment')}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CardContent>
      </Card>
    </div>
  );
});

export function SuppliersPanel({
  suppliers,
  formatPrice,
  onEdit,
  onViewLedger,
  onRecordDueEntry,
  onRecordPayment,
  searchInput,
  onSearchChange,
  onClearSearch,
  sortValue,
  onSortChange,
}: SuppliersPanelProps) {
  const t = useTranslations('Parties');
  const viewportKey = useViewportResizeKey();

  return (
    <div className="flex flex-col h-full w-full min-h-0">
      {/* Search + sort on a single compact row */}
      <div className="px-2 py-1.5 border-b bg-background flex items-center gap-1.5 shrink-0">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
          <Input
            placeholder={t('search_placeholder')}
            value={searchInput}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-8 h-8 text-[11px] pr-8"
          />
          {searchInput && (
            <Button
              variant="ghost"
              size="sm"
              className="absolute right-0.5 top-1/2 -translate-y-1/2 h-6 w-6 p-0 touch-manipulation"
              onClick={onClearSearch}
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
        <div className="w-[118px] sm:w-[190px] shrink-0">
          <Select value={sortValue} onValueChange={onSortChange}>
            <SelectTrigger className="w-full h-8 text-[10px] px-2 bg-background">
              <SelectValue placeholder={t('sort_by') || 'Sort By'} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name-asc">{t('sort_name_asc') || 'Name (A-Z)'}</SelectItem>
              <SelectItem value="name-desc">{t('sort_name_desc') || 'Name (Z-A)'}</SelectItem>
              <SelectItem value="due-desc">{t('sort_due_desc') || 'Dues (High to Low)'}</SelectItem>
              <SelectItem value="due-asc">{t('sort_due_asc') || 'Dues (Low to High)'}</SelectItem>
              <SelectItem value="purchases-desc">{t('sort_purchases_desc') || 'Total Purchases (High to Low)'}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Supplier Cards Virtualized */}
      <div className="flex-1 min-h-0 overflow-hidden relative">
        {suppliers.length === 0 ? (
          <div className="text-center py-8">
            <Users className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-[11px] text-muted-foreground">{t('no_suppliers')}</p>
          </div>
        ) : (
          <Virtuoso
            key={`suppliers-${viewportKey}`}
            style={{ height: '100%' }}
            data={suppliers}
            components={{
              Footer: () => <div className="h-20 md:h-6" />,
            }}
            itemContent={(index, supplier) => (
              <SupplierCard
                key={supplier.id}
                index={index}
                supplier={supplier}
                formatPrice={formatPrice}
                t={t}
                onEdit={onEdit}
                onViewLedger={onViewLedger}
                onRecordDueEntry={onRecordDueEntry}
                onRecordPayment={onRecordPayment}
              />
            )}
          />
        )}
      </div>
    </div>
  );
}
