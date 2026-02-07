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
    });
  } catch (error) {
    console.error('[Profile] Update error:', error);
    return { error: 'Failed to update profile. Please try again.' };
  }

  revalidatePath("/app/profile");
  return { success: true };
}

export async function updatePreferences(formData: FormData) {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Not authenticated" };
  }

  const savePracticeVideos = formData.get("save_practice_videos") === "on";

  try {
    await serverPatchProfile({
      save_practice_videos: savePracticeVideos,
    });
  } catch (error) {
    console.error('[Profile] Update preferences error:', error);
    return { error: 'Failed to update preferences. Please try again.' };
  }

  revalidatePath("/app/profile");
  return { success: true };
}

export async function changePassword(currentPassword: string, newPassword: string) {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Not authenticated" };
  }

  if (!user.email) {
    return { error: "User email not found" };
  }

  // First verify the current password by attempting to sign in
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: currentPassword,
  });

  if (signInError) {
    return { error: "Current password is incorrect" };
  }

  // Update the password
  const { error: updateError } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (updateError) {
    console.error('[Profile] Change password error:', updateError);
    return { error: 'Failed to change password. Please try again.' };
  }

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
