import { useEffect } from 'react';
import { useCustomersStore } from '@/stores/pos-store';
import { CustomersDB, setActiveTenant } from '@/lib/offline/indexeddb';

export function usePosCustomers(activeUser?: { businessId?: string } | null) {
  const businessId = activeUser?.businessId;

  useEffect(() => {
    // Wait for the authenticated session: on a fresh login (especially the
    // Google popup flow) the first render happens before next-auth has
    // resolved, and IndexedDB has no tenant to open yet.
    if (!businessId) return;

    setActiveTenant(businessId);
    let cancelled = false;

    const loadCustomers = async () => {
      const { setCustomers, setLoading: setCustomersLoading } = useCustomersStore.getState();
      setCustomersLoading(true);
      try {
        // First load from IndexedDB for instant search
        const cachedCustomers = await CustomersDB.getAll();
        if (!cancelled && cachedCustomers.length > 0) {
          setCustomers(cachedCustomers);
        }

        // Then fetch from API to update
        const res = await fetch('/api/customers');
        if (res.ok) {
          const { data } = await res.json();
          if (cancelled) return;
          setCustomers(data);
          // Update IndexedDB with fresh data
          await CustomersDB.upsertMany(data);
        }
      } catch (error) {
        // Offline / transient IndexedDB failure: keep whatever is in memory.
        console.warn('Failed to load customers (cache or API):', error);
      } finally {
        if (!cancelled) useCustomersStore.getState().setLoading(false);
      }
    };

    loadCustomers();

    return () => {
      cancelled = true;
    };
  }, [businessId]);
}
