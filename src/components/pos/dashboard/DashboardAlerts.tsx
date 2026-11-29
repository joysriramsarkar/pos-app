'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Package,
  Clock,
  ArrowRight,
  TrendingDown,
  TrendingUp,
  RefreshCw,
  Bell,
  Users,
  Truck,
  ChevronRight,
} from 'lucide-react';
import { useLocale } from 'next-intl';
import { cn } from '@/lib/utils';

export interface DashboardAlertsProps {
  onNavigate?: (page: string) => void;
  onOpenShiftModal?: () => void;
}

const ALERT_ICONS: Record<string, React.ReactNode> = {
  LOW_STOCK: <Package className="w-3.5 h-3.5" />,
  SHIFT_OPEN: <Clock className="w-3.5 h-3.5" />,
  SHIFT_UNCLOSED: <Clock className="w-3.5 h-3.5" />,
  OVERDUE_CUSTOMER: <Users className="w-3.5 h-3.5" />,
  OVERDUE_RECEIVABLE: <Users className="w-3.5 h-3.5" />,
  OVERDUE_SUPPLIER: <Truck className="w-3.5 h-3.5" />,
  OVERDUE_PAYABLE: <Truck className="w-3.5 h-3.5" />,
  SALES_TREND_UP: <TrendingUp className="w-3.5 h-3.5" />,
  SALES_TREND_DOWN: <TrendingDown className="w-3.5 h-3.5" />,
  SYNC_PENDING: <RefreshCw className="w-3.5 h-3.5" />,
};

function toneOf(severity: string) {
  if (severity === 'critical' || severity === 'error') {
    return { box: 'bg-rose-500/10 text-rose-600 dark:text-rose-400', pill: 'bg-rose-500/15 text-rose-700 dark:text-rose-400', label: 'জরুরি' };
  }
  if (severity === 'warning') {
    return { box: 'bg-amber-500/10 text-amber-600 dark:text-amber-400', pill: 'bg-amber-500/15 text-amber-700 dark:text-amber-400', label: 'খেয়াল করুন' };
  }
  if (severity === 'success') {
    return { box: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400', pill: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400', label: 'ভালো' };
  }
  return { box: 'bg-blue-500/10 text-blue-600 dark:text-blue-400', pill: 'bg-blue-500/15 text-blue-700 dark:text-blue-400', label: 'তথ্য' };
}

export function DashboardAlerts({ onNavigate, onOpenShiftModal }: DashboardAlertsProps) {
  const locale = useLocale();
  const isBn = locale === 'bn';
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [expanded, setExpanded] = useState(false);

  const fetchAlerts = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/dashboard/alerts?include=summary');
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) {
        setAlerts(data.data.alerts || []);
      }
    } catch (err) {
      console.error('Failed to fetch dashboard alerts:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-muted/30 border border-border/40 text-[11px] text-muted-foreground animate-pulse">
        <RefreshCw className="w-3 h-3 animate-spin text-primary" />
        সতর্কবার্তা চেক করা হচ্ছে...
      </div>
    );
  }

  if (alerts.length === 0) return null;

  const visibleAlerts = expanded ? alerts : alerts.slice(0, 3);
  const remaining = alerts.length - visibleAlerts.length;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between px-0.5">
        <h3 className="text-[10px] font-bold text-muted-foreground flex items-center gap-1.5 uppercase tracking-wider">
          <Bell className="w-3 h-3 text-primary" />
          সতর্কবার্তা ও জরুরি কাজ ({alerts.length})
        </h3>
        <Button
          variant="ghost"
          size="sm"
          onClick={fetchAlerts}
          className="h-5 px-1.5 text-[9px] text-muted-foreground hover:text-foreground"
        >
          <RefreshCw className="w-2.5 h-2.5 mr-0.5" />
          রিফ্রেশ
        </Button>
      </div>

      <Card className="py-0 gap-0 rounded-xl overflow-hidden border-border/60 shadow-xs">
        {visibleAlerts.map((alert) => {
          const tone = toneOf(alert.severity);
          const title = isBn ? alert.titleBn || alert.title : alert.title || alert.titleBn;
          const message = isBn ? alert.messageBn || alert.message : alert.message || alert.messageBn;

          return (
            <button
              key={alert.id}
              type="button"
              onClick={() => {
                if (alert.type === 'SHIFT_OPEN' && onOpenShiftModal) {
                  onOpenShiftModal();
                } else if (alert.actionUrl && onNavigate) {
                  const page = alert.actionUrl.split('page=')[1];
                  onNavigate(page || alert.actionUrl);
                }
              }}
              className="w-full min-h-11 flex items-center gap-2 px-2.5 py-1.5 text-left transition-colors hover:bg-muted/40 active:bg-muted/60 border-b border-border/50 last:border-b-0"
            >
              <span className={cn('w-7 h-7 rounded-lg flex items-center justify-center shrink-0', tone.box)}>
                {ALERT_ICONS[alert.type] || <Bell className="w-3.5 h-3.5" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-semibold text-foreground leading-tight truncate">{title}</span>
                {message && message !== title && (
                  <span className="block text-[9.5px] text-muted-foreground leading-tight truncate mt-0.5">{message}</span>
                )}
              </span>
              <Badge variant="outline" className={cn('hidden sm:inline-flex border-0 text-[8px] px-1.5 h-4 font-bold shrink-0', tone.pill)}>
                {tone.label}
              </Badge>
              <ChevronRight className="w-3 h-3 text-muted-foreground/50 shrink-0" />
            </button>
          );
        })}

        {remaining > 0 && (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="w-full flex items-center justify-center gap-1 py-1.5 text-[9.5px] font-semibold text-primary hover:bg-primary/5 border-t border-border/50"
          >
            আরও {remaining}টি সতর্কবার্তা দেখুন
            <ArrowRight className="w-2.5 h-2.5" />
          </button>
        )}
      </Card>
    </div>
  );
}
