'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

/**
 * Country calling codes we actually expect for this POS. The dial code is
 * stored with the number as E.164 (`+919382526198`) so identity lookups work
 * without guessing a region from the bare digits.
 */
export const PHONE_COUNTRIES = [
  { code: '+91', label: 'IN +91', name: 'ভারত' },
  { code: '+880', label: 'BD +880', name: 'বাংলাদেশ' },
  { code: '+977', label: 'NP +977', name: 'নেপাল' },
  { code: '+975', label: 'BT +975', name: 'ভুটান' },
  { code: '+94', label: 'LK +94', name: 'শ্রীলঙ্কা' },
  { code: '+971', label: 'AE +971', name: 'সংযুক্ত আরব আমিরাত' },
  { code: '+966', label: 'SA +966', name: 'সৌদি আরব' },
  { code: '+974', label: 'QA +974', name: 'কাতার' },
  { code: '+965', label: 'KW +965', name: 'কুয়েত' },
  { code: '+968', label: 'OM +968', name: 'ওমান' },
  { code: '+65', label: 'SG +65', name: 'সিঙ্গাপুর' },
  { code: '+60', label: 'MY +60', name: 'মালয়েশিয়া' },
  { code: '+44', label: 'GB +44', name: 'যুক্তরাজ্য' },
  { code: '+1', label: 'US +1', name: 'যুক্তরাষ্ট্র/কানাডা' },
  { code: '+61', label: 'AU +61', name: 'অস্ট্রেলিয়া' },
] as const;

const DEFAULT_COUNTRY = '+91';

/** Split an E.164-ish value into a known dial code + local digits. */
function splitPhone(value: string, fallbackCode: string) {
  const raw = (value || '').trim();
  if (!raw) return { code: fallbackCode, local: '' };

  if (raw.startsWith('+')) {
    // Longest dial code first so +880 wins over +8x style prefixes.
    const match = [...PHONE_COUNTRIES]
      .sort((a, b) => b.code.length - a.code.length)
      .find((c) => raw.startsWith(c.code));
    if (match) {
      return { code: match.code, local: raw.slice(match.code.length).replace(/\D/g, '') };
    }
    // Unknown prefix (e.g. legacy "+9382526198"): keep the digits and let the
    // user pick the correct country instead of silently inventing one.
    return { code: fallbackCode, local: raw.replace(/\D/g, '') };
  }

  return { code: fallbackCode, local: raw.replace(/\D/g, '') };
}

export interface PhoneInputProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  /** Applied to both the dial-code trigger and the number input. */
  className?: string;
  defaultCountry?: string;
  'aria-invalid'?: boolean;
}

export function PhoneInput({
  id,
  value,
  onChange,
  placeholder = '98765 43210',
  disabled,
  className,
  defaultCountry = DEFAULT_COUNTRY,
  'aria-invalid': ariaInvalid,
}: PhoneInputProps) {
  const parsed = useMemo(() => splitPhone(value, defaultCountry), [value, defaultCountry]);
  const [code, setCode] = useState(parsed.code);
  const [local, setLocal] = useState(parsed.local);

  useEffect(() => {
    // An empty value means the field was cleared/reset: clear the digits but
    // keep the country the user picked. Otherwise follow the stored value.
    if (!value) {
      setLocal('');
      return;
    }
    setCode(parsed.code);
    setLocal(parsed.local);
  }, [value, parsed.code, parsed.local]);

  const emit = (nextCode: string, nextLocal: string) => {
    onChange(nextLocal ? `${nextCode}${nextLocal}` : '');
  };

  const handleCode = (nextCode: string) => {
    setCode(nextCode);
    emit(nextCode, local);
  };

  const handleLocal = (raw: string) => {
    const digits = raw.replace(/\D/g, '');
    setLocal(digits);
    emit(code, digits);
  };

  return (
    <div className="flex items-stretch gap-1.5 min-w-0">
      <Select value={code} onValueChange={handleCode} disabled={disabled}>
        <SelectTrigger
          className={cn('w-[96px] shrink-0 px-2 text-xs', className)}
          aria-label="Country code"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-h-72">
          {PHONE_COUNTRIES.map((country) => (
            <SelectItem key={country.code} value={country.code} className="text-xs">
              {country.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Input
        id={id}
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        placeholder={placeholder}
        value={local}
        onChange={(e) => handleLocal(e.target.value)}
        disabled={disabled}
        aria-invalid={ariaInvalid}
        className={cn('flex-1 min-w-0', className)}
      />
    </div>
  );
}
