import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Scan } from 'lucide-react';

interface MarginDropdownProps {
  value: number;
  onChange: (nextMargin: number) => void;
  min?: number;
  max?: number;
}

const PRESET_MARGINS = [5, 10] as const;

export const MarginDropdown: React.FC<MarginDropdownProps> = ({
  value,
  onChange,
  min = 0,
  max = 150,
}) => {
  const [open, setOpen] = useState(false);
  const [customInput, setCustomInput] = useState(String(value));
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const clampMargin = (raw: number) =>
    Math.max(min, Math.min(max, Math.round(raw)));

  useEffect(() => {
    if (open) {
      setCustomInput(String(value));
    }
  }, [open, value]);

  // Compute portal menu position aligned directly under trigger button
  useEffect(() => {
    if (!open) return;

    const updatePosition = () => {
      const btn = triggerRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const menuWidth = 204;
      const clampedLeft = Math.min(
        rect.left,
        Math.max(8, window.innerWidth - menuWidth - 8)
      );
      setMenuPos({
        top: rect.bottom + 5,
        left: clampedLeft,
      });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open]);

  // Close on outside click or Escape key
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleSelectPreset = (preset: number) => {
    onChange(clampMargin(preset));
    setOpen(false);
  };

  const handleCommitCustom = () => {
    const parsed = parseInt(customInput.trim(), 10);
    if (Number.isNaN(parsed)) {
      inputRef.current?.focus();
      return;
    }
    onChange(clampMargin(parsed));
    setOpen(false);
  };

  return (
    <div className="relative inline-block shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        title="Choisir la marge de sécurité"
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[7px] text-xs font-medium border transition-colors whitespace-nowrap shrink-0 select-none ${
          open
            ? 'bg-[#E5E8EC] border-[#94A3B8] text-slate-900'
            : 'bg-[#ECEEF1] border-[#CBD2DC] text-slate-800 hover:bg-[#E4E7EC] hover:border-[#B6C0CE]'
        }`}
      >
        <Scan className="w-3.5 h-3.5 text-slate-700 shrink-0" />
        <span className="font-sans">Marge {value} px</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-150 shrink-0 ${
            open ? 'rotate-180 text-slate-700' : ''
          }`}
        />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="dialog"
            aria-label="Sélection de la marge de sécurité"
            style={{ top: menuPos.top, left: menuPos.left }}
            className="fixed z-50 w-[204px] bg-white border border-[#CBD2DC] rounded-[8px] shadow-lg py-1.5 text-slate-800"
          >
            {/* Preset Options */}
            <div role="listbox" aria-label="Marges prédéfinies" className="px-1.5 space-y-0.5">
              {PRESET_MARGINS.map((preset) => {
                const isSelected = value === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelectPreset(preset)}
                    className={`w-full flex items-center justify-between px-2 py-1.5 rounded-[6px] text-xs font-medium transition-colors ${
                      isSelected
                        ? 'bg-[#ECEEF1] text-slate-900 font-semibold'
                        : 'text-slate-700 hover:bg-[#F4F5F7] hover:text-slate-900'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Scan
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isSelected ? 'text-slate-800' : 'text-slate-500'
                        }`}
                      />
                      <span>Marge {preset} px</span>
                    </span>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 text-slate-700 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* 1px soft gray separator */}
            <div className="my-1.5 h-px bg-[#E2E5EA]" />

            {/* Custom numeric input + validation button */}
            <div className="px-2 pt-0.5 pb-1">
              <span className="block text-[11px] font-medium text-slate-500 mb-1.5">
                Marge personnalisée
              </span>
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <input
                    ref={inputRef}
                    type="number"
                    min={min}
                    max={max}
                    step={1}
                    value={customInput}
                    onChange={(e) => setCustomInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleCommitCustom();
                      }
                    }}
                    aria-label="Marge personnalisée en pixels"
                    className="w-full pl-2.5 pr-7 py-1 text-xs font-mono-tabular text-slate-900 bg-[#F7F8FA] border border-[#CBD2DC] rounded-[6px] focus:outline-none focus:bg-white focus:border-[#94A3B8]"
                  />
                  <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-slate-400 font-medium">
                    px
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleCommitCustom}
                  title="Valider la marge"
                  aria-label="Valider la marge personnalisée"
                  className="h-[28px] w-[28px] inline-flex items-center justify-center rounded-[6px] bg-[#ECEEF1] border border-[#CBD2DC] text-slate-700 hover:bg-[#E0E4EA] hover:border-[#94A3B8] hover:text-slate-900 transition-colors shrink-0"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
