"use client";

import { useRef, useEffect } from "react";
import { Search, X } from "lucide-react";

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  className?: string;
}

export default function SearchInput({
  value,
  onChange,
  placeholder = "Search...",
  autoFocus = false,
  className = "",
}: SearchInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoFocus && inputRef.current) {
      inputRef.current.focus();
    }
  }, [autoFocus]);

  const handleClear = () => {
    onChange("");
    inputRef.current?.focus();
  };

  return (
    <div className={`relative ${className}`}>
      <Search
        size={18}
        className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--pp-text-muted)] pointer-events-none"
      />
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="
          w-full
          pl-10
          pr-10
          py-2.5
          rounded-xl
          border
          border-[var(--pp-border)]
          bg-[var(--pp-surface)]
          text-[var(--pp-text)]
          text-sm
          placeholder:text-[var(--pp-text-muted)]
          transition-colors
          duration-150
          focus:outline-none
          focus:border-[var(--pp-accent)]
          focus:bg-[var(--pp-bg-subtle)]
        "
      />
      {value && (
        <button
          type="button"
          onClick={handleClear}
          className="
            absolute
            right-3
            top-1/2
            -translate-y-1/2
            p-0.5
            rounded
            text-[var(--pp-text-muted)]
            hover:text-[var(--pp-text)]
            hover:bg-[var(--pp-border)]
            transition-colors
            duration-150
          "
          aria-label="Clear search"
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
}
