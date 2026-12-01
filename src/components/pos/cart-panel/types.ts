import type { Customer } from '@/types/pos';

export interface CartPanelProps {
  onCheckout: () => void;
  onVoice?: () => void;
  customers?: Customer[];
  onScan?: () => void;
}
