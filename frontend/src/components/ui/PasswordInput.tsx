"use client";

import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import styles from "./PasswordInput.module.css";

export interface PasswordInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  className?: string;
}

export function PasswordInput({ className, ...rest }: PasswordInputProps) {
  const [isVisible, setIsVisible] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const toggleVisibility = () => {
    setIsVisible(!isVisible);
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' && inputRef.current) {
      inputRef.current.form?.requestSubmit();
    }
  };

  return (
    <div className={styles.container}>
      <input
        {...rest}
        ref={inputRef}
        type={isVisible ? "text" : "password"}
        className={`${styles.input} ${className || ''}`}
        onKeyDown={handleKeyDown}
      />
      <button
        type="button"
        className={styles.toggleButton}
        onClick={toggleVisibility}
        aria-label={isVisible ? "Hide password" : "Show password"}
        aria-pressed={isVisible}
      >
        {isVisible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}
