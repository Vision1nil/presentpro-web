"use client";

import type { SessionPhase } from "@/lib/types/practice";

type SessionPhaseAction = {
  type: "transition";
  next: SessionPhase;
};

function isValidTransition(from: SessionPhase, to: SessionPhase): boolean {
  if (from.type === to.type) {
    return true;
  }

  switch (from.type) {
    case "idle":
      return to.type === "initializing" || to.type === "error";
    case "initializing":
      return to.type === "countdown" || to.type === "error";
    case "countdown":
      return to.type === "countdown" || to.type === "running" || to.type === "error";
    case "running":
      return to.type === "finalizing" || to.type === "error";
    case "finalizing":
      return to.type === "error";
    case "error":
      return to.type === "initializing";
    case "finished":
      return false;
    default:
      return false;
  }
}

export function sessionPhaseReducer(state: SessionPhase, action: SessionPhaseAction): SessionPhase {
  if (action.type !== "transition") {
    return state;
  }

  if (!isValidTransition(state, action.next)) {
    console.warn("[Session] Ignoring invalid phase transition", state.type, "->", action.next.type);
    return state;
  }

  return action.next;
}
