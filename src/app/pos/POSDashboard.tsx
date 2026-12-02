'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, useMemo, useRef } from 'react';
import { useBarcodeScanner } from '@/hooks/useBarcodeScanner';
import { useProductCRUD } from '@/hooks/useProductCRUD';
import { usePosCustomers } from '@/hooks/use-pos-customers';
import { usePosProducts } from '@/hooks/use-pos-products';
import { usePosConnectivity } from '@/hooks/use-pos-connectivity';
import { useTranslations, useLocale } from 'next-intl';
import type { Product as ProductType } from '@/types/pos';
import { useTheme } from '@/components/providers/ThemeProvider';
import { useLogout } from '@/hooks/use-logout';
import {
  ProductGrid,
  CartPanel,
  Dashboard,
  StockManagement,
  PartiesManagement,
  UsersManagement,
  TransactionHistory,
  Reports,
  AuditLogs,
  Expenses,
  ExpensesReport,
  ProductStatistics,
  SettingsManagement,
  NotificationBell,
  KeyboardShortcuts,
  DueCollection,
  PurchaseOrderManagement,
  SalesReport,
  PaymentReport,
  StockReport,
  DuesReport,
  ProductsReport,
  CategoriesReport,
  CustomersReport,
  SupplierReport,
  ProfitReport,
  ProductDialog,
} from '@/app/pos/lazy-pages';
import { type PageType, navItems, mobileBottomNavItems, MORE_MENU_PAGE_IDS } from '@/app/pos/nav-config';
import { AddStockDialog, type StockEntryData } from '@/components/pos/AddStockDialog';
import type { ProductFormData } from '@/components/pos/ProductDialog';
import { BusinessSwitcher } from '@/components/pos/BusinessSwitcher';
import dynamic from 'next/dynamic';

const CameraScannerDialog = dynamic(
  () => import('@/components/pos/CameraScannerDialog').then((mod) => mod.CameraScannerDialog),
  { ssr: false }
);
const CheckoutDialog = dynamic(
  () => import('@/components/pos/CheckoutDialog').then((mod) => mod.CheckoutDialog),
  { ssr: false }
);
const PrintDialog = dynamic(
  () => import('@/components/pos/PrintDialog').then((mod) => mod.PrintDialog),
  { ssr: false }
);
const ShiftManagementModal = dynamic(
  () => import('@/components/pos/ShiftManagementModal').then((mod) => mod.ShiftManagementModal),
  { ssr: false }
);
const ProductImportModal = dynamic(
  () => import('@/components/pos/ProductImportModal').then((mod) => mod.ProductImportModal),
  { ssr: false }
);
const DayCloseReportModal = dynamic(
  () => import('@/components/pos/DayCloseReportModal').then((mod) => mod.DayCloseReportModal),
  { ssr: false }
);
const CashierPinModal = dynamic(
  () => import('@/components/auth/CashierPinModal').then((mod) => mod.CashierPinModal),
  { ssr: false }
);
const BarcodeLabelModal = dynamic(
  () => import('@/components/pos/BarcodeLabelModal').then((mod) => mod.BarcodeLabelModal),
  { ssr: false }
);
const ComamVoiceAssistant = dynamic(
  () => import('@/components/pos/comam/ComamVoiceAssistant').then((mod) => mod.ComamVoiceAssistant),
  { ssr: false }
);
const ComamFab = dynamic(
  () => import('@/components/pos/comam/ComamFab').then((mod) => mod.ComamFab),
  { ssr: false }
);
import type { PaymentData } from '@/components/pos/CheckoutDialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useIsMobile } from '@/hooks/use-mobile';
import { useOfflineContext } from '@/lib/offline/offline-context';
import { getSyncWorker } from '@/lib/offline/sync-worker';
import { useUserRole } from '@/hooks/use-permissions';
import { readStoredSessionUser } from '@/lib/session-utils';
import {
  Wifi,
  WifiOff,
  ShoppingCart,
  Menu,
  Store,
  RefreshCw,
  Package,
  LayoutDashboard,
  FileText,
  Users,
  Settings,
  Search,
  X,
  ScanLine,
  UserCog,
  History,
  Banknote,
  IndianRupee,
  ClipboardList,
  ChevronRight,
  User,
  Languages,
  Sun,
  Moon,
  Truck,
  Loader2,
  CalendarCheck,
  Barcode,
  FileSpreadsheet,
  Mic,
  Sparkles,
} from 'lucide-react';
import { useCartStore, useProductsStore, useSyncStore, useUIStore, useCustomersStore, useSalesStore, useQuantityUsageStore, useProductUsageStore } from '@/stores/pos-store';
import { useSettingsStore } from '@/stores/settings-store';
import { useSimpleBarcodeScanner } from '@/hooks/use-barcode-scanner';
import { ProductsDB, SalesDB, SyncQueueDB, CustomersDB, saveSaleWithSyncQueue, updateProductsAndCustomerDue } from '@/lib/offline/indexeddb';
import { STORE_CONFIG } from '@/types/pos';
import type { Product, Sale, SyncQueueItem } from '@/types/pos';
import { cn, convertBengaliToEnglishNumerals, convertEnglishToBengaliNumerals, sortByPopularity } from '@/lib/utils';
import { refreshProductsFromServer } from '@/lib/products-sync';
import { useNumberFormat } from '@/hooks/use-number-format';
import { toMoneyNumber } from '@/lib/money';
import Decimal from 'decimal.js';
import { v4 as uuidv4 } from 'uuid';
import { useToast } from '@/hooks/use-toast';
import { generateInvoiceNumber } from '@/lib/invoice';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { resolveBackNavigation } from '@/lib/back-navigation';

