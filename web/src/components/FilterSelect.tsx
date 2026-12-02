import { useEffect, useId, useMemo, useRef, useState } from "react";

export interface SelectOption {
  value: string;
  label: string;
}

interface FilterSelectProps {
  id: string;
  label: string;
  value: string;
  options: SelectOption[];
  placeholder?: string;
  searchable?: boolean;
  allowFreeText?: boolean;
  emptyOptionLabel?: string;
  onChange: (nextValue: string) => void;
}

export function FilterSelect({
  id,
  label,
  value,
  options,
  placeholder = "Pilih...",
  searchable = false,
  allowFreeText = false,
  emptyOptionLabel,
  onChange,
}: FilterSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  const MAX_VISIBLE_OPTIONS = 80;

  const normalizedOptions = useMemo(() => {
    const base = emptyOptionLabel ? [{ value: "", label: emptyOptionLabel }, ...options] : options;
    const q = (allowFreeText ? value : query).trim().toLowerCase();
    if (!q) return base;
    const starts: SelectOption[] = [];
    const contains: SelectOption[] = [];
    for (const opt of base) {
      const lower = opt.label.toLowerCase();
      if (lower.startsWith(q)) {
        starts.push(opt);
      } else if (lower.includes(q)) {
        contains.push(opt);
      }
    }
    return [...starts, ...contains];
  }, [options, emptyOptionLabel, allowFreeText, value, query]);

  const visibleOptions = useMemo(
    () => normalizedOptions.slice(0, MAX_VISIBLE_OPTIONS),
    [normalizedOptions]
  );

  const selectedLabel = useMemo(() => {
    if (allowFreeText) return value;
    const hit = options.find((o) => o.value === value);
    if (hit) return hit.label;
    return emptyOptionLabel ?? placeholder;
  }, [allowFreeText, options, value, emptyOptionLabel, placeholder]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (open && searchable && !allowFreeText) {
      window.setTimeout(() => searchInputRef.current?.focus(), 20);
    }
    if (!open) {
      setQuery("");
      setActiveIndex(-1);
    }
  }, [open, searchable, allowFreeText]);

  const handleSelect = (val: string) => {
    onChange(val);
    setOpen(false);
  };

  const handleKeyNav = (e: React.KeyboardEvent) => {
    if (!open && (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ")) {
      if (!allowFreeText || e.key === "ArrowDown") {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(visibleOptions.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" && activeIndex >= 0 && visibleOptions[activeIndex]) {
      e.preventDefault();
      handleSelect(visibleOptions[activeIndex].value);
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <label htmlFor={id} className="block text-sm font-semibold">
        {label}
      </label>

      {allowFreeText ? (
        <div className="relative mt-1.5">
          <input
            id={id}
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-autocomplete="list"
            className="field-input pr-16"
            placeholder={placeholder}
            value={value}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              onChange(e.target.value);
              setOpen(true);
              setActiveIndex(-1);
            }}
            onKeyDown={handleKeyNav}
          />
          <div className="absolute inset-y-0 right-2 flex items-center gap-1">
            {value && (
              <button
                type="button"
                aria-label={`Hapus ${label}`}
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink-2)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--ink)]"
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            )}
            <button
              type="button"
              aria-label={`Buka daftar ${label}`}
              onClick={() => setOpen((v) => !v)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink-2)] hover:bg-[var(--surface)]"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform 150ms ease" }}
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
          </div>
        </div>
      ) : (
        <button
          id={id}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listboxId}
          onClick={() => setOpen((v) => !v)}
          onKeyDown={handleKeyNav}
          className="field-input mt-1.5 flex items-center justify-between gap-2 text-left"
        >
          <span className="truncate">{selectedLabel}</span>
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="shrink-0 text-[var(--ink-2)]"
            style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform 150ms ease" }}
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      )}

      {open && (
        <div className="mt-1.5 overflow-hidden rounded-[16px] border border-[var(--line)] bg-[var(--white)] shadow-[var(--shadow-float)] lg:absolute lg:inset-x-0 lg:z-30">
          {searchable && !allowFreeText && (
            <div className="border-b border-[var(--line)] p-2">
              <input
                ref={searchInputRef}
                type="search"
                className="field-input min-h-[38px] rounded-[10px] py-1.5 text-xs"
                placeholder={`Cari ${label.toLowerCase()}...`}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={handleKeyNav}
              />
            </div>
          )}

          <ul
            id={listboxId}
            role="listbox"
            aria-label={label}
            className="max-h-56 overflow-y-auto p-1.5"
          >
            {visibleOptions.length === 0 ? (
              <li className="px-3 py-2.5 text-xs text-[var(--muted)]">
                Tidak ada pilihan yang cocok.
              </li>
            ) : (
              <>
                {visibleOptions.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isHighlighted = idx === activeIndex;
                  return (
                    <li key={`${opt.value}-${opt.label}`} role="presentation">
                      <button
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => handleSelect(opt.value)}
                        className="flex min-h-[40px] w-full items-center justify-between gap-2 rounded-[10px] px-3 py-2 text-left text-sm transition-colors"
                        style={{
                          background: isSelected
                            ? "var(--sky-100)"
                            : isHighlighted
                              ? "var(--surface)"
                              : "transparent",
                          color: isSelected ? "var(--primary-deep)" : "var(--ink)",
                          fontWeight: isSelected ? 600 : 500,
                        }}
                      >
                        <span className="truncate">{opt.label}</span>
                        {isSelected && (
                          <span aria-hidden="true" className="shrink-0 text-xs font-bold">
                            ✓
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
                {normalizedOptions.length > MAX_VISIBLE_OPTIONS && (
                  <li className="px-3 py-2 text-[11px] text-[var(--muted)]">
                    Menampilkan {MAX_VISIBLE_OPTIONS} dari{" "}
                    {normalizedOptions.length.toLocaleString("id-ID")} pilihan — ketik untuk mempersempit.
                  </li>
                )}
              </>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
