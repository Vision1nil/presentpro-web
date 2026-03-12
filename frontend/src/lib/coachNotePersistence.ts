export const COACH_NOTE_PERSISTENCE_ERROR =
  "Coach notes were generated, but they could not be saved to your account. You can still read them here, but they will not appear in history.";
export const COACH_NOTE_SAVE_VERIFICATION_ERROR =
  "Coach notes were generated, but we could not confirm that they were saved to your account. Refresh this page before leaving if you need to verify history.";

export interface CoachConversationSaveSnapshot {
  noteId?: string | null;
  notes: string;
  date?: string | null;
}

export interface SavedCoachNoteSnapshot {
  id: string;
  notes: string;
  createdAt: string | null;
}

export type CoachSaveResult =
  | {
      status: "saved";
      savedCoachNote: SavedCoachNoteSnapshot;
    }
  | {
      status: "error";
      message: string;
    };

export function resolveCoachSaveResult(
  conversation: CoachConversationSaveSnapshot
): CoachSaveResult {
  if (!conversation.noteId) {
    return {
      status: "error",
      message: COACH_NOTE_PERSISTENCE_ERROR,
    };
  }

  return {
    status: "saved",
    savedCoachNote: {
      id: String(conversation.noteId),
      notes: String(conversation.notes),
      createdAt: conversation.date ?? null,
    },
  };
}
