'use client';

import { useState, useEffect } from 'react';
import { useDebouncedSearch } from '@/hooks/use-debounced-search';
import { useTranslations } from 'next-intl';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { useNumberFormat } from '@/hooks/use-number-format';
import { useSalesStore } from '@/stores/pos-store';
import { SalesDB } from '@/lib/offline/indexeddb';
import { TransactionFilters } from './TransactionFilters';
import { TransactionTable } from './TransactionTable';
import { TransactionDetailsDialog } from './TransactionDetailsDialog';
import { Transaction, PaginationData } from './types';
import RefundDialog from '@/components/pos/RefundDialog';
import { newIdempotencyKey } from '@/lib/idempotency-key';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Loader2 } from 'lucide-react';

export function TransactionHistory() {
  const t = useTranslations('TransactionHistory');
  const { formatNumber } = useNumberFormat();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  // Debounced search: input is instant, API fires 400ms after typing stops
  const { inputValue: searchInput, searchQuery, setInputValue: setSearchInput, clearSearch: clearSearchInput } = useDebouncedSearch('', 400);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterPaymentMethod, setFilterPaymentMethod] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState<PaginationData | null>(null);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [showRefundDialog, setShowRefundDialog] = useState(false);
  const [refundSale, setRefundSale] = useState<Transaction | null>(null);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [pendingCancelStatus, setPendingCancelStatus] = useState<'Cancelled' | null>(null);
  const { toast } = useToast();
  
  // ✅ Watch store sales and refresh when new sales are added
  const sales = useSalesStore((state) => state.sales);
  
  useEffect(() => {
    // Reset to page 1 and refresh when store sales change (new sale added)
    setCurrentPage(1);
    setRefreshKey(prev => prev + 1);
  }, [sales]);

  useEffect(() => {
    const fetchTransactions = async () => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams();
        params.append('page', currentPage.toString());
        params.append('limit', '100');

        if (searchQuery) {
          params.append('invoiceNumber', searchQuery);
        }

        if (filterStatus !== 'all') {
          params.append('status', filterStatus);
        }

        const response = await fetch(`/api/sales?${params.toString()}`, { cache: 'no-store' });
        if (!response.ok) {
          throw new Error(t('error'));
        }

        const data = await response.json();
        if (data.success) {
          const apiTransactions = data.data.map((sale: any) => ({
            ...sale,
            createdAt: new Date(sale.createdAt),
            totalAmount: Number(sale.totalAmount ?? 0),
            amountPaid: Number(sale.amountPaid ?? 0),
            discount: Number(sale.discount ?? 0),
            tax: Number(sale.tax ?? 0),
            items: (sale.items || []).map((item: any) => ({
              ...item,
              quantity: Number(item.quantity ?? 0),
              unitPrice: Number(item.unitPrice ?? 0),
              totalPrice: Number(item.totalPrice ?? 0),
            })),
          }));
          
          // Merge local store sales that might not be synced yet if we are on the first page
          let mergedTransactions = [...apiTransactions];
          if (currentPage === 1 && !searchQuery && filterStatus === 'all' && filterPaymentMethod === 'all') {
            const apiIds = new Set(apiTransactions.map((t: Transaction) => t.id));
            let localSales: any[] = useSalesStore.getState().sales || [];
            try {
              const idbSales = await SalesDB.getAll();
              if (idbSales && idbSales.length > 0) {
                const map = new Map<string, any>();
                for (const s of idbSales) map.set(s.id, s);
                for (const s of localSales) map.set(s.id, s);
                localSales = Array.from(map.values());
              }
            } catch {
              // fallback to in-memory store
            }
            
            // Only prepend local sales that are not in the API response
            const localUnsynced = localSales
              .filter(ls => ls && ls.id && !apiIds.has(ls.id))
              .map(ls => ({
                ...ls,
                createdAt: new Date(ls.createdAt || Date.now()),
                totalAmount: Number(ls.totalAmount ?? 0),
                amountPaid: Number(ls.amountPaid ?? 0),
                items: (ls.items || []).map((item: any) => ({
                  ...item,
                  quantity: Number(item.quantity ?? 0),
                  unitPrice: Number(item.unitPrice ?? 0),
                  totalPrice: Number(item.totalPrice ?? 0),
                })),
              } as unknown as Transaction));
              
            mergedTransactions = [...localUnsynced, ...apiTransactions];
          }

          setTransactions(mergedTransactions);
          setPagination(data.pagination);
        }
      } catch (error) {
        console.error('Error fetching transactions:', error);
        toast({
          variant: 'destructive',
          title: t('error'),
          description: t('error'),
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchTransactions();
  }, [currentPage, searchQuery, filterStatus, filterPaymentMethod, refreshKey, toast, t]);

  const handleViewDetails = (transaction: Transaction) => {
    setSelectedTransaction(transaction);
    setIsDetailOpen(true);
  };

  const handleExportTransaction = (transaction: Transaction) => {
    const data = JSON.stringify(transaction, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `transaction-${transaction.invoiceNumber}.json`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const handleUpdateSaleStatus = async (status: 'Cancelled' | 'Refunded') => {
    if (!selectedTransaction) return;
    if (status === 'Refunded') {
      setIsDetailOpen(false);
      setRefundSale(selectedTransaction);
      setShowRefundDialog(true);
      return;
    }
    // Show proper confirmation dialog instead of window.confirm
    if (status === 'Cancelled') {
      setPendingCancelStatus('Cancelled');
      setCancelConfirmOpen(true);
      return;
    }
  };

  const handleConfirmCancel = async () => {
    if (!selectedTransaction || !pendingCancelStatus) return;
    setCancelConfirmOpen(false);
    const status = pendingCancelStatus;
    setPendingCancelStatus(null);

    setIsLoading(true);
    try {
      const response = await fetch('/api/sales', {
        method: 'PUT',
        // MP-32: a cancel/refund retry must not restore stock twice.
        headers: { 'Content-Type': 'application/json', 'X-Idempotency-Key': newIdempotencyKey() },
        body: JSON.stringify({
          id: selectedTransaction.id,
          status,
          reason: `${status} from transaction history`,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data?.error || 'Unable to update sale status');
      }

      const updatedTransaction = {
        ...selectedTransaction,
        status,
      };

      setSelectedTransaction(updatedTransaction);
      setTransactions((prev) =>
        prev.map((t) => t.id === updatedTransaction.id ? updatedTransaction : t)
      );
      setRefreshKey(k => k + 1);

      toast({
        title: 'সফল',
        description: `অর্ডার সফলভাবে ${status === 'Cancelled' ? 'বাতিল' : 'রিফান্ড'} করা হয়েছে`,
      });
    } catch (error) {
      console.error('Failed to update sale status:', error);
      toast({
        variant: 'destructive',
        title: t('error'),
        description: error instanceof Error ? error.message : t('error'),
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetFilters = () => {
    clearSearchInput();
    setFilterStatus('all');
    setFilterPaymentMethod('all');
    setCurrentPage(1);
  };

  return (
    <div className="flex flex-col h-full gap-2 md:gap-3 px-2 md:px-3 pt-2 md:pt-3 pb-20 lg:pb-3 overflow-hidden min-h-0 min-w-0 w-full max-w-full">
      <div className="space-y-0.5 shrink-0">
        <h1 className="text-base md:text-xl font-bold">{t('title')}</h1>
        <p className="hidden md:block text-xs text-muted-foreground">{t('subtitle')}</p>
      </div>

      <TransactionFilters
        searchQuery={searchInput}
        setSearchQuery={(q) => {
          setSearchInput(q);
          setCurrentPage(1);
        }}
        filterStatus={filterStatus}
        setFilterStatus={(s) => {
          setFilterStatus(s);
          setCurrentPage(1);
        }}
        filterPaymentMethod={filterPaymentMethod}
        setFilterPaymentMethod={(m) => {
          setFilterPaymentMethod(m);
          setCurrentPage(1);
        }}
        onReset={handleResetFilters}
      />

      <Card className="flex-1 flex flex-col min-h-0 overflow-hidden py-0 gap-0">
        <CardHeader className="border-b shrink-0 px-3 py-2 md:px-4 md:py-2.5">
          <CardTitle className="text-sm md:text-base">{t('transactions')}</CardTitle>
          <CardDescription className="text-[10px] md:text-xs">
            {pagination && `${t('showing')} ${formatNumber(transactions.length)} ${t('of')} ${formatNumber(pagination.total)} ${t('transactions')}`}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex-1 p-0 overflow-hidden flex flex-col min-h-0">
          {isLoading ? (
            <div className="flex items-center justify-center flex-1">
              <div className="text-muted-foreground">{t('loading_transactions')}</div>
            </div>
          ) : transactions.length === 0 ? (
            <div className="flex items-center justify-center flex-1">
              <div className="text-muted-foreground">{t('no_transactions')}</div>
            </div>
          ) : (
            <TransactionTable
              transactions={transactions}
              onViewDetails={handleViewDetails}
              onExport={handleExportTransaction}
            />
          )}
        </CardContent>
      </Card>

      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between shrink-0 gap-2" data-keyboard-hide>
          <div className="text-[10px] sm:text-xs text-muted-foreground">
            {t('page')} {formatNumber(pagination.page)} {t('of')} {formatNumber(pagination.totalPages)}
          </div>
          <div className="flex gap-1.5">
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs touch-manipulation"
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
            >
              {t('previous')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs touch-manipulation"
              onClick={() => setCurrentPage(Math.min(pagination.totalPages, currentPage + 1))}
              disabled={currentPage === pagination.totalPages}
            >
              {t('next')}
            </Button>
          </div>
        </div>
      )}

      <TransactionDetailsDialog
        transaction={selectedTransaction}
        isOpen={isDetailOpen}
        onOpenChange={setIsDetailOpen}
        onUpdateStatus={handleUpdateSaleStatus}
      />

      <RefundDialog
        open={showRefundDialog}
        onOpenChange={setShowRefundDialog}
        sale={refundSale ? {
          id: refundSale.id,
          invoiceNumber: refundSale.invoiceNumber,
          customerId: refundSale.customer?.id || null,
          totalAmount: refundSale.totalAmount ?? 0,
          amountPaid: refundSale.amountPaid ?? 0,
          paymentMethod: refundSale.paymentMethod,
          items: refundSale.items.map(item => ({
            id: item.id,
            productId: item.productId,
            productName: item.productName,
            quantity: item.quantity ?? 0,
            unitPrice: item.unitPrice ?? 0,
            totalPrice: item.totalPrice ?? 0,
            unit: item.unit || 'pcs',
          })),
        } : null}
        onSuccess={() => {
          setRefreshKey(k => k + 1);
        }}
      />

      {/* Cancel Order Confirmation Dialog */}
      <Dialog open={cancelConfirmOpen} onOpenChange={setCancelConfirmOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>অর্ডার বাতিল নিশ্চিত করুন</DialogTitle>
            <DialogDescription>
              এই অর্ডারটি বাতিল করলে পূর্বাবস্থায় ফেরানো যাবে না।
              {selectedTransaction && (
                <span className="block mt-1 font-medium">
                  ইনভয়েস: {selectedTransaction.invoiceNumber}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => { setCancelConfirmOpen(false); setPendingCancelStatus(null); }}
            >
              না, রাখুন
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmCancel}
              disabled={isLoading}
            >
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              হ্যাঁ, বাতিল করুন
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
