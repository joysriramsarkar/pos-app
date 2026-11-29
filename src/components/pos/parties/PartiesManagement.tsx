'use client';

import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Users,
  UserPlus,
  Search,
  X,
} from 'lucide-react';
import type { PartyType } from './parties-utils';
import { CustomersPanel } from './CustomersPanel';
import { SuppliersPanel } from './SuppliersPanel';
import { AddPartyDialog, EditPartyDialog } from './PartyFormDialogs';
import {
  CustomerLedgerDialog,
  CustomerPaymentDialog,
  CustomerPrepaymentDialog,
  CustomerWithdrawDialog,
  CustomerDueEntryDialog,
  CustomerDetailsDialog,
} from './CustomerDialogs';
import {
  SupplierLedgerDialog,
  SupplierPaymentDialog,
  SupplierDueEntryDialog,
} from './SupplierDialogs';
import { usePartiesManagement } from './usePartiesManagement';
import { cn } from '@/lib/utils';

interface PartiesManagementProps {
  refreshKey?: number;
}

export function PartiesManagement({ refreshKey }: PartiesManagementProps = {}) {
  const {
    t,
    searchInputRef,
    activeTab,
    setActiveTab,
    customerSearchInput,
    setCustomerSearchInput,
    clearCustomerSearch,
    supplierSearchInput,
    setSupplierSearchInput,
    clearSupplierSearch,
    selectedCustomer,
    showLedger,
    setShowLedger,
    showPaymentDialog,
    setShowPaymentDialog,
    showPrepaymentDialog,
    setShowPrepaymentDialog,
    showWithdrawDialog,
    setShowWithdrawDialog,
    paymentAmount,
    setPaymentAmount,
    paymentMethod,
    setPaymentMethod,
    cashAmount,
    setCashAmount,
    upiAmount,
    setUpiAmount,
    prepaymentAmount,
    setPrepaymentAmount,
    withdrawAmount,
    setWithdrawAmount,
    showAddDialog,
    setShowAddDialog,
    showEditDialog,
    setShowEditDialog,
    editingPartyType,
    newParty,
    setNewParty,
    showDueEntryDialog,
    setShowDueEntryDialog,
    dueEntryAmount,
    setDueEntryAmount,
    dueEntryDescription,
    setDueEntryDescription,
    setIsNameEnTouched,
    customerSort,
    setCustomerSort,
    supplierSort,
    setSupplierSort,
    showDetailsDialog,
    setShowDetailsDialog,
    setDetailsCustomerId,
    detailsCustomerName,
    setDetailsCustomerName,
    detailsCustomerPhone,
    setDetailsCustomerPhone,
    customerDetail,
    setCustomerDetail,
    detailsLoading,
    customers,
    suppliers,
    ledgerEntries,
    selectedSupplier,
    showSupplierLedger,
    setShowSupplierLedger,
    showSupplierPaymentDialog,
    setShowSupplierPaymentDialog,
    supplierPaymentAmount,
    setSupplierPaymentAmount,
    supplierPaymentMethod,
    setSupplierPaymentMethod,
    showSupplierDueEntryDialog,
    setShowSupplierDueEntryDialog,
    supplierDueEntryAmount,
    setSupplierDueEntryAmount,
    supplierDueEntryDescription,
    setSupplierDueEntryDescription,
    supplierCashAmount,
    setSupplierCashAmount,
    supplierUpiAmount,
    setSupplierUpiAmount,
    supplierLedgerEntries,
    isSubmitting,
    parsedPaymentAmount,
    isMixedOk,
    formatPrice,
    formatDate,
    formatNumber,
    currencySymbol,
    filteredCustomers,
    filteredSuppliers,
    totalDue,
    customersWithDue,
    totalSupplierDue,
    suppliersWithDue,
    handleViewLedger,
    handleViewSupplierLedger,
    handleRecordSupplierPayment,
    handleSupplierPaymentSubmit,
    handleRecordSupplierDueEntry,
    handleSupplierDueEntrySubmit,
    handleRecordDueEntry,
    handleDueEntrySubmit,
    handleRecordPayment,
    handleRecordPrepayment,
    handleWithdraw,
    handleWithdrawSubmit,
    handleEditParty,
    handleUpdateParty,
    handlePaymentSubmit,
    handlePrepaymentSubmit,
    handleAddParty,
    hasPartyChanges,
    resetPartyForm,
    EMPTY_PARTY_FORM,
  } = usePartiesManagement(refreshKey);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="shrink-0 border-b bg-background px-2.5 py-2 md:p-3">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="min-w-0">
            <h1 className="text-base md:text-lg font-bold flex items-center gap-1.5">
              <Users className="w-4 h-4 md:w-5 md:h-5 shrink-0" />
              <span className="truncate">{t('title')}</span>
            </h1>
            <p className="text-[10px] md:text-xs text-muted-foreground hidden sm:block">
              {t('subtitle')}
            </p>
          </div>
          <Button
            size="sm"
            onClick={() => { setNewParty(EMPTY_PARTY_FORM); setIsNameEnTouched(false); setShowAddDialog(true); }}
            className="bg-blue-600 text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 shrink-0 h-8 w-8 px-0 sm:w-auto sm:px-2.5 touch-manipulation"
          >
            <UserPlus className="w-4 h-4 sm:mr-1.5" />
            <span className="hidden sm:inline text-xs">
              {activeTab === 'customer' ? t('add_customer_btn') : t('add_supplier_btn')}
            </span>
          </Button>
        </div>

        {/* Compact summary strip: 3 stats on one row */}
        <div className="grid grid-cols-3 rounded-xl border bg-card overflow-hidden">
          {[
            {
              label: activeTab === 'customer' ? t('total_due') : t('total_due_supplier'),
              value: formatPrice(activeTab === 'customer' ? totalDue : totalSupplierDue),
              danger: true,
            },
            {
              label: activeTab === 'customer' ? t('customers_with_due') : t('suppliers_with_due'),
              value: formatNumber(activeTab === 'customer' ? customersWithDue : suppliersWithDue),
            },
            {
              label: activeTab === 'customer' ? t('total_customers') : t('total_suppliers'),
              value: formatNumber(activeTab === 'customer' ? customers.filter(c => c.isActive).length : suppliers.filter(s => s.isActive).length),
            },
          ].map((item, index) => (
            <div key={item.label} className={cn('min-w-0 px-2 py-1.5', index > 0 && 'border-l')}>
              <p className="text-[8px] md:text-[10px] text-muted-foreground truncate leading-tight">{item.label}</p>
              <p className={cn('text-[12px] md:text-sm font-bold tabular-nums truncate leading-tight mt-0.5', item.danger && 'text-red-600 dark:text-red-400')}>
                {item.value}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="shrink-0 border-b">
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as PartyType)}>
          <TabsList className="w-full rounded-none bg-transparent h-9">
            <TabsTrigger value="customer" className="flex-1 data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:text-primary rounded-none text-xs font-semibold">
              {t('customers_tab')} ({formatNumber(filteredCustomers.length)})
            </TabsTrigger>
            <TabsTrigger value="supplier" className="flex-1 data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:text-primary rounded-none text-xs font-semibold">
              {t('suppliers_tab')} ({formatNumber(filteredSuppliers.length)})
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Content */}
      <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
        {activeTab === 'customer' ? (
          <CustomersPanel
            customers={filteredCustomers}
            searchInput={customerSearchInput}
            onSearchChange={setCustomerSearchInput}
            onClearSearch={clearCustomerSearch}
            sortValue={customerSort}
            onSortChange={setCustomerSort}
            formatPrice={formatPrice}
            onEdit={handleEditParty}
            onViewLedger={handleViewLedger}
            onViewDetails={(customer) => {
              setDetailsCustomerId(customer.id);
              setDetailsCustomerName(customer.name);
              setDetailsCustomerPhone(customer.phone || '');
              setShowDetailsDialog(true);
            }}
            onRecordPrepayment={handleRecordPrepayment}
            onRecordDueEntry={handleRecordDueEntry}
            onWithdraw={handleWithdraw}
            onRecordPayment={handleRecordPayment}
          />
        ) : (
          <SuppliersPanel
            suppliers={filteredSuppliers}
            searchInput={supplierSearchInput}
            onSearchChange={setSupplierSearchInput}
            onClearSearch={clearSupplierSearch}
            sortValue={supplierSort}
            onSortChange={setSupplierSort}
            formatPrice={formatPrice}
            onEdit={handleEditParty}
            onViewLedger={handleViewSupplierLedger}
            onRecordDueEntry={handleRecordSupplierDueEntry}
            onRecordPayment={handleRecordSupplierPayment}
          />
        )}
      </div>

      <CustomerLedgerDialog
        open={showLedger}
        onOpenChange={setShowLedger}
        customer={selectedCustomer}
        ledgerEntries={ledgerEntries}
        formatPrice={formatPrice}
        formatDate={formatDate}
      />

      <CustomerPaymentDialog
        open={showPaymentDialog}
        onOpenChange={setShowPaymentDialog}
        customer={selectedCustomer}
        paymentAmount={paymentAmount}
        setPaymentAmount={setPaymentAmount}
        paymentMethod={paymentMethod}
        setPaymentMethod={setPaymentMethod}
        cashAmount={cashAmount}
        setCashAmount={setCashAmount}
        upiAmount={upiAmount}
        setUpiAmount={setUpiAmount}
        parsedPaymentAmount={parsedPaymentAmount}
        isMixedOk={isMixedOk}
        isSubmitting={isSubmitting}
        currencySymbol={currencySymbol}
        formatPrice={formatPrice}
        onSubmit={handlePaymentSubmit}
      />

      <CustomerPrepaymentDialog
        open={showPrepaymentDialog}
        onOpenChange={setShowPrepaymentDialog}
        customer={selectedCustomer}
        prepaymentAmount={prepaymentAmount}
        setPrepaymentAmount={setPrepaymentAmount}
        isSubmitting={isSubmitting}
        currencySymbol={currencySymbol}
        formatPrice={formatPrice}
        onSubmit={handlePrepaymentSubmit}
      />

      <CustomerWithdrawDialog
        open={showWithdrawDialog}
        onOpenChange={setShowWithdrawDialog}
        customer={selectedCustomer}
        withdrawAmount={withdrawAmount}
        setWithdrawAmount={setWithdrawAmount}
        isSubmitting={isSubmitting}
        currencySymbol={currencySymbol}
        formatPrice={formatPrice}
        onSubmit={handleWithdrawSubmit}
      />

      <EditPartyDialog
        open={showEditDialog}
        onOpenChange={(open) => {
          setShowEditDialog(open);
          if (!open) resetPartyForm();
        }}
        partyType={editingPartyType}
        form={newParty}
        setForm={setNewParty}
        setIsNameEnTouched={setIsNameEnTouched}
        hasChanges={hasPartyChanges}
        isSubmitting={isSubmitting}
        onSubmit={handleUpdateParty}
        onCancel={() => {
          setShowEditDialog(false);
          resetPartyForm();
        }}
      />

      <AddPartyDialog
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        activeTab={activeTab}
        form={newParty}
        setForm={setNewParty}
        setIsNameEnTouched={setIsNameEnTouched}
        isSubmitting={isSubmitting}
        onSubmit={handleAddParty}
        onCancel={() => {
          setShowAddDialog(false);
          setNewParty(EMPTY_PARTY_FORM);
          setIsNameEnTouched(false);
        }}
      />

      <CustomerDueEntryDialog
        open={showDueEntryDialog}
        onOpenChange={setShowDueEntryDialog}
        customer={selectedCustomer}
        amount={dueEntryAmount}
        setAmount={setDueEntryAmount}
        description={dueEntryDescription}
        setDescription={setDueEntryDescription}
        isSubmitting={isSubmitting}
        currencySymbol={currencySymbol}
        onSubmit={handleDueEntrySubmit}
      />

      <SupplierDueEntryDialog
        open={showSupplierDueEntryDialog}
        onOpenChange={setShowSupplierDueEntryDialog}
        supplier={selectedSupplier}
        amount={supplierDueEntryAmount}
        setAmount={setSupplierDueEntryAmount}
        description={supplierDueEntryDescription}
        setDescription={setSupplierDueEntryDescription}
        isSubmitting={isSubmitting}
        currencySymbol={currencySymbol}
        onSubmit={handleSupplierDueEntrySubmit}
      />

      <CustomerDetailsDialog
        open={showDetailsDialog}
        onOpenChange={(o) => {
          if (!o) {
            setShowDetailsDialog(false);
            setDetailsCustomerId(null);
            setCustomerDetail(null);
          }
        }}
        customerName={detailsCustomerName}
        customerPhone={detailsCustomerPhone}
        detail={customerDetail}
        loading={detailsLoading}
        formatPrice={formatPrice}
        formatNumber={formatNumber}
      />

      <SupplierLedgerDialog
        open={showSupplierLedger}
        onOpenChange={setShowSupplierLedger}
        supplier={selectedSupplier}
        ledgerEntries={supplierLedgerEntries}
        formatPrice={formatPrice}
        formatDate={formatDate}
      />

      <SupplierPaymentDialog
        open={showSupplierPaymentDialog}
        onOpenChange={setShowSupplierPaymentDialog}
        supplier={selectedSupplier}
        paymentAmount={supplierPaymentAmount}
        setPaymentAmount={setSupplierPaymentAmount}
        paymentMethod={supplierPaymentMethod}
        setPaymentMethod={setSupplierPaymentMethod}
        cashAmount={supplierCashAmount}
        setCashAmount={setSupplierCashAmount}
        upiAmount={supplierUpiAmount}
        setUpiAmount={setSupplierUpiAmount}
        isSubmitting={isSubmitting}
        currencySymbol={currencySymbol}
        formatPrice={formatPrice}
        onSubmit={handleSupplierPaymentSubmit}
      />
    </div>
  );
}

export default PartiesManagement;
