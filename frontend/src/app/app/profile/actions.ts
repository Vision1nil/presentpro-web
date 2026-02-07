"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { serverDeleteCoachNote, serverPatchProfile } from "@/lib/services/serverApi";
import { revalidatePath } from "next/cache";

export async function updateProfile(formData: FormData) {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Not authenticated" };
  }

  const firstName = String(formData.get("first_name") ?? "").trim() || null;
  const lastName = String(formData.get("last_name") ?? "").trim() || null;
  const dateOfBirth = String(formData.get("date_of_birth") ?? "").trim() || null;

  try {
    await serverPatchProfile({
      first_name: firstName,
      last_name: lastName,
      date_of_birth: dateOfBirth,
      save_practice_videos: formData.get("save_practice_videos") === "on",
    });
  } catch (error) {
    console.error('[Profile] Update error:', error);
    return { error: 'Failed to update profile. Please try again.' };
  }

  revalidatePath("/app/profile");
  return { success: true };
}

export async function deleteCoachNote(noteId: string) {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Not authenticated" };
  }

  try {
    await serverDeleteCoachNote(noteId);
  } catch (error) {
    console.error('[Profile] Delete coach note error:', error);
    return { error: 'Failed to delete note. Please try again.' };
  }

  revalidatePath("/app/profile");
  return { success: true };
}
