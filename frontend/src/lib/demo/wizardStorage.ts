import {
  DEFAULT_DEMO_WIZARD_STATE,
  deserializeDemoWizardState,
  normalizeDemoWizardState,
  serializeDemoWizardState,
  type DemoWizardState,
} from "./wizardState";

const DEMO_WIZARD_STORAGE_KEY = "presentpro_demo_wizard_v1";

export function readDemoWizardState(): DemoWizardState {
  if (typeof window === "undefined") return DEFAULT_DEMO_WIZARD_STATE;
  const raw = window.localStorage.getItem(DEMO_WIZARD_STORAGE_KEY);
  return normalizeDemoWizardState(deserializeDemoWizardState(raw));
}

export function readOptionalDemoWizardState(): DemoWizardState | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(DEMO_WIZARD_STORAGE_KEY);
  return deserializeDemoWizardState(raw);
}

export function saveDemoWizardState(next: DemoWizardState): DemoWizardState {
  const state: DemoWizardState = { ...next, savedAt: Date.now() };
  if (typeof window !== "undefined") {
    const serialized = serializeDemoWizardState(state);
    if (serialized) {
      window.localStorage.setItem(DEMO_WIZARD_STORAGE_KEY, serialized);
    }
  }
  return state;
}

export function clearDemoWizardState(): void {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(DEMO_WIZARD_STORAGE_KEY);
  }
}
