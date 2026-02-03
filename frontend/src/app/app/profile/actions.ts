"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export async function updateProfile(formData: FormData) {
  const supabase = createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Not authenticated" };
  }

  const firstName = String(formData.get("first_name") ?? "").trim() || null;
  const lastName = String(formData.get("last_name") ?? "").trim() || null;
  const dateOfBirth = String(formData.get("date_of_birth") ?? "").trim() || null;

  const { error } = await supabase
    .from("profiles")
    .update({
      first_name: firstName,
      last_name: lastName,
      date_of_birth: dateOfBirth,
      save_practice_videos: formData.get("save_practice_videos") === "on",
    })
    .eq("id", user.id);

  if (error) {
    console.error('[Profile] Update error:', error);
    return { error: 'Failed to update profile. Please try again.' };
  }

  revalidatePath("/app/profile");
  return { success: true };
}

export async function deleteCoachNote(noteId: string) {
  const supabase = createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Not authenticated" };
  }

  const { error } = await supabase
    .from("llm_coach_notes")
    .delete()
    .eq("id", noteId)
    .eq("user_id", user.id);

  if (error) {
    console.error('[Profile] Delete coach note error:', error);
    return { error: 'Failed to delete note. Please try again.' };
  }

  revalidatePath("/app/profile");
  return { success: true };
}