export function POSDashboard() {
  const t = useTranslations('Navigation');
  const tc = useTranslations('Common');
  const router = useRouter();
  const locale = useLocale();
  const { formatPrice } = useNumberFormat();
  const [currentPage, setCurrentPage] = useState<PageType>('billing');
  // নেভিগেশন হিস্ট্রি স্ট্যাক — হার্ডওয়্যার ব্যাক বাটন যেন সরাসরি 'billing'-এ না গিয়ে
  // ঠিক আগের পেজে ফেরে (স্ক্রিনের Back বাটনের মতোই)
  const navStackRef = useRef<PageType[]>(['billing']);
  useEffect(() => {
    const stack = navStackRef.current;
    if (stack[stack.length - 1] === currentPage) return;
    // ঠিক আগের এন্ট্রিতে ফেরত গেলে (onBack/back-button দিয়ে) সেটাকে push না করে pop করি
    if (stack.length > 1 && stack[stack.length - 2] === currentPage) {
      stack.pop();
    } else {
      stack.push(currentPage);
    }
  }, [currentPage]);
  const [isDashboardMounted, setIsDashboardMounted] = useState(false);
  const [isStockMounted, setIsStockMounted] = useState(false);
  const [isPartiesMounted, setIsPartiesMounted] = useState(false);
  const [isDueCollectionMounted, setIsDueCollectionMounted] = useState(false);
  const [isPurchaseOrdersMounted, setIsPurchaseOrdersMounted] = useState(false);
  const [isReportsMounted, setIsReportsMounted] = useState(false);
  const [isExpensesMounted, setIsExpensesMounted] = useState(false);
  const [isSettingsMounted, setIsSettingsMounted] = useState(false);
  const [isTransactionsPageMounted, setIsTransactionsPageMounted] = useState(false);
  const [isAuditPageMounted, setIsAuditPageMounted] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [searchFocusKey, setSearchFocusKey] = useState(0);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const [isNavVisible, setIsNavVisible] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);

  // Scroll tracking logic for mobile navigation has been disabled 
  // because it causes the bottom nav to disappear completely and get stuck 
  // when scrolling inside modals or cart panels on mobile.
  // The nav will now always be visible unless the keyboard is open.

  // isProcessingPayment is now per-tab via UIStore

  const { theme, resolvedTheme, setTheme } = useTheme();
  const logout = useLogout();
  
  const toggleLanguage = useCallback(async () => {
    const { settings, saveSettings } = useSettingsStore.getState();
    const next: 'bn' | 'en' = settings.app_language === 'bn' ? 'en' : 'bn';
    // Persist to the server first — a local-only change gets overwritten by the
    // next fetchSettings() call and the UI silently flips back.
    await saveSettings({ app_language: next });
  }, []);
  
  const toggleTheme = useCallback(() => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  }, [resolvedTheme, setTheme]);

  // Auth
  const { data: session, status: authStatus } = useSession();
  const userRole = useUserRole();

  // Offline context - USE THIS INSTEAD OF SYNC STORE for isOnline
  const { isOnline: isOnlineContext, networkStatus } = useOfflineContext();
  const [isOnline, setIsOnline] = useState(isOnlineContext);

  useEffect(() => {
    setIsOnline(isOnlineContext);
  }, [isOnlineContext]);

  useEffect(() => {
    if (currentPage === 'dashboard' && !isDashboardMounted) setIsDashboardMounted(true);
    if (currentPage === 'stock' && !isStockMounted) setIsStockMounted(true);
    if (currentPage === 'parties' && !isPartiesMounted) setIsPartiesMounted(true);
    if (currentPage === 'due-collection' && !isDueCollectionMounted) setIsDueCollectionMounted(true);
    if (currentPage === 'purchase-orders' && !isPurchaseOrdersMounted) setIsPurchaseOrdersMounted(true);
    if (currentPage === 'reports' && !isReportsMounted) setIsReportsMounted(true);
    if (currentPage === 'expenses' && !isExpensesMounted) setIsExpensesMounted(true);
    if (currentPage === 'settings' && !isSettingsMounted) setIsSettingsMounted(true);
    if (currentPage === 'transactions' && !isTransactionsPageMounted) setIsTransactionsPageMounted(true);
    if (currentPage === 'audit' && !isAuditPageMounted) setIsAuditPageMounted(true);
  }, [
    currentPage,
    isDashboardMounted,
    isStockMounted,
    isPartiesMounted,
    isDueCollectionMounted,
    isPurchaseOrdersMounted,
    isReportsMounted,
    isExpensesMounted,
    isSettingsMounted,
    isTransactionsPageMounted,
    isAuditPageMounted,
  ]);

  // Refresh keys for dashboard and parties
  const [dashboardRefreshKey, setDashboardRefreshKey] = useState(0);
  const [partiesRefreshKey, setPartiesRefreshKey] = useState(0);

  // Bump refresh key each time the dashboard or parties page becomes active
  const prevPageRef = useRef<string>('');
  useEffect(() => {
    if (currentPage === 'dashboard' && prevPageRef.current !== 'dashboard') {
      setDashboardRefreshKey((k) => k + 1);
    }
    if (currentPage === 'parties' && prevPageRef.current !== 'parties') {
      setPartiesRefreshKey((k) => k + 1);
    }
    prevPageRef.current = currentPage;
  }, [currentPage]);

  // Settings store
  const { settings, fetchSettings } = useSettingsStore();

  const activeUser = useMemo(() => {
    return (session?.user as any) || readStoredSessionUser();
  }, [session]);

  const storeName = activeUser?.businessName || settings?.store_name || STORE_CONFIG.name;
  const storeNameBn = (activeUser?.businessName && activeUser.businessName !== STORE_CONFIG.name ? '' : settings?.store_name_bn) || '';

  useEffect(() => {
    if (session?.user) {
      fetchSettings();
    }
  }, [session?.user, fetchSettings]);

  const [isAddStockOpen, setIsAddStockOpen] = useState(false);
  const [isProductDialogOpen, setIsProductDialogOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [completedCheckoutSale, setCompletedCheckoutSale] = useState<Sale | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);

  // Phase 2-5 Features Modal States
  const [isShiftModalOpen, setIsShiftModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isDayCloseModalOpen, setIsDayCloseModalOpen] = useState(false);
  const [isCashierPinOpen, setIsCashierPinOpen] = useState(false);
  const [isBarcodeLabelModalOpen, setIsBarcodeLabelModalOpen] = useState(false);
  const [isComamOpen, setIsComamOpen] = useState(false);
  const [activeShift, setActiveShift] = useState<{ id: string; status: string; openingCash: number } | null>(null);

  // Global Alt+V shortcut to toggle Comam Voice Assistant
  useEffect(() => {
    const handleVoiceShortcut = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 'v' || e.key === 'V')) {
        e.preventDefault();
        setIsComamOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleVoiceShortcut);
    return () => window.removeEventListener('keydown', handleVoiceShortcut);
  }, []);

  useEffect(() => {
    fetch('/api/shifts?status=OPEN')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const shiftObj = data?.data || data?.shift;
        if (shiftObj) {
          setActiveShift(shiftObj);
        }
      })
      .catch(() => {});
  }, []);

  // Redirect to login if unauthenticated and online, or offline with no cached session
  useEffect(() => {
    if (isHydrated && authStatus === 'unauthenticated') {
      const storedUser = readStoredSessionUser();
      const isActuallyOffline = typeof navigator !== 'undefined' && !navigator.onLine;
      if (!isActuallyOffline || !storedUser) {
        router.push('/login');
      }
    }
  }, [authStatus, isHydrated, router]);
  const [isMobileScannerOpen, setIsMobileScannerOpen] = useState(false);
  const [scannedItems, setScannedItems] = useState<{ name: string; qty: number }[]>([]);
  const [liveScanError, setLiveScanError] = useState<string | null>(null);
  const [mobileSearchQuery, setMobileSearchQuery] = useState('');

  // Store hooks
  const products = useProductsStore((state) => state.products);
  const isLoading = useProductsStore((state) => state.isLoading);
  const getProductByBarcode = useProductsStore((state) => state.getProductByBarcode);
  const updateProductStock = useProductsStore((state) => state.updateProductStock);
  const updateProduct = useProductsStore((state) => state.updateProduct);
  const addProduct = useProductsStore((state) => state.addProduct);
  const searchProducts = useProductsStore((state) => state.searchProducts);

  const monthlyTopSales = useProductUsageStore((state) => state.monthlyTopSales);
  const fetchMonthlyTopSales = useProductUsageStore((state) => state.fetchMonthlyTopSales);

  const customers = useCustomersStore((state) => state.customers);
  const updateCustomerDue = useCustomersStore((state) => state.updateCustomerDue);
  const updateCustomerPrepaid = useCustomersStore((state) => state.updateCustomerPrepaid);

  const { toast } = useToast();

  const addItem = useCartStore((state) => state.addItem);
  const clearCart = useCartStore((state) => state.clearCart);
  const setLastScannedBarcode = useCartStore((state) => state.setLastScannedBarcode);
  const cartItems = useCartStore((state) => state.tabs.find(t => t.id === state.activeTabId)?.items ?? state.tabs[0].items);

  const cartItemCount = useMemo(() => {
    return cartItems.length;
  }, [cartItems]);

  const cartTotal = useMemo(() => {
    return cartItems.reduce((sum, item) => sum + item.totalPrice, 0);
  }, [cartItems]);

  const handleSearchFocus = useCallback(() => {
    setSearchFocusKey((k) => k + 1);
  }, []);

  const handleNewBill = useCallback(() => {
    clearCart();
  }, [clearCart]);

  // Removed isOnline from useSyncStore - now using useOfflineContext above
  const setOnline = useSyncStore((state) => state.setOnline);
  const isSyncing = useSyncStore((state) => state.isSyncing);
  const pendingCount = useSyncStore((state) => state.pendingCount);
  const setSyncing = useSyncStore((state) => state.setSyncing);
  const setPendingCount = useSyncStore((state) => state.setPendingCount);

  const isCheckoutOpen = useUIStore((state) => state.isCheckoutOpen);
  const setCheckoutOpen = useUIStore((state) => state.setCheckoutOpen);
  const isPrintDialogOpen = useUIStore((state) => state.isPrintDialogOpen);
  const setPrintDialogOpen = useUIStore((state) => state.setPrintDialogOpen);
  const currentSale = useUIStore((state) => state.currentSale);
  const setCurrentSale = useUIStore((state) => state.setCurrentSale);
  const setTabProcessing = useUIStore((state) => state.setTabProcessing);
  const processingTabIds = useUIStore((state) => state.processingTabIds);
  const activeTabId = useCartStore((state) => state.activeTabId);
  const isProcessingPayment = processingTabIds.has(activeTabId);


  // Filter nav items based on user role
  const filteredNavItems = useMemo(() => {
    if (authStatus === 'loading') {
      return navItems;
    }

    if (userRole === 'OWNER' || userRole === 'ADMIN') {
      return navItems;
    } else if (userRole === 'MANAGER') {
      return navItems.filter(item => item.id !== 'users' && item.id !== 'settings' && item.id !== 'audit');
    } else if (userRole === 'CASHIER') {
      return navItems.filter(item =>
        item.id === 'dashboard' ||
        item.id === 'billing' ||
        item.id === 'parties' ||
        item.id === 'transactions' ||
        item.id === 'due-collection'
      );
    } else {
      // VIEWER or unknown
      return navItems.filter(item =>
        item.id === 'dashboard' ||
        item.id === 'reports' ||
        item.id === 'transactions'
      );
    }
  }, [userRole, authStatus]);

  const filteredMoreMenuItems = useMemo(() => {
    // Exclude pages that are direct bottom-nav items — they should not appear in 'More'
    const directNavIds = new Set(['dashboard', 'billing', 'stock', 'parties']);
    return filteredNavItems.filter(item => !directNavIds.has(item.id));
  }, [filteredNavItems]);

  const mobileSearchResults = useMemo(() => {
    if (!mobileSearchQuery.trim()) return [];

    return sortByPopularity(searchProducts(mobileSearchQuery), (id) => monthlyTopSales[id]?.rank);
  }, [mobileSearchQuery, searchProducts, monthlyTopSales]);

  const handleMobileSearchChange = useCallback((query: string) => {
    setMobileSearchQuery(query);
  }, []);

  // ✅ HYDRATION TRACKING: Prevent SSR/client mismatch
  useEffect(() => {
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    fetchMonthlyTopSales();
  }, [fetchMonthlyTopSales]);

  // Mobile virtual keyboard detection via visualViewport API
  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) return;
    const vv = window.visualViewport;
    const THRESHOLD = 150; // px — keyboard আসলে viewport ছোট হয়
    const initialHeight = vv.height;

    const handleResize = () => {
      const diff = initialHeight - vv.height;
      setIsKeyboardOpen(diff > THRESHOLD);
    };

    vv.addEventListener('resize', handleResize);
    return () => vv.removeEventListener('resize', handleResize);
  }, []);

  usePosCustomers(activeUser);
  usePosProducts(activeUser);
  usePosConnectivity();

  // Barcode scanner handler
  const lastScannedRef = useRef<{ barcode: string; time: number }>({ barcode: '', time: 0 });

  const handleBarcodeDetected = useCallback(
    (barcode: string) => {
      const cleanedBarcode = barcode.replace(/\s+/g, '');
      const now = Date.now();

      // Debounce logic: prevent the same barcode from being scanned multiple times within 1000ms
      if (lastScannedRef.current.barcode === cleanedBarcode && now - lastScannedRef.current.time < 1000) {
        return;
      }

      lastScannedRef.current = { barcode: cleanedBarcode, time: now };
      const product = getProductByBarcode(cleanedBarcode);
      if (product) {
        setLiveScanError(null);
        addItem(product, 1);
        setLastScannedBarcode(barcode);
        if (isMobileScannerOpen) {
          setScannedItems(prev => {
            const existing = prev.find(i => i.name === product.name);
            if (existing) return prev.map(i => i.name === product.name ? { ...i, qty: i.qty + 1 } : i);
            return [{ name: product.name, qty: 1 }, ...prev];
          });
        }
        if (currentPage !== 'billing') setCurrentPage('billing');
      } else {
        setLiveScanError(`আইটেম পাওয়া যায়নি: ${cleanedBarcode}`);
        if (!isMobileScannerOpen) {
          toast({ title: 'Product Not Found', description: `Barcode ${cleanedBarcode} not found.`, variant: 'destructive' });
        }
      }
    },
    [getProductByBarcode, addItem, setLastScannedBarcode, currentPage, isMobileScannerOpen, toast]
  );

  const handleOpenMobileScanner = useCallback(() => {
    setIsMobileScannerOpen(true);
  }, []);

  // Initialize barcode scanner
  // It should be disabled when any major dialog is open that might interfere or consume input
  const isAnyDialogOpen = isCheckoutOpen || isAddStockOpen || isProductDialogOpen || isPrintDialogOpen;

  useSimpleBarcodeScanner({
    onBarcodeDetected: handleBarcodeDetected,
    enabled: !isAnyDialogOpen,
  });

  // Android back button handler
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let backPressedOnce = false;
    let backPressTimer: ReturnType<typeof setTimeout>;

    const handler = CapacitorApp.addListener('backButton', () => {
      const hasOpenOverlay = Boolean(
        isCheckoutOpen ||
        isAddStockOpen ||
        isProductDialogOpen ||
        isPrintDialogOpen ||
        isMobileScannerOpen ||
        moreMenuOpen ||
        mobileCartOpen
      );

      const backAction = resolveBackNavigation({
        currentPage,
        stack: navStackRef.current,
        hasOpenOverlay,
      });

      if (backAction.kind === 'close-overlay') {
        if (isCheckoutOpen) { setCheckoutOpen(false); return; }
        if (isAddStockOpen) { setIsAddStockOpen(false); return; }
        if (isProductDialogOpen) { setIsProductDialogOpen(false); return; }
        if (isPrintDialogOpen) { setPrintDialogOpen(false); return; }
        if (isMobileScannerOpen) { setIsMobileScannerOpen(false); return; }
        if (moreMenuOpen) { setMoreMenuOpen(false); return; }
        if (mobileCartOpen) { setMobileCartOpen(false); return; }
        return;
      }

      if (backAction.kind === 'navigate') {
        const stack = navStackRef.current;
        if (stack.length > 1) {
          stack.pop();
        }
        const targetPage = backAction.page ?? 'billing';
        if (targetPage !== currentPage) {
          setCurrentPage(targetPage);
        }
        return;
      }

      if (backPressedOnce) {
        clearTimeout(backPressTimer);
        CapacitorApp.exitApp();
        return;
      }

      backPressedOnce = true;
      toast({ title: 'আবার Back চাপুন বন্ধ করতে' });
      backPressTimer = setTimeout(() => { backPressedOnce = false; }, 2000);
    });

    return () => {
      clearTimeout(backPressTimer);
      handler.then(h => h.remove());
    };
  }, [currentPage, isCheckoutOpen, isAddStockOpen, isProductDialogOpen, isPrintDialogOpen, isMobileScannerOpen, moreMenuOpen, mobileCartOpen, setCheckoutOpen, setPrintDialogOpen, toast]);

  // Handle checkout completion

  const processOfflineSale = useCallback(async (paymentData: PaymentData) => {
    let paymentStatus = 'Paid';
    if (toMoneyNumber(paymentData.amountPaid) === 0) paymentStatus = 'Due';
    else if (toMoneyNumber(paymentData.amountPaid) > 0 && toMoneyNumber(paymentData.amountPaid) < toMoneyNumber(paymentData.total)) paymentStatus = 'Partial';

    // Look up full customer data before cart is cleared
    const saleCustomer = paymentData.customerId
      ? (() => {
          const found = useCustomersStore.getState().customers.find(c => c.id === paymentData.customerId);
          if (found) return {
            id: found.id,
            name: found.name,
            phone: found.phone || '',
            address: found.address || '',
            totalDue: Number(found.totalDue) || 0,
            totalPaid: Number(found.totalPaid) || 0,
            prepaidBalance: Number(found.prepaidBalance) || 0,
            isActive: found.isActive ?? true,
            createdAt: found.createdAt || new Date(),
            updatedAt: found.updatedAt || new Date(),
          };
          return undefined;
        })()
      : undefined;

    const sale: Sale = {
      id: uuidv4(),
      invoiceNumber: generateInvoiceNumber(),
      customerId: paymentData.customerId,
      userId: (activeUser as { id?: string })?.id,
      user: activeUser ? {
        id: (activeUser as any).id || '',
        name: activeUser.name || (activeUser as any).username || '',
        username: (activeUser as any).username || '',
      } : undefined,
      customer: saleCustomer,
      subtotal: cartItems.reduce((s, it) => s + it.totalPrice, 0),
      discount: paymentData.discount,
      tax: paymentData.tax,
      totalAmount: paymentData.total,
      amountPaid: paymentData.amountPaid,
      paymentMethod: paymentData.paymentMethod,
      cashAmount: paymentData.cashAmount,
      upiAmount: paymentData.upiAmount,
      paymentStatus: paymentStatus as 'Paid' | 'Partial' | 'Due',
      status: 'Completed',
      notes: undefined,
      offlineSynced: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      items: cartItems.map(item => ({
        id: uuidv4(),
        saleId: '',
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        totalPrice: item.totalPrice,
        unit: item.unit,
        createdAt: new Date(),
      })),
    } as Sale;

    // ২. ক্লাউড এপিআই-এর জন্য একদম সঠিক কাঠামোর পেলোড তৈরি (The Critical Fix)
    const backendSyncPayload = {
      id: sale.id,
      invoiceNumber: sale.invoiceNumber,
      userId: sale.userId,
      subtotal: cartItems.reduce((s, it) => s + it.totalPrice, 0),
      totalAmount: paymentData.total,
      items: cartItems.map(item => ({
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        totalPrice: item.totalPrice,
      })),
      customerId: paymentData.customerId,
      paymentMethod: paymentData.paymentMethod,
      amountPaid: paymentData.amountPaid,
      paymentStatus: paymentStatus,
      amountReceived: paymentData.amountReceived ?? (paymentData.cashAmount ?? 0) + (paymentData.upiAmount ?? 0),
      cashAmount: paymentData.cashAmount,
      upiAmount: paymentData.upiAmount,
      discount: paymentData.discount,
      tax: paymentData.tax,
      usePrepaid: paymentData.usePrepaid,
      prepaidAmountUsed: paymentData.prepaidAmountUsed,
      changeAsPrepayment: paymentData.changeAsPrepayment || 0,
      debtRepaymentAmount: paymentData.debtRepaymentAmount || 0,
      offlineSaleId: sale.id, // ট্র্যাকিংয়ের জন্য
    };

    // Create sync queue items - prepare BOTH sale and prepayment before saving
    const syncQueueItem: SyncQueueItem = {
      id: uuidv4(),
      entityType: 'Sale',
      entityId: sale.id,
      action: 'create',
      payload: JSON.stringify(backendSyncPayload),
      synced: false,
      retryCount: 0,
      createdAt: new Date(),
    };

    // ✅ Bug 2 FIX: Do NOT create a separate prepayment:create queue item for changeAsPrepayment.
    // The sale sync payload already includes changeAsPrepayment and syncSale() credits it to
    // prepaidBalance inside the same DB transaction. A duplicate prepayment:create would cause
    // double-credit (₹100 change → +₹200 prepaid balance).
    try {
      await saveSaleWithSyncQueue(sale, syncQueueItem);
    } catch (error) {
      console.error('Failed to save sale with sync queue:', error);
      throw error;
    }

    cartItems.forEach((item) => {
      updateProductStock(item.productId, -item.quantity);
      ProductsDB.updateStock(item.productId, -item.quantity).catch(console.error);
    });

    if (paymentData.customerId) {
      const dueAmount = paymentData.total - paymentData.amountPaid;
      const debtRepay = paymentData.debtRepaymentAmount || 0;
      if (dueAmount > 0) {
        updateCustomerDue(paymentData.customerId, dueAmount);
        CustomersDB.updateDue(paymentData.customerId, dueAmount).catch(console.error);
      }
      // পুরনো বাকি কমানো (debtRepaymentAmount negative হিসেবে পাঠানো হচ্ছে)
      if (debtRepay > 0) {
        updateCustomerDue(paymentData.customerId, -debtRepay);
        CustomersDB.updateDue(paymentData.customerId, -debtRepay).catch(console.error);
      }
      // Bug 5 fix: immediately update local prepaid cache so subsequent offline sales
      // see the correct available balance instead of a stale snapshot.
      const prepaidUsed = paymentData.prepaidAmountUsed || 0;
      const changeAsPrepay = paymentData.changeAsPrepayment || 0;
      const netPrepaidChange = changeAsPrepay - prepaidUsed;
      if (netPrepaidChange !== 0) {
        updateCustomerPrepaid(paymentData.customerId, netPrepaidChange);
        CustomersDB.updatePrepaid(paymentData.customerId, netPrepaidChange).catch(console.error);
      }
    }

    setCurrentSale(sale);
    setCompletedCheckoutSale(sale);
    clearCart();
    
    // Record quantities for dynamic shortcuts
    cartItems.forEach((item) => {
      useQuantityUsageStore.getState().recordQuantity(item.productId, item.quantity);
    });
    
    // ✅ Add sale to Zustand store so Dashboard & TransactionHistory update
    useSalesStore.setState({ sales: [sale, ...useSalesStore.getState().sales] });
    
    return sale; // Return sale so handleCheckoutComplete can use it
  }, [cartItems, activeUser, updateProductStock, updateCustomerDue, updateCustomerPrepaid, setCurrentSale, setCompletedCheckoutSale, clearCart]);

  // Roll back the optimistic local effects when the server permanently rejects
  // an offline/queued sale (validation or permission error). Without this the
  // local stock, customer due/prepaid and sales list would keep a phantom sale.
  const rollbackRejectedSale = useCallback(async (sale: Sale, paymentData: PaymentData) => {
    try {
      for (const item of sale.items) {
        const qty = Number(item.quantity ?? 0);
        if (qty <= 0) continue;
        updateProductStock(item.productId, qty);
        ProductsDB.updateStock(item.productId, qty).catch(() => {});
      }

      if (paymentData.customerId) {
        const dueAmount = toMoneyNumber(paymentData.total ?? 0) - toMoneyNumber(paymentData.amountPaid ?? 0);
        const debtRepay = paymentData.debtRepaymentAmount || 0;
        if (dueAmount > 0) {
          updateCustomerDue(paymentData.customerId, -dueAmount);
          CustomersDB.updateDue(paymentData.customerId, -dueAmount).catch(() => {});
        }
        if (debtRepay > 0) {
          updateCustomerDue(paymentData.customerId, debtRepay);
          CustomersDB.updateDue(paymentData.customerId, debtRepay).catch(() => {});
        }
        const netPrepaidChange =
          (paymentData.changeAsPrepayment || 0) - (paymentData.prepaidAmountUsed || 0);
        if (netPrepaidChange !== 0) {
          updateCustomerPrepaid(paymentData.customerId, -netPrepaidChange);
          CustomersDB.updatePrepaid(paymentData.customerId, -netPrepaidChange).catch(() => {});
        }
      }

      // Remove the rejected sale from UI + IndexedDB.
      useSalesStore.setState({
        sales: useSalesStore.getState().sales.filter((s) => s.id !== sale.id),
      });
      await SalesDB.delete(sale.id).catch(() => {});
      setCompletedCheckoutSale(null);
      setCheckoutOpen(false);
    } catch (rollbackErr) {
      console.error('[Checkout] Local rollback after server rejection failed:', rollbackErr);
    }
  }, [updateProductStock, updateCustomerDue, updateCustomerPrepaid, setCompletedCheckoutSale, setCheckoutOpen]);

  const handleCheckoutComplete = useCallback(async (paymentData: PaymentData) => {
    const tabId = activeTabId;
    setTabProcessing(tabId, true);

    try {
      // ১. সব অবস্থায় প্রথমে লোকাল IndexedDB ও UI আপডেট করো (Zero Latency UX)
      const sale = await processOfflineSale(paymentData);

      if (isOnline) {
        // Bug 1 Fix: Online হলে সাথে সাথে server-এ sync করো।
        // processOfflineSale() ইতিমধ্যে sync queue-এ item add করেছে।
        // সেই একই idempotency key দিয়ে সরাসরি /api/sync POST করো।
        try {
          const allPending = await SyncQueueDB.getUnsynced();
          const saleQueueItem = allPending.find(
            (item) => item.entityType === 'Sale' && (() => {
              try { return JSON.parse(item.payload).id === sale.id; }
              catch { return false; }
            })()
          );

          if (saleQueueItem) {
            const res = await fetch('/api/sync', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-Idempotency-Key': saleQueueItem.id,
              },
              body: JSON.stringify({
                idempotencyKey: saleQueueItem.id,
                actionType: 'sale:create',
                payload: JSON.parse(saleQueueItem.payload),
              }),
            });

            // MP-28: success requires HTTP ok + JSON content-type + body.success.
            // A 307-redirect to /login returns 200 text/html — that must NEVER
            // mark the sale synced (it would be lost: queue cleared, server empty).
            const contentType = res.headers.get('content-type') ?? '';
            if (res.ok && contentType.includes('application/json')) {
              const body = await res.json().catch(() => null);
              if (body?.success) {
                await SyncQueueDB.markSynced(saleQueueItem.id);
                toast({ title: '✓ বিলিং নিশ্চিত', description: 'সার্ভারে সংরক্ষিত হয়েছে।', duration: 2000 });
              } else {
                const errMsg = body?.error || `Server error (${res.status})`;
                await SyncQueueDB.incrementRetry(saleQueueItem.id, errMsg).catch(() => {});
                toast({ title: 'সিঙ্ক বাকি', description: 'বিক্রি ডিভাইসে সংরক্ষিত; সংযোগ ফিরলে আবার পাঠানো হবে।', duration: 5000 });
              }
            } else {
              const errData = await res.json().catch(() => ({}));
              const errMsg = errData?.error || `Server error (${res.status})`;
              // MP-32: INPROGRESS means another request is processing the same
              // key — transient, NOT a conflict. Retry via background worker.
              if (res.status === 409 && (errData as { code?: string })?.code === "INPROGRESS") {
                await SyncQueueDB.incrementRetry(saleQueueItem.id, errMsg).catch(() => {});
                toast({ title: 'সিঙ্ক বাকি', description: 'একই অনুরোধ প্রক্রিয়াধীন; শীঘ্রই আবার চেষ্টা হবে।', duration: 5000 });
                getSyncWorker().then(worker => worker.startSync()).catch(console.error);
              } else if (res.status >= 400 && res.status < 500 && res.status !== 429 && res.status !== 408) {
                // Stop background retries — this failure can never succeed.
                await SyncQueueDB.markFailed(saleQueueItem.id, errMsg, true).catch(() => {});

                if (res.status === 409) {
                  // Conflict: a sale already exists with this invoice number.
                  // Do NOT silently roll back — the cashier must investigate.
                  toast({
                    title: 'বিল দ্বন্দ্ব (Conflict)',
                    description: errMsg,
                    variant: 'destructive',
                    duration: 10000,
                  });
                } else {
                  // Validation/permission rejection: roll back the local sale so
                  // stock/due/prepaid on this device match the server.
                  await rollbackRejectedSale(sale, paymentData);
                  toast({
                    title: 'সার্ভার বিলিং প্রত্যাখ্যান করেছে — স্থানীয় পরিবর্তন ফিরিয়ে নেওয়া হয়েছে',
                    description: errMsg,
                    variant: 'destructive',
                    duration: 10000,
                  });
                }
              } else {
                // Transient — background sync will retry
                toast({ title: 'বিলিং সংরক্ষিত', description: 'সিঙ্ক পুনরায় হবে।', duration: 2000 });
                getSyncWorker().then(worker => worker.startSync()).catch(console.error);
              }
            }
          } else {
            toast({ title: 'সফল', description: 'বিলিং সম্পন্ন হয়েছে।', duration: 1500 });
            getSyncWorker().then(worker => worker.startSync()).catch(console.error);
          }
        } catch (syncErr) {
          console.warn('[Checkout] Inline server sync failed, queued for background sync:', syncErr);
          toast({ title: 'বিলিং সংরক্ষিত', description: 'নেটওয়ার্ক পুনরুদ্ধারে সিঙ্ক হবে।', duration: 2000 });
        }
      } else {
        // Offline — queue-এ আছে, পরে sync হবে
        toast({ title: 'বিলিং সংরক্ষিত', description: 'অনলাইন হলে সার্ভারে সিঙ্ক হবে।', duration: 1500 });
      }
    } catch (error) {
      console.error('Checkout failed:', error);
      setCompletedCheckoutSale(null);
      setCheckoutOpen(false);
      toast({
        title: 'চেকআউট ব্যর্থ হয়েছে',
        description: error instanceof Error ? error.message : 'ত্রুটি হয়েছে',
        variant: 'destructive',
      });
    } finally {
      setTabProcessing(tabId, false);
    }
  }, [isOnline, processOfflineSale, rollbackRejectedSale, activeTabId, setTabProcessing, toast, setCompletedCheckoutSale, setCheckoutOpen]);



  const handleOpenCheckout = useCallback(() => {
    setCheckoutOpen(true);
  }, [setCheckoutOpen]);

  const handleStockEntry = useCallback(async (data: StockEntryData) => {
    try {
      if (isOnline) {
        // Send stock entry to backend API
        const response = await fetch('/api/stock-entry', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productId: data.productId,
            quantity: data.quantity,
            purchasePrice: data.purchasePrice,
            date: data.date,
            supplierId: data.supplierId,
            amountPaid: data.amountPaid,
            notes: data.notes,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          const msg = errorData.error || (response.status === 403
            ? 'আপনার স্টক যোগ করার অনুমতি নেই।'
            : response.status === 401
            ? 'আপনি লগইন করা নেই। পুনরায় লগইন করুন।'
            : 'স্টক এন্ট্রি ব্যর্থ হয়েছে');
          console.error('Stock entry failed:', msg);
          toast({ title: 'স্টক এন্ট্রি ব্যর্থ', description: msg, variant: 'destructive' });
          return;
        }

        const { data: updatedProduct } = await response.json();

        // ✅ FIX: Update local store with new stock from server response
        updateProductStock(data.productId, data.quantity);
        // Also update IndexedDB with the new product data
        await ProductsDB.upsert(updatedProduct);

        const productName = products.find(p => p.id === data.productId)?.name ?? 'পণ্য';
        toast({ title: 'স্টক যোগ সফল', description: `"${productName}" এ ${data.quantity} যোগ হয়েছে।` });
      } else {
        // offline: update local store and queue sync
        updateProductStock(data.productId, data.quantity);
        ProductsDB.updateStock(data.productId, data.quantity).catch(console.error);
        await SyncQueueDB.add({
          id: uuidv4(),
          entityType: 'Product',
          entityId: data.productId,
          action: 'update',
          payload: JSON.stringify({ productId: data.productId, quantityChange: data.quantity, amountPaid: data.amountPaid, supplierId: data.supplierId, purchasePrice: data.purchasePrice }),
          synced: false,
          retryCount: 0,
          createdAt: new Date(),
        });
        setPendingCount(pendingCount + 1);
        toast({ title: 'Offline entry saved', description: 'Stock will sync when back online.' });
      }
    } catch (error) {
      console.error('Stock entry error:', error);
      toast({
        title: 'Stock entry error',
        description: error instanceof Error ? error.message : 'Unknown error',
        variant: 'destructive'
      });
    }
  }, [isOnline, updateProductStock, pendingCount, toast, products]);

  // Handle product save
  const handleProductSave = useCallback(async (data: ProductFormData) => {
    try {
      const canReachServer = typeof navigator !== 'undefined' && navigator.onLine;
      if (!canReachServer) {
        // offline: store locally and queue a sync entry
        if (data.id) {
          const updatedProductData: Partial<Product> = {
            ...data,
            barcode: data.barcode || null,
            updatedAt: new Date(),
          };
          updateProduct(data.id, updatedProductData);

          // Get existing product to preserve createdAt if possible
          const existingProduct = products.find(p => p.id === data.id);
          const fullProduct: Product = {
            id: data.id,
            name: data.name,
            nameBn: data.nameBn,
            barcode: data.barcode || null,
            category: data.category,
            buyingPrice: data.buyingPrice,
            sellingPrice: data.sellingPrice,
            unit: data.unit,
            currentStock: data.currentStock,
            minStockLevel: data.minStockLevel,
            isActive: data.isActive,
            createdAt: existingProduct?.createdAt || new Date(),
            updatedAt: new Date(),
          };
          ProductsDB.upsert(fullProduct);

          await SyncQueueDB.add({
            id: uuidv4(),
            entityType: 'Product',
            entityId: data.id,
            action: 'update',
            payload: JSON.stringify(data),
            synced: false,
            retryCount: 0,
            createdAt: new Date(),
          });
        } else {
          const newProduct: Product = {
            ...data,
            id: uuidv4(),
            barcode: data.barcode || null,
            currentStock: 0,
            isActive: true,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          addProduct(newProduct);
          ProductsDB.upsert(newProduct);
          await SyncQueueDB.add({
            id: uuidv4(),
            entityType: 'Product',
            entityId: newProduct.id,
            action: 'create',
            payload: JSON.stringify(newProduct),
            synced: false,
            retryCount: 0,
            createdAt: new Date(),
          });
        }

        toast({ title: 'Offline product saved', description: 'Changes will sync when online.' });
        return;
      }

      if (data.id) {
        // Update existing product
        const response = await fetch('/api/products', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          const msg = errorData.error || (response.status === 403
            ? 'আপনার প্রডাক্ট এডিট করার অনুমতি নেই।'
            : response.status === 401
            ? 'আপনি লগইন করা নেই। পুনরায় লগইন করুন।'
            : 'Failed to update product');
          throw new Error(msg);
        }
        
        const { data: updatedProduct } = await response.json();
        updateProduct(updatedProduct.id, updatedProduct);
        // ✅ FIX: Persist updated product to IndexedDB for offline access
        await ProductsDB.upsert(updatedProduct);

      } else {
        // Add new product
        const response = await fetch('/api/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          const msg = errorData.error || (response.status === 403
            ? 'আপনার নতুন প্রডাক্ট যোগ করার অনুমতি নেই।'
            : response.status === 401
            ? 'আপনি লগইন করা নেই। পুনরায় লগইন করুন।'
            : 'Failed to create product');
          throw new Error(msg);
        }

        const { data: newProduct } = await response.json();
        addProduct(newProduct);
        await ProductsDB.upsert(newProduct);
        toast({ title: 'প্রোডাক্ট যোগ হয়েছে', description: `"${newProduct.name}" ইনভেন্টরিতে যোগ করা হয়েছে।` });
        refreshProductsFromServer().catch(console.error);
        return newProduct;
      }

      toast({ title: 'প্রোডাক্ট সংরক্ষিত', description: 'পরিবর্তন সফলভাবে সংরক্ষণ হয়েছে।' });
      refreshProductsFromServer().catch(console.error);
    } catch (error) {
      console.error("Failed to save product:", error);
      toast({
        title: 'Product save error',
        description: error instanceof Error ? error.message : 'Unexpected error',
        variant: 'destructive'
      });
    }
  }, [updateProduct, addProduct, toast, products]);

  // Handle navigation
  const handleNavigate = useCallback((page: string) => {
    if (page === 'scan') {
      handleOpenMobileScanner();
      return;
    }
    setCurrentPage(page as PageType);
  }, [handleOpenMobileScanner]);

  // Open add stock for specific product
  const handleAddStock = useCallback((product: Product) => {
    setSelectedProduct(product);
    setIsAddStockOpen(true);
  }, []);

  // Open edit product
  const handleEditProduct = useCallback((product: Product) => {
    setSelectedProduct(product);
    setIsProductDialogOpen(true);
  }, []);

  // Open add product
  const handleAddProduct = useCallback(() => {
    setSelectedProduct(null);
    setIsProductDialogOpen(true);
  }, []);

  // Delete product
  const removeProduct = useProductsStore((state) => state.removeProduct);
  const handleDeleteProduct = useCallback(async (product: Product) => {
    if (!confirm(`"${product.name}" ডিলিট করবেন? এটি আর বিলিং বা স্টকে দেখাবে না।`)) return;
    try {
      const res = await fetch(`/api/products?id=${product.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const { error } = await res.json();
        throw new Error(error || 'Failed to delete');
      }
      removeProduct(product.id);
      toast({ title: 'ডিলিট সফল', description: `"${product.name}" সরিয়ে দেওয়া হয়েছে।` });
    } catch (error) {
      toast({ title: 'ডিলিট ব্যর্থ', description: error instanceof Error ? error.message : 'Unknown error', variant: 'destructive' });
    }
  }, [removeProduct, toast]);

  // Render sidebar navigation
  const renderSidebar = () => (
    <nav className="flex flex-col h-full bg-slate-50 dark:bg-slate-900/50">
      <div className="p-4 border-b bg-background/50 backdrop-blur-sm">
        <div className="flex items-center justify-between gap-3">
          <BusinessSwitcher
            storeName={storeName}
            storeNameBn={storeNameBn}
            currentBusinessId={session?.user?.businessId}
          />
          <div className="flex items-center gap-2 shrink-0">
            <NotificationBell variant="desktop" />
          </div>
        </div>
      </div>

      <div className="flex-1 p-3 space-y-1.5 overflow-y-auto">
        {filteredNavItems.map((item) => (
          <button
            key={item.id}
            onClick={() => handleNavigate(item.id)}
            className={cn(
              'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all duration-200 font-medium group',
              currentPage === item.id
                ? 'bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-400 shadow-sm shadow-blue-500/5 scale-[1.02]'
                : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-foreground hover:text-blue-600 dark:hover:text-blue-400 hover:scale-[1.01]'
            )}
          >
            <div className={cn(
              "transition-transform duration-200",
              currentPage === item.id ? "scale-110" : "group-hover:scale-110"
            )}>
              {item.icon}
            </div>
            <span className="font-medium tracking-tight text-sm truncate flex-1">{t(item.id as any)}</span>
            {currentPage === item.id && (
              <ChevronRight className="w-4 h-4 opacity-60" />
            )}
          </button>
        ))}
      </div>

      {/* Quick Retail Tools */}
      <div className="p-3 border-t bg-slate-50/70 dark:bg-slate-900/40 space-y-1">
        <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider px-2 mb-1">
          {t('tools_register')}
        </p>

        <button
          onClick={() => setIsComamOpen(true)}
          className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium hover:bg-emerald-500/15 dark:hover:bg-emerald-950/40 bg-emerald-500/5 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 transition-all group relative shadow-xs"
          title="comam AI — ভয়েস বিলিং অ্যাসিস্ট্যান্ট (Alt+V)"
        >
          <Sparkles className="w-3.5 h-3.5 text-emerald-500 group-hover:scale-110 transition-transform animate-pulse" />
          <span className="truncate flex-1 text-left font-semibold">comam AI ভয়েস বিলিং</span>
          <span className="text-[9px] bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.2 rounded-full font-semibold">Alt+V</span>
        </button>

        <button
          onClick={() => setIsShiftModalOpen(true)}
          className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium hover:bg-slate-200/60 dark:hover:bg-slate-800 text-foreground transition-colors group"
        >
          <Banknote className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 group-hover:scale-110 transition-transform" />
          <span className="truncate flex-1 text-left">{t('shift_register')}</span>
          {activeShift ? (
            <span className="text-[9px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.2 rounded-full font-semibold">{t('shift_open')}</span>
          ) : (
            <span className="text-[9px] bg-slate-200 dark:bg-slate-700 text-muted-foreground px-1.5 py-0.2 rounded-full font-semibold">{t('shift_closed')}</span>
          )}
        </button>

        <button
          onClick={() => setIsDayCloseModalOpen(true)}
          className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium hover:bg-slate-200/60 dark:hover:bg-slate-800 text-foreground transition-colors group"
        >
          <CalendarCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 group-hover:scale-110 transition-transform" />
          <span className="truncate flex-1 text-left">{t('day_close')}</span>
        </button>

        <button
          onClick={() => setIsImportModalOpen(true)}
          className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium hover:bg-slate-200/60 dark:hover:bg-slate-800 text-foreground transition-colors group"
        >
          <FileSpreadsheet className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 group-hover:scale-110 transition-transform" />
          <span className="truncate flex-1 text-left">{t('csv_import')}</span>
        </button>

        <button
          onClick={() => setIsBarcodeLabelModalOpen(true)}
          className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium hover:bg-slate-200/60 dark:hover:bg-slate-800 text-foreground transition-colors group"
        >
          <Barcode className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 group-hover:scale-110 transition-transform" />
          <span className="truncate flex-1 text-left">{t('barcode_sticker')}</span>
        </button>

        <button
          onClick={() => setIsCashierPinOpen(true)}
          className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium hover:bg-slate-200/60 dark:hover:bg-slate-800 text-foreground transition-colors group"
        >
          <UserCog className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 group-hover:scale-110 transition-transform" />
          <span className="truncate flex-1 text-left">{t('counter_lock_pin')}</span>
        </button>
      </div>

      {/* Desktop Toggles and Logout */}
      <div className="p-3 border-t bg-slate-100/50 dark:bg-slate-900/30 space-y-3">
        {activeUser && (
          <div className="flex items-center gap-3 px-2">
            <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center text-blue-700 dark:text-blue-300 font-bold shrink-0 text-sm">
              {(activeUser.name || activeUser.email || 'U')[0].toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold truncate leading-none mb-1">{activeUser.name || activeUser.email}</p>
              <Badge variant="outline" className="text-[9px] px-1 py-0 h-3.5 uppercase font-bold tracking-wider text-muted-foreground">
                {userRole}
              </Badge>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-1 px-1">
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-slate-200 dark:hover:bg-slate-800"
              title={t('toggle_theme')}
            >
              {resolvedTheme === 'dark' ? <Sun className="h-4 w-4 text-amber-500" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleLanguage}
              className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-slate-200 dark:hover:bg-slate-800"
              title={t('toggle_language')}
            >
              <Languages className="h-4 w-4" />
            </Button>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={logout}
            className="h-8 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/20 gap-1.5"
          >
            <span className="text-xs font-semibold">{t('logout')}</span>
          </Button>
        </div>
      </div>

      <div className="p-4 border-t">
        <div className="flex items-center gap-2">
          <Badge
            variant={isOnline ? 'default' : 'secondary'}
            className={cn(
              isOnline ? 'bg-green-500 hover:bg-green-600' : 'bg-amber-500 hover:bg-amber-600'
            )}
          >
            {isOnline ? (
              <>
                <Wifi className="w-3 h-3 mr-1" />
                {t('online')}
              </>
            ) : (
              <>
                <WifiOff className="w-3 h-3 mr-1" />
                {t('offline')}
              </>
            )}
          </Badge>
          {isSyncing && (
            <Badge variant="outline" className="gap-1">
              <RefreshCw className="w-3 h-3 animate-spin" />
              Syncing
            </Badge>
          )}
          {pendingCount > 0 && (
            <Badge variant="outline" className="text-amber-600">
              {pendingCount} pending
            </Badge>
          )}
        </div>
      </div>
    </nav>
  );

  // Render page content (only for sub-pages not handled inline)
  const renderPageContent = () => {
    switch (currentPage) {
      case 'stock-statistics':
        return <ProductStatistics onBack={() => setCurrentPage('stock')} />;
      case 'sales-report':
        return <SalesReport onBack={() => setCurrentPage('reports')} />;
      case 'payment-report':
        return <PaymentReport onBack={() => setCurrentPage('reports')} />;
      case 'stock-report':
        return <StockReport onBack={() => setCurrentPage('reports')} />;
      case 'dues-report':
        return <DuesReport onBack={() => setCurrentPage('reports')} onNavigate={handleNavigate} />;
      case 'products-report':
        return <ProductsReport onBack={() => setCurrentPage('reports')} />;
      case 'categories-report':
        return <CategoriesReport onBack={() => setCurrentPage('reports')} />;
      case 'customers-report':
        return <CustomersReport onBack={() => setCurrentPage('reports')} />;
      case 'supplier-report':
        return <SupplierReport onBack={() => setCurrentPage('reports')} />;
      case 'profit-report':
        return <ProfitReport onBack={() => setCurrentPage('reports')} />;
      case 'expenses-report':
        return <ExpensesReport onBack={() => setCurrentPage('expenses')} />;
      case 'menu':
        return (
          <div className="p-4 overflow-y-auto h-full">
            <div className="mb-4 flex items-center justify-between">
              <h1 className="text-2xl font-bold">{t('menu')}</h1>
              <Button size="sm" variant="outline" onClick={() => setCurrentPage('dashboard')}>
                {tc('back')}
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {filteredNavItems
                .filter((item) => MORE_MENU_PAGE_IDS.includes(item.id as PageType))
                .map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setCurrentPage(item.id)}
                    className="flex flex-col items-center justify-center p-4 rounded-xl border bg-card hover:bg-primary/10 transition-colors gap-2"
                  >
                    {item.icon}
                    <span className="text-sm font-medium">{t(item.id as any)}</span>
                  </button>
                ))}
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  // ✅ HYDRATION GUARD: Prevent SSR/client mismatch by not rendering until hydrated
  if (!isHydrated) {
    return (
      <div className="h-dvh w-full flex items-center justify-center bg-slate-100/50 dark:bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground animate-pulse">Loading Workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-dvh w-full overflow-hidden flex flex-col lg:flex-row bg-slate-100/50 dark:bg-background">
      <KeyboardShortcuts
        activePage={currentPage}
        setActivePage={setCurrentPage}
        onCheckout={handleOpenCheckout}
        onNewBill={handleNewBill}
        onSearch={handleSearchFocus}
        onAddProduct={handleAddProduct}
        onBarcodeScan={handleOpenMobileScanner}
      />
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 border-r border-border/50 bg-card shrink-0 no-print shadow-xs z-10 transition-all duration-300">
        {renderSidebar()}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 relative">
        {/* Mobile Header */}
        <header className="lg:hidden shrink-0 border-b border-border/50 bg-card/80 backdrop-blur-md px-2.5 py-1 pt-[calc(env(safe-area-inset-top)+0.25rem)] no-print sticky top-0 z-20">
          <div className="flex items-center justify-between gap-1.5 min-h-9">
            {/* Store Name */}
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              <div className="w-7 h-7 rounded-md bg-primary/10 flex items-center justify-center shadow-sm shrink-0">
                <Store className="w-3.5 h-3.5 text-primary" />
              </div>
              <div className="min-w-0">
                <h1 className="font-bold text-xs bg-linear-to-r from-primary to-primary/70 bg-clip-text text-transparent truncate">{storeName}</h1>
                {currentPage !== 'billing' && (
                  <p className="text-[9px] text-muted-foreground truncate leading-none mt-0.5">
                    {currentPage === 'menu' ? t('menu') : t(currentPage as any)}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsComamOpen(true)}
                className="h-8 w-8 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 touch-manipulation relative"
                aria-label="comam AI Voice Assistant"
                title="comam AI — ভয়েস বিলিং (Alt+V)"
              >
                <Sparkles className="h-4 w-4 animate-pulse text-emerald-500" />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-500" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsShiftModalOpen(true)}
                className="h-8 w-8 text-emerald-600 dark:text-emerald-400 hover:bg-primary/10 touch-manipulation relative"
                aria-label="Shift register"
                title="শিফট রেজিস্টার"
              >
                <Banknote className="h-4 w-4" />
                {activeShift && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                )}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsCashierPinOpen(true)}
                className="h-8 w-8 text-indigo-600 dark:text-indigo-400 hover:bg-primary/10 touch-manipulation"
                aria-label="Lock register"
                title="কাউন্টার লক"
              >
                <UserCog className="h-4 w-4" />
              </Button>
              {!isOnline && (
                <Badge variant="secondary" className="text-[9px] h-5 px-1 bg-amber-500/15 text-amber-700 dark:text-amber-400 border-0 mr-0.5">
                  <WifiOff className="w-2.5 h-2.5 mr-0.5" />
                  Offline
                </Badge>
              )}
              <Button variant="ghost" size="icon" onClick={toggleTheme} className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-primary/10 touch-manipulation" aria-label="Toggle theme">
                {resolvedTheme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              </Button>
              <Button variant="ghost" size="icon" onClick={toggleLanguage} className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-primary/10 touch-manipulation" aria-label="Toggle language">
                <Languages className="h-3.5 w-3.5" />
              </Button>
              <NotificationBell variant="mobile" />
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="relative flex-1 flex flex-col min-h-0 overflow-hidden bg-background lg:rounded-tl-2xl lg:shadow-[-4px_0_24px_-12px_rgba(0,0,0,0.1)] lg:border-t lg:border-l lg:border-border/50">
          {/* Dashboard Page */}
          {(currentPage === 'dashboard' || isDashboardMounted) && (
            <div
              className={cn("absolute inset-0 flex flex-col animate-page-enter", currentPage !== 'dashboard' && "hidden")}
            >
              <Dashboard onNavigate={handleNavigate} refreshKey={dashboardRefreshKey} />
            </div>
          )}

          {/* Billing Page */}
          <div
            className={cn("absolute inset-0 flex flex-col animate-page-enter", currentPage !== 'billing' && "hidden")}
          >
            <div className="flex h-full">
              {/* Product Grid (desktop only) */}
              <div className="flex-1 hidden sm:flex flex-col overflow-hidden">
                {isLoading ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="text-center">
                      <Package className="w-12 h-12 text-muted-foreground mx-auto mb-4 animate-pulse" />
                      <p className="text-muted-foreground">Loading products...</p>
                    </div>
                  </div>
                ) : (
                  <ProductGrid searchFocusKey={searchFocusKey} />
                )}
              </div>

              {/* Mobile billing: cart + scan button (no product list) */}
              <div className="flex-1 flex flex-col overflow-hidden w-full sm:hidden min-h-0">
                <div className="px-1.5 py-1.5 border-b bg-background shrink-0">
                  <div className="flex flex-row items-center gap-1.5 w-full">
                    <div className="relative flex-1 min-w-0">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                      <Input
                        type="text"
                        enterKeyHint="search"
                        autoComplete="off"
                        autoCorrect="off"
                        spellCheck={false}
                        placeholder={tc('search_products')}
                        value={mobileSearchQuery}
                        onChange={(e) => handleMobileSearchChange(e.target.value)}
                        className="pl-8 pr-8 h-9 text-sm rounded-lg touch-manipulation"
                      />
                      {mobileSearchQuery && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="absolute right-0.5 top-1/2 -translate-y-1/2 h-8 w-8 p-0 touch-manipulation"
                          onClick={() => { setMobileSearchQuery(''); }}
                          aria-label="Clear Search"
                        >
                          <X className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
                    <Button size="icon" className="shrink-0 h-9 w-9 rounded-lg touch-manipulation" onClick={handleOpenMobileScanner} aria-label="Scan Barcode">
                      <ScanLine className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {/* Search Results */}
                {mobileSearchQuery && (
                  <div className="border-b bg-background max-h-[38dvh] overflow-y-auto overscroll-contain shrink-0 shadow-sm z-10">
                    <div className="p-1.5">
                      <h3 className="text-[10px] font-medium mb-1 px-1 text-muted-foreground uppercase tracking-wide">
                        {tc('results')} ({mobileSearchResults.length})
                      </h3>
                      {mobileSearchResults.length === 0 ? (
                        <p className="text-xs text-muted-foreground p-1.5">{tc('no_products_found')}</p>
                      ) : (
                        <div className="space-y-0.5">
                          {mobileSearchResults.slice(0, 15).map((product) => (
                            <button
                              key={product.id}
                              type="button"
                              className="flex w-full items-center justify-between gap-2 px-2 py-1.5 rounded-lg border bg-card hover:bg-muted/50 active:bg-muted cursor-pointer touch-manipulation text-left min-h-10"
                              onClick={() => {
                                addItem(product, 1);
                                setMobileSearchQuery('');
                                if (navigator?.vibrate) navigator.vibrate(30);
                              }}
                            >
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-xs truncate leading-tight">{product.name}</p>
                                <p className="text-[10px] text-muted-foreground truncate leading-tight">
                                  {product.barcode ? `${product.barcode} · ` : ''}
                                  {product.currentStock <= 0 ? (
                                    <span className="text-destructive">{tc('out_of_stock')}</span>
                                  ) : (
                                    <span>{tc('stock')}: {product.currentStock}</span>
                                  )}
                                </p>
                              </div>
                              <div className="text-right shrink-0">
                                <p className="font-semibold text-xs tabular-nums text-primary">{formatPrice(product.sellingPrice)}</p>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex-1 min-h-0 overflow-hidden">
                  <CartPanel onCheckout={handleOpenCheckout} onVoice={() => setIsComamOpen(true)} customers={customers} onScan={handleOpenMobileScanner} />
                </div>
              </div>

              {/* Desktop Cart Panel */}
              <aside className="hidden sm:block w-96 border-l bg-card shrink-0">
                <CartPanel onCheckout={handleOpenCheckout} onVoice={() => setIsComamOpen(true)} customers={customers} onScan={handleOpenMobileScanner} />
              </aside>
            </div>
          </div>

          {/* Stock Page */}
          {currentPage === 'stock' && (
            <div className="absolute inset-0 flex flex-col animate-page-enter">
              <StockManagement
                onAddProduct={handleAddProduct}
                onEditProduct={handleEditProduct}
                onAddStock={handleAddStock}
                onDeleteProduct={handleDeleteProduct}
                onStatistics={() => setCurrentPage('stock-statistics')}
              />
            </div>
          )}

          {/* Parties Page */}
          {currentPage === 'parties' && (
            <div className="absolute inset-0 flex flex-col animate-page-enter">
              <PartiesManagement refreshKey={partiesRefreshKey} />
            </div>
          )}

          {/* Due Collection Page */}
          {currentPage === 'due-collection' && (
            <div className="absolute inset-0 flex flex-col animate-page-enter">
              <DueCollection />
            </div>
          )}

          {/* Purchase Orders Page */}
          {currentPage === 'purchase-orders' && (
            <div className="absolute inset-0 flex flex-col animate-page-enter">
              <PurchaseOrderManagement />
            </div>
          )}

          {/* Reports Page */}
          {currentPage === 'reports' && (
            <div className="absolute inset-0 flex flex-col animate-page-enter">
              <Reports onNavigate={handleNavigate} />
            </div>
          )}

          {/* Expenses Page */}
          {currentPage === 'expenses' && (
            <div className="absolute inset-0 flex flex-col animate-page-enter">
              <Expenses onReport={() => setCurrentPage('expenses-report')} />
            </div>
          )}

          {/* Settings Page */}
          {currentPage === 'settings' && (
            <div className="absolute inset-0 flex flex-col animate-page-enter">
              <SettingsManagement />
            </div>
          )}

          {/* Other sub-reports or pages that do not need caching */}
          {['stock-statistics', 'expenses-report', 'sales-report', 'payment-report', 'stock-report', 'dues-report', 'products-report', 'categories-report', 'customers-report', 'supplier-report', 'profit-report', 'menu'].includes(currentPage) && (
            <div key={currentPage} className="absolute inset-0 flex flex-col animate-page-enter">
              {renderPageContent()}
            </div>
          )}

          {(currentPage === 'transactions') && (
            <div className="absolute inset-0 flex flex-col animate-page-enter">
              <TransactionHistory />
            </div>
          )}
          {/* Users management has been moved inside Settings */}
          {(currentPage === 'audit') && (
            <div className="absolute inset-0 flex flex-col animate-page-enter">
              <AuditLogs />
            </div>
          )}
        </main>
      {/* Liquid Glass Bottom Navigation */}
      <nav
        className={cn(
          "lg:hidden fixed z-30 liquid-glass-nav transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]",
          (isKeyboardOpen || !isNavVisible)
            ? "translate-y-[150%] opacity-0 pointer-events-none" // Scroll/Keyboard এ হাইড
            : "translate-y-0 opacity-100" // ডিফল্ট অবস্থায় শো
        )}
      >
        <div className="flex items-stretch justify-between gap-1">
          {mobileBottomNavItems.map((item) => {
            // Direct bottom-nav items always take priority over 'more'
            const directNavIds = new Set(mobileBottomNavItems.filter(i => i.id !== 'more').map(i => i.id));
            const isActive = item.id === 'more'
              ? filteredMoreMenuItems.some(nav => nav.id === currentPage) && !directNavIds.has(currentPage)
              : currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'more') {
                    setMoreMenuOpen(true);
                  } else {
                    setCurrentPage(item.id as PageType);
                  }
                }}
                className={cn(
                  "flex flex-col items-center justify-center flex-1 min-w-0 py-1.5 px-1 rounded-full transition-all duration-300 touch-manipulation active:scale-95",
                  isActive
                    ? "nav-item-active text-foreground font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                )}
                aria-label={t(item.id as any)}
                aria-current={isActive ? 'page' : undefined}
              >
                <div className="relative [&>svg]:h-4 [&>svg]:w-4">
                  {item.icon}
                  {/* Cart item count badge on the billing button */}
                  {item.id === 'billing' && cartItemCount > 0 && (
                    <Badge className="absolute -top-1.5 -right-2 h-3.5 min-w-3.5 p-0 flex items-center justify-center text-[7px] text-white bg-red-500 border border-white dark:border-card">
                      {locale === 'bn' 
                        ? (cartItemCount > 9 ? '৯+' : convertEnglishToBengaliNumerals(cartItemCount)) 
                        : (cartItemCount > 9 ? '9+' : cartItemCount)}
                    </Badge>
                  )}
                </div>
                <span className="text-[10px] mt-0.5 truncate w-full text-center whitespace-nowrap">{t(item.id as any)}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile Cart Sheet — used when accessing cart from billing page header */}
      <Sheet open={mobileCartOpen} onOpenChange={setMobileCartOpen}>
        <SheetContent side="bottom" className="h-[88dvh] rounded-t-2xl p-0 overflow-hidden pb-[env(safe-area-inset-bottom)]">
          <SheetHeader className="px-3 py-1.5 border-b">
            <div className="mx-auto h-1 w-8 rounded-full bg-muted-foreground/30" aria-hidden />
            <SheetTitle className="text-sm font-semibold">{t('cart_nav')}</SheetTitle>
          </SheetHeader>
          <div className="h-[calc(100%-2.5rem)] overflow-hidden">
            <CartPanel onCheckout={() => { setMobileCartOpen(false); handleOpenCheckout(); }} onVoice={() => setIsComamOpen(true)} customers={customers} onScan={handleOpenMobileScanner} />
          </div>
        </SheetContent>
      </Sheet>

      {/* More Menu Bottom Sheet */}
      <Sheet open={moreMenuOpen} onOpenChange={setMoreMenuOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl p-0 max-h-[80dvh] overflow-hidden pb-[env(safe-area-inset-bottom)]">
          <SheetHeader className="px-4 pt-4 pb-2 border-b">
            <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-muted-foreground/30" aria-hidden />
            <SheetTitle className="text-base font-semibold">{t('more')}</SheetTitle>
          </SheetHeader>
          <div className="p-4 overflow-y-auto max-h-[calc(80dvh-5rem)] space-y-4 overscroll-contain">
            <div className="grid grid-cols-4 gap-2">
              {filteredMoreMenuItems.map((item) => {
                const isActive = currentPage === item.id;
                return (
                  <button
                    key={item.id}
                    className={cn(
                      "flex flex-col items-center gap-1.5 p-2 rounded-xl transition-all duration-200",
                      isActive
                        ? "bg-primary/10 text-primary"
                        : "hover:bg-muted text-muted-foreground hover:text-foreground"
                    )}
                    onClick={() => {
                      setCurrentPage(item.id);
                      setMoreMenuOpen(false);
                    }}
                  >
                    <div className={cn(
                      "h-10 w-10 rounded-full flex items-center justify-center",
                      isActive ? "bg-primary/20" : "bg-muted/50"
                    )}>
                      {item.icon}
                    </div>
                    <span className="text-[10px] font-medium leading-tight text-center truncate w-full">
                      {t(item.id as any)}
                    </span>
                  </button>
                );
              })}
            </div>
            
            <Separator />

            {/* Quick Retail Actions in Mobile Sheet */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => { setIsShiftModalOpen(true); setMoreMenuOpen(false); }}
                className="flex items-center gap-2 p-2.5 rounded-lg border bg-muted/30 text-xs font-medium hover:bg-muted text-foreground transition-colors text-left"
              >
                <Banknote className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="truncate">শিফট রেজিস্টার</span>
              </button>
              <button
                type="button"
                onClick={() => { setIsDayCloseModalOpen(true); setMoreMenuOpen(false); }}
                className="flex items-center gap-2 p-2.5 rounded-lg border bg-muted/30 text-xs font-medium hover:bg-muted text-foreground transition-colors text-left"
              >
                <CalendarCheck className="w-4 h-4 text-blue-600 shrink-0" />
                <span className="truncate">ডে ক্লোজ (Z-রিপোর্ট)</span>
              </button>
              <button
                type="button"
                onClick={() => { setIsImportModalOpen(true); setMoreMenuOpen(false); }}
                className="flex items-center gap-2 p-2.5 rounded-lg border bg-muted/30 text-xs font-medium hover:bg-muted text-foreground transition-colors text-left"
              >
                <FileSpreadsheet className="w-4 h-4 text-amber-600 shrink-0" />
                <span className="truncate">পণ্য CSV</span>
              </button>
              <button
                type="button"
                onClick={() => { setIsBarcodeLabelModalOpen(true); setMoreMenuOpen(false); }}
                className="flex items-center gap-2 p-2.5 rounded-lg border bg-muted/30 text-xs font-medium hover:bg-muted text-foreground transition-colors text-left"
              >
                <Barcode className="w-4 h-4 text-purple-600 shrink-0" />
                <span className="truncate">বারকোড স্টিকার</span>
              </button>
            </div>
            
            <Separator />
            
            <div className="flex flex-col gap-3 pt-1 pb-4">
              {activeUser && (
                <div className="flex items-center gap-3 px-2 mb-1">
                  <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center text-blue-700 dark:text-blue-300 font-bold shrink-0">
                    {(activeUser.name || activeUser.email || 'U')[0].toUpperCase()}
                  </div>
                  <div>
                    <p className="font-semibold text-sm leading-none mb-1">{activeUser.name || activeUser.email}</p>
                    <Badge variant="outline" className="text-[10px] px-1 py-0 h-4 uppercase font-bold tracking-wider text-muted-foreground">
                      {userRole}
                    </Badge>
                  </div>
                </div>
              )}
              <Button
                variant="destructive"
                className="w-full gap-2 h-10 rounded-xl font-medium"
                onClick={() => {
                  setMoreMenuOpen(false);
                  logout();
                }}
              >
                {t('logout')}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Mobile Scanner Dialog */}
      <CameraScannerDialog
        open={isMobileScannerOpen}
        onOpenChange={(open) => {
          setIsMobileScannerOpen(open);
          if (!open) { setScannedItems([]); setLiveScanError(null); }
        }}
        onBarcodeScanned={handleBarcodeDetected}
        scannedItems={scannedItems}
        liveExternalError={liveScanError}
      />

      {/* Checkout Dialog */}
      <CheckoutDialog
        open={isCheckoutOpen}
        onOpenChange={(open) => {
          setCheckoutOpen(open);
          // Reset completed sale when dialog closes
          if (!open) {
            setCompletedCheckoutSale(null);
          }
        }}
        onComplete={handleCheckoutComplete}
        isProcessing={isProcessingPayment}
        completedSale={completedCheckoutSale}
      />

      {/* Add Stock Dialog */}
      <AddStockDialog
        open={isAddStockOpen}
        onOpenChange={setIsAddStockOpen}
        product={selectedProduct}
        onSubmit={handleStockEntry}
      />

      {/* Product Dialog */}
      {isProductDialogOpen && (
        <ProductDialog
          open={isProductDialogOpen}
          onOpenChange={setIsProductDialogOpen}
          product={selectedProduct}
          onSubmit={handleProductSave}
        />
      )}

      {/* Print Dialog */}
      <PrintDialog
        open={isPrintDialogOpen}
        onOpenChange={setPrintDialogOpen}
        sale={currentSale}
      />

      {/* Shift Management Modal */}
      <ShiftManagementModal
        open={isShiftModalOpen}
        onOpenChange={setIsShiftModalOpen}
        onShiftStatusChange={(shift) => setActiveShift(shift)}
      />

      {/* Product CSV Import/Export Modal */}
      <ProductImportModal
        open={isImportModalOpen}
        onOpenChange={setIsImportModalOpen}
        onImportSuccess={() => refreshProductsFromServer().catch(console.error)}
      />

      {/* Day Close Z-Report Modal */}
      <DayCloseReportModal
        open={isDayCloseModalOpen}
        onOpenChange={setIsDayCloseModalOpen}
        businessName={storeName}
      />

      {/* Fast Cashier PIN Switch / Lock Modal */}
      <CashierPinModal
        open={isCashierPinOpen}
        onOpenChange={setIsCashierPinOpen}
        cashierName={activeUser?.name || tc('cashier')}
        onSuccess={() => {
          toast({
            title: tc('unlock_counter'),
            description: tc('ready_now', { name: activeUser?.name || tc('cashier') }),
          });
        }}
      />

      {/* Barcode Label Printing Modal */}
      <BarcodeLabelModal
        open={isBarcodeLabelModalOpen}
        onOpenChange={setIsBarcodeLabelModalOpen}
        products={products}
        businessName={storeName}
      />

      {/* Comam AI Voice Assistant Dialog */}
      <ComamVoiceAssistant
        isOpen={isComamOpen}
        onClose={() => setIsComamOpen(false)}
        onOpenCheckout={handleOpenCheckout}
      />

      {/* Comam Floating Microphone Button */}
      <ComamFab onClick={() => setIsComamOpen(true)} />
  </div>
</div>
  );
}

