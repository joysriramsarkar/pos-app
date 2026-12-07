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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Users,
  IndianRupee,
  FileText,
  Edit,
  PlusCircle,
  ArrowUpFromLine,
  ShoppingBag,
  Search,
  X,
  ChevronRight,
  MoreHorizontal,
} from 'lucide-react';
import type { Customer } from '@/types/pos';
import { cn } from '@/lib/utils';
import { toMoneyNumber } from '@/lib/money';
import { useTranslations } from 'next-intl';
import { useNumberFormat } from '@/hooks/use-number-format';
import { getInitialsBg } from './parties-utils';
import { useViewportResizeKey } from '@/hooks/use-viewport-resize-key';
import { Virtuoso } from 'react-virtuoso';

interface CustomersPanelProps {
  customers: Customer[];
  formatPrice: (value: number | string | null | undefined) => string;
  onEdit: (customer: Customer) => void;
  onViewLedger: (customer: Customer) => void;
  onViewDetails: (customer: Customer) => void;
  onRecordPrepayment: (customer: Customer) => void;
  onRecordDueEntry: (customer: Customer) => void;
  onWithdraw: (customer: Customer) => void;
  onRecordPayment: (customer: Customer) => void;
  searchInput: string;
  onSearchChange: (v: string) => void;
  onClearSearch: () => void;
  sortValue: string;
  onSortChange: (v: string) => void;
}

interface CustomerCardProps {
  index?: number;
  customer: Customer;
  formatPrice: (value: number | string | null | undefined) => string;
  t: any;
  onEdit: (customer: Customer) => void;
  onViewLedger: (customer: Customer) => void;
  onViewDetails: (customer: Customer) => void;
  onRecordPrepayment: (customer: Customer) => void;
  onRecordDueEntry: (customer: Customer) => void;
  onWithdraw: (customer: Customer) => void;
  onRecordPayment: (customer: Customer) => void;
}

const CustomerCard = React.memo(function CustomerCard({
  index,
  customer,
  formatPrice,
  t,
  onEdit,
  onViewLedger,
  onViewDetails,
  onRecordPrepayment,
  onRecordDueEntry,
  onWithdraw,
  onRecordPayment,
}: CustomerCardProps) {
  const { isBn } = useNumberFormat();
  const primaryName = !isBn && customer.nameEn ? customer.nameEn : customer.name;
  const secondaryName = !isBn && customer.nameEn ? customer.name : customer.nameEn;
  const initials = primaryName.charAt(0).toUpperCase();
  const avatarColor = getInitialsBg(primaryName);
  const isDue = toMoneyNumber(customer.totalDue) > 0;
  const isPrepaid = toMoneyNumber(customer.prepaidBalance) > 0;
  const meta = [
    secondaryName && secondaryName !== primaryName ? secondaryName : null,
    customer.phone || t('no_phone'),
  ].filter(Boolean).join(' · ');

  return (
    <div data-index={index} className="px-2 pb-1.5 md:px-2.5">
      <Card className="py-0 gap-0 overflow-hidden border-border/60 hover:shadow-sm transition-shadow duration-200">
        <CardContent className="p-2 md:p-2.5">
          <button
            type="button"
            onClick={() => onViewDetails(customer)}
            className="w-full flex items-center gap-2 text-left min-w-0 rounded-md touch-manipulation"
            aria-label={`${primaryName} — ${t('purchase_details')}`}
          >
            <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center font-bold text-[12px] shrink-0 shadow-sm", avatarColor)}>
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-bold text-[12px] md:text-sm text-foreground truncate leading-tight" title={primaryName}>{primaryName}</h3>
              <p className="text-[9px] md:text-[10px] text-muted-foreground truncate leading-tight mt-0.5" title={meta}>{meta}</p>
            </div>
            {isDue ? (
              <Badge variant="destructive" className="font-bold text-[9px] md:text-[10px] px-1.5 py-0 h-5 shrink-0">
                {formatPrice(customer.totalDue)}
              </Badge>
            ) : isPrepaid ? (
              <Badge variant="outline" className="bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/40 font-bold text-[9px] px-1.5 py-0 h-5 shrink-0">
                {formatPrice(customer.prepaidBalance)}
              </Badge>
            ) : null}
            <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/50 shrink-0" />
          </button>

          <div className="flex items-center gap-1.5 mt-1.5">
            <Button
              variant="outline"
              size="sm"
              className="flex-1 h-7 text-[10px] gap-1 px-1.5 touch-manipulation text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/40 hover:bg-emerald-50 dark:hover:bg-emerald-950/20"
              onClick={() => isDue ? onRecordPayment(customer) : onRecordPrepayment(customer)}
            >
              <IndianRupee className="w-3 h-3" />
              <span>{isDue ? t('payment') : t('prepayment')}</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-7 text-[10px] gap-1 px-2 touch-manipulation"
              onClick={() => onViewLedger(customer)}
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
                <DropdownMenuItem onClick={() => onEdit(customer)}>
                  <Edit className="w-3.5 h-3.5 mr-2" />
                  {t('edit')}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onViewDetails(customer)}>
                  <ShoppingBag className="w-3.5 h-3.5 mr-2" />
                  {t('purchase_details')}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {isDue && (
                  <DropdownMenuItem onClick={() => onRecordPayment(customer)}>
                    <IndianRupee className="w-3.5 h-3.5 mr-2" />
                    {t('payment')}
                  </DropdownMenuItem>
                )}
                {!isDue && (
                  <DropdownMenuItem onClick={() => onRecordPrepayment(customer)}>
                    <PlusCircle className="w-3.5 h-3.5 mr-2" />
                    {t('prepayment')}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => onRecordDueEntry(customer)}>
                  <PlusCircle className="w-3.5 h-3.5 mr-2" />
                  {t('due_entry')}
                </DropdownMenuItem>
                {isPrepaid && (
                  <DropdownMenuItem onClick={() => onWithdraw(customer)}>
                    <ArrowUpFromLine className="w-3.5 h-3.5 mr-2" />
                    {t('withdraw')}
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

export function CustomersPanel({
  customers,
  formatPrice,
  onEdit,
  onViewLedger,
  onViewDetails,
  onRecordPrepayment,
  onRecordDueEntry,
  onWithdraw,
  onRecordPayment,
  searchInput,
  onSearchChange,
  onClearSearch,
  sortValue,
  onSortChange,
}: CustomersPanelProps) {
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
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Customer Cards Virtualized */}
      <div className="flex-1 min-h-0 overflow-hidden relative">
        {customers.length === 0 ? (
          <div className="text-center py-8">
            <Users className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-[11px] text-muted-foreground">{t('no_customers')}</p>
          </div>
        ) : (
          <Virtuoso
            key={`customers-${viewportKey}`}
            style={{ height: '100%' }}
            data={customers}
            components={{
              Footer: () => <div className="h-20 md:h-6" />,
            }}
            itemContent={(index, customer) => (
              <CustomerCard
                key={customer.id}
                index={index}
                customer={customer}
                formatPrice={formatPrice}
                t={t}
                onEdit={onEdit}
                onViewLedger={onViewLedger}
                onViewDetails={onViewDetails}
                onRecordPrepayment={onRecordPrepayment}
                onRecordDueEntry={onRecordDueEntry}
                onWithdraw={onWithdraw}
                onRecordPayment={onRecordPayment}
              />
            )}
          />
        )}
      </div>
    </div>
  );
}
