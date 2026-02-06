'use client';

import type { ImprovementMode } from '@/lib/types/improvements';
import styles from './improvements.module.css';

export interface ModeToggleProps {
  mode: ImprovementMode;
  onModeChange: (mode: ImprovementMode) => void;
  availableModes: ImprovementMode[];
}

export function ModeToggle({ mode, onModeChange, availableModes }: ModeToggleProps) {
  // If only one mode available, still render gracefully but essentially do nothing
  if (availableModes.length <= 1) {
    return null;
  }

  const modeLabels: Record<ImprovementMode, string> = {
    deca: 'DECA',
    interview: 'Interview',
  };

  return (
    <div className={styles.modeToggleContainer}>
      <div className={styles.modeTogglePill}>
        {availableModes.map((m) => (
          <button
            key={m}
            type="button"
            className={`${styles.modeToggleBtn} ${mode === m ? styles.modeToggleBtnActive : ''}`}
            onClick={() => onModeChange(m)}
            aria-pressed={mode === m}
          >
            {modeLabels[m]}
          </button>
        ))}
      </div>
    </div>
  );
}
