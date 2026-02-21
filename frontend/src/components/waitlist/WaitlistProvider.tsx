"use client";

import { createContext, useContext, useMemo, useState } from "react";
import { WaitlistModal, type WaitlistModalPrefill } from "./WaitlistModal";

type WaitlistContextValue = {
  openWaitlist: (prefill?: WaitlistModalPrefill) => void;
};

const WaitlistContext = createContext<WaitlistContextValue | null>(null);

export function WaitlistProvider({ children }: { children: React.ReactNode }) {
  const [isVisible, setIsVisible] = useState(false);
  const [prefill, setPrefill] = useState<WaitlistModalPrefill | null>(null);

  const contextValue = useMemo<WaitlistContextValue>(() => {
    return {
      openWaitlist(nextPrefill?: WaitlistModalPrefill) {
        setPrefill(nextPrefill ?? null);
        setIsVisible(true);
      },
    };
  }, []);

  return (
    <WaitlistContext.Provider value={contextValue}>
      {children}
      <WaitlistModal
        isVisible={isVisible}
        prefill={prefill}
        onDismiss={() => setIsVisible(false)}
      />
    </WaitlistContext.Provider>
  );
}

export function useWaitlistModal(): WaitlistContextValue {
  const value = useContext(WaitlistContext);
  if (!value) {
    throw new Error("useWaitlistModal must be used inside WaitlistProvider");
  }
  return value;
}
