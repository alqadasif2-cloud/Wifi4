import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import {
  CountryEntry,
  composeInternationalPhone,
  filterCountries,
  isValidLocalPhone,
  normalizeDigits,
} from '../data/countries';
import { CountryFlag } from './CountryFlag';

interface PhoneCountryInputProps {
  id: string;
  country: CountryEntry;
  localNumber: string;
  onCountryChange: (next: CountryEntry) => void;
  onLocalNumberChange: (next: string) => void;
  compact?: boolean;
  label?: string;
}

export const PhoneCountryInput: React.FC<PhoneCountryInputProps> = ({
  id,
  country,
  localNumber,
  onCountryChange,
  onLocalNumberChange,
  compact = false,
  label = 'رقم الهاتف',
}) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => filterCountries(search), [search]);
  const fullFormatted = useMemo(
    () => composeInternationalPhone(country, localNumber),
    [country, localNumber]
  );
  const valid = isValidLocalPhone(localNumber);

  useEffect(() => {
    if (!open) return;
    setActiveIndex(0);
    const timer = window.setTimeout(() => searchRef.current?.focus(), 20);
    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [search]);

  const handleSelect = (item: CountryEntry) => {
    onCountryChange(item);
    setOpen(false);
    setSearch('');
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => Math.min(prev + 1, Math.max(0, filtered.length - 1)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter' && filtered[activeIndex]) {
      e.preventDefault();
      handleSelect(filtered[activeIndex]);
    }
  };

  const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const cleaned = normalizeDigits(e.target.value).replace(/[^0-9\s-]/g, '').slice(0, 18);
    onLocalNumberChange(cleaned);
  };

  return (
    <div ref={rootRef} className="relative">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-semibold text-slate-700">
          {label}
        </label>
        <span className="flex items-center gap-1.5 text-[11px] text-slate-500">
          <CountryFlag iso={country.iso} className="h-3 w-[18px]" />
          <span className="truncate max-w-[120px]">{country.nameAr}</span>
        </span>
      </div>

      {/* Unified LTR Phone Input Shell */}
      <div
        dir="ltr"
        className={`group flex w-full items-stretch overflow-hidden rounded-xl border bg-slate-50/60 transition duration-150 focus-within:border-[#2563EB] focus-within:bg-white focus-within:ring-3 focus-within:ring-blue-500/15 ${
          open ? 'border-[#2563EB] bg-white ring-3 ring-blue-500/15' : 'border-slate-300 hover:border-slate-400'
        }`}
      >
        {/* Country Dial-Code Trigger */}
        <button
          type="button"
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-label={`اختيار مفتاح الدولة: ${country.nameAr} ${country.dialCode}`}
          onClick={() => setOpen((prev) => !prev)}
          className={`flex shrink-0 items-center gap-1.5 border-r border-slate-200 bg-white/80 text-slate-900 transition hover:bg-slate-100 focus-visible:outline-none ${
            compact ? 'min-h-[42px] px-2.5' : 'min-h-[46px] px-3'
          }`}
        >
          <CountryFlag iso={country.iso} className={compact ? 'h-3.5 w-5' : 'h-4 w-6'} />
          <span className={`font-mono font-semibold tabular-nums text-slate-800 ${compact ? 'text-[11px]' : 'text-xs'}`}>
            {country.dialCode}
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-150 ${open ? 'rotate-180 text-[#2563EB]' : ''}`}
          />
        </button>

        {/* Local Number Input */}
        <input
          id={id}
          type="tel"
          required
          dir="ltr"
          inputMode="tel"
          autoComplete="tel-national"
          value={localNumber}
          onChange={handleNumberChange}
          placeholder={country.example}
          className={`min-w-0 flex-1 bg-transparent font-mono tracking-wide text-slate-900 placeholder:font-mono placeholder:text-slate-400 focus:outline-none ${
            compact ? 'min-h-[42px] px-2.5 text-xs' : 'min-h-[46px] px-3.5 text-sm'
          }`}
        />
      </div>

      {/* Inline Formatted Preview */}
      {fullFormatted && (
        <div className="mt-1.5 flex items-center justify-end gap-2 text-[11px]">
          <span className={`font-mono font-medium tabular-nums ${valid ? 'text-emerald-700' : 'text-amber-700'}`} dir="ltr">
            {fullFormatted}
          </span>
        </div>
      )}

      {/* Searchable Country Dropdown */}
      {open && (
        <div
          role="listbox"
          aria-label="قائمة الدول ومفاتيح الاتصال"
          className={`absolute right-0 left-0 z-50 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_18px_40px_-14px_rgba(15,23,42,0.22)] ${
            compact ? 'bottom-[calc(100%-6px)] mb-1' : 'top-[calc(100%+4px)]'
          }`}
        >
          {/* Sticky Search Input */}
          <div className="border-b border-slate-100 bg-slate-50/70 p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="ابحث باسم الدولة أو المفتاح..."
                className={`w-full rounded-lg border border-slate-200 bg-white pr-8 pl-7 text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none ${
                  compact ? 'h-8 text-[11px]' : 'h-9 text-xs'
                }`}
              />
              {search && (
                <button
                  type="button"
                  aria-label="مسح البحث"
                  onClick={() => {
                    setSearch('');
                    searchRef.current?.focus();
                  }}
                  className="absolute left-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          {/* Country Rows */}
          <div
            ref={listRef}
            className={`phone-scroll overflow-y-auto py-1 ${compact ? 'max-h-[195px]' : 'max-h-[240px]'}`}
          >
            {filtered.length === 0 ? (
              <div className="px-3 py-5 text-center text-xs text-slate-500">
                لا توجد دولة مطابقة للبحث «{search}»
              </div>
            ) : (
              filtered.map((item, idx) => {
                const isSelected = item.iso === country.iso;
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={item.iso}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => handleSelect(item)}
                    className={`flex w-full items-center justify-between gap-2.5 px-3 text-right transition ${
                      compact ? 'py-2 text-[11px]' : 'py-2.5 text-xs'
                    } ${
                      isSelected
                        ? 'bg-blue-50/90 text-[#1D4ED8]'
                        : isActive
                          ? 'bg-slate-100/90 text-slate-900'
                          : 'text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <CountryFlag iso={item.iso} className={compact ? 'h-3.5 w-5' : 'h-4 w-6'} />
                      <div className="min-w-0 truncate">
                        <span className="font-semibold">{item.nameAr}</span>
                        {!compact && (
                          <span className="mr-1.5 text-[11px] font-normal text-slate-400">
                            {item.nameEn}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5" dir="ltr">
                      <span className="font-mono font-semibold tabular-nums text-slate-600">
                        {item.dialCode}
                      </span>
                      {isSelected && <Check className="h-3.5 w-3.5 text-[#2563EB]" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
