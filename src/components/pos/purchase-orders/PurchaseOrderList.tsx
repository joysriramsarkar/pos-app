'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Plus, Package, Clock, CheckCircle, Loader2, ShoppingCart, BarChart2,
} from 'lucide-react';
import type { PurchaseOrder, DateFilter } from './types';
import { getStatusBadge } from './utils';

interface PurchaseOrderListProps {
  totalOrders: number;
  pendingCount: number;
  receivedCount: number;
  totalValue: number;
  formatPrice: (value: number) => string;
  formatDate: (date: Date) => string;
  dateFilter: DateFilter;
  setDateFilter: (value: DateFilter) => void;
  customFrom: string;
  setCustomFrom: (value: string) => void;
  customTo: string;
  setCustomTo: (value: string) => void;
  statusFilter: string;
  setStatusFilter: (value: string) => void;
  loading: boolean;
  filteredOrders: PurchaseOrder[];
  onOpenDetail: (order: PurchaseOrder) => void;
  onNewOrder: () => void;
  onShowStatistics: () => void;
}

export function PurchaseOrderList({
  totalOrders,
  pendingCount,
  receivedCount,
  totalValue,
  formatPrice,
  formatDate,
  dateFilter,
  setDateFilter,
  customFrom,
  setCustomFrom,
  customTo,
  setCustomTo,
  statusFilter,
  setStatusFilter,
  loading,
  filteredOrders,
  onOpenDetail,
  onNewOrder,
  onShowStatistics,
}: PurchaseOrderListProps) {
  const t = useTranslations('PurchaseOrders');
  const tc = useTranslations('Common');

  return (
    <div className="h-full overflow-y-auto space-y-3 p-3 pb-24 md:space-y-4 md:p-6 lg:pb-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3">
        <div>
          <h1 className="text-xl font-bold md:text-2xl">{t('title')}</h1>
          <p className="text-xs text-muted-foreground md:text-sm">{t('subtitle')}</p>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={onShowStatistics}
            className="h-9 gap-1.5 px-2.5 text-xs border-indigo-200 text-indigo-600 hover:bg-indigo-50 dark:border-indigo-800 dark:text-indigo-400 md:h-10 md:gap-2 md:px-4 md:text-sm"
          >
            <BarChart2 className="h-4 w-4" />
            রিপোর্ট
          </Button>
          <Button size="sm" onClick={onNewOrder} className="h-9 gap-1.5 px-2.5 text-xs md:h-10 md:gap-2 md:px-4 md:text-sm">
            <Plus className="h-4 w-4" />
            {t('new_order')}
          </Button>
        </div>
      </div>

      {/* Stats — compact on mobile so the list is visible sooner */}
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-3">
        <Card>
          <CardContent className="p-2.5 md:p-4">
            <div className="flex items-center gap-1.5 md:gap-2">
              <ShoppingCart className="h-3.5 w-3.5 shrink-0 text-muted-foreground md:h-4 md:w-4" />
              <span className="truncate text-[11px] text-muted-foreground md:text-sm">{t('total_orders')}</span>
            </div>
            <p className="mt-0.5 text-lg font-bold leading-tight tabular-nums md:mt-1 md:text-2xl">{totalOrders}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2.5 md:p-4">
            <div className="flex items-center gap-1.5 md:gap-2">
              <Clock className="h-3.5 w-3.5 shrink-0 text-yellow-500 md:h-4 md:w-4" />
              <span className="truncate text-[11px] text-muted-foreground md:text-sm">{t('pending')}</span>
            </div>
            <p className="mt-0.5 text-lg font-bold leading-tight text-yellow-600 tabular-nums md:mt-1 md:text-2xl">{pendingCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2.5 md:p-4">
            <div className="flex items-center gap-1.5 md:gap-2">
              <CheckCircle className="h-3.5 w-3.5 shrink-0 text-green-500 md:h-4 md:w-4" />
              <span className="truncate text-[11px] text-muted-foreground md:text-sm">{t('received')}</span>
            </div>
            <p className="mt-0.5 text-lg font-bold leading-tight text-green-600 tabular-nums md:mt-1 md:text-2xl">{receivedCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-2.5 md:p-4">
            <div className="flex items-center gap-1.5 md:gap-2">
              <Package className="h-3.5 w-3.5 shrink-0 text-muted-foreground md:h-4 md:w-4" />
              <span className="truncate text-[11px] text-muted-foreground md:text-sm">{t('total_value')}</span>
            </div>
            <p className="mt-0.5 truncate text-base font-bold leading-tight tabular-nums md:mt-1 md:text-2xl">{formatPrice(totalValue)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters — two compact rows; horizontal scroll instead of wrapping */}
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-2 md:gap-4 p-2 md:p-3 bg-muted/40 rounded-xl border border-border/40">
        <div className="flex flex-col gap-1.5 md:gap-2 flex-1 w-full min-w-0">
          <div className="flex items-center gap-2 min-w-0 overflow-x-auto no-scrollbar md:flex-wrap md:overflow-visible">
            <span className="shrink-0 text-[10px] font-semibold text-muted-foreground md:text-xs">তারিখ ফিল্টার:</span>
            <div className="flex gap-1 shrink-0 md:flex-wrap">
              {[
                { value: 'all', label: 'সব সময়' },
                { value: 'today', label: 'আজ' },
                { value: 'weekly', label: 'সাপ্তাহিক' },
                { value: 'monthly', label: 'মাসিক' },
                { value: 'custom', label: 'কাস্টম' },
              ].map((d) => (
                <Button
                  key={d.value}
                  variant={dateFilter === d.value ? 'default' : 'outline'}
                  size="sm"
                  className="h-7 shrink-0 px-2 text-[10px] md:h-8 md:px-3 md:text-xs"
                  onClick={() => setDateFilter(d.value as DateFilter)}
                >
                  {d.label}
                </Button>
              ))}
            </div>
          </div>

          {dateFilter === 'custom' && (
            <div className="flex flex-wrap items-center gap-2 mt-0.5 md:mt-1.5 border-t pt-1.5 border-dashed border-border/60">
              <div className="flex items-center gap-1.5">
                <Label className="text-[10px] text-muted-foreground md:text-xs">থেকে:</Label>
                <Input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="h-7 w-[130px] text-[10px] md:h-8 md:w-[140px] md:text-xs"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <Label className="text-[10px] text-muted-foreground md:text-xs">পর্যন্ত:</Label>
                <Input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="h-7 w-[130px] text-[10px] md:h-8 md:w-[140px] md:text-xs"
                  max={new Date().toISOString().split('T')[0]}
                />
              </div>
            </div>
          )}
        </div>

        {/* Vertical divider on desktop */}
        <div className="hidden md:block self-stretch w-px bg-border/60" />

        <div className="flex items-center gap-2 min-w-0 overflow-x-auto no-scrollbar md:pl-2 md:flex-wrap md:overflow-visible shrink-0">
          <span className="shrink-0 text-[10px] font-semibold text-muted-foreground md:text-xs">অবস্থা ফিল্টার:</span>
          <div className="flex gap-1 shrink-0 md:flex-wrap">
            {['সব', 'পেন্ডিং', 'অর্ডার করা', 'প্রাপ্ত', 'বাতিল'].map((status) => (
              <Button
                key={status}
                variant={statusFilter === status ? 'default' : 'outline'}
                size="sm"
                className="h-7 shrink-0 px-2 text-[10px] md:h-8 md:px-3 md:text-xs"
                onClick={() => setStatusFilter(status)}
              >
                {status}
              </Button>
            ))}
          </div>
        </div>
      </div>

      {/* Order List */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          <span className="ml-2 text-muted-foreground">{tc('loading')}</span>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
          <Package className="h-12 w-12 mb-2 opacity-50" />
          <p>{t('no_orders')}</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {filteredOrders.map((order) => (
            <Card
              key={order.id}
              className="hover:shadow-md transition-shadow cursor-pointer"
              onClick={() => onOpenDetail(order)}
            >
              <CardContent className="p-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-mono text-sm font-bold">{order.orderNumber}</span>
                      {getStatusBadge(order.status)}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {order.supplier?.name || t('no_supplier')}
                      {' • '}
                      {t('items_count', { count: order.items.length })}
                    </p>
                    {order.expectedDate && (
                      <p className="text-xs text-muted-foreground">
                        {t('expected_date')}: {formatDate(new Date(order.expectedDate))}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-lg font-bold">{formatPrice(order.totalAmount)}</span>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(new Date(order.createdAt))}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
