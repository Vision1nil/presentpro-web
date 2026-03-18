"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { serverDeleteCoachNote, serverPatchProfile } from "@/lib/services/serverApi";
import { revalidatePath } from "next/cache";

// SECURITY: Server-side password validation requirements
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_REQUIREMENTS = {
  minLength: PASSWORD_MIN_LENGTH,
  requireNumber: true,
  requireSpecialChar: true,
};

function validatePassword(password: string): { valid: boolean; message: string } {
  if (password.length < PASSWORD_REQUIREMENTS.minLength) {
    return { valid: false, message: `Password must be at least ${PASSWORD_REQUIREMENTS.minLength} characters` };
  }
  if (PASSWORD_REQUIREMENTS.requireNumber && !/[0-9]/.test(password)) {
    return { valid: false, message: "Password must contain at least one number" };
  }
  if (PASSWORD_REQUIREMENTS.requireSpecialChar && !/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    return { valid: false, message: "Password must contain at least one special character" };
  }
  return { valid: true, message: "" };
}

function isEmailPasswordUser(user: { app_metadata?: unknown }): boolean {
  const metadata =
    user.app_metadata && typeof user.app_metadata === "object"
      ? (user.app_metadata as Record<string, unknown>)
      : null;
  const provider = typeof metadata?.provider === "string" ? metadata.provider : null;
  const providers = Array.isArray(metadata?.providers)
    ? metadata.providers.filter((item): item is string => typeof item === "string")
    : [];

  if (providers.length > 0) {
    return providers.every((item) => item === "email");
  }

  return provider === "email";
}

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

  const savePracticeVideosValue = formData.get("save_practice_videos");
  const posthogAnalyticsValue = formData.get("posthog_analytics_enabled");

  const savePracticeVideos =
    savePracticeVideosValue === null ? undefined : savePracticeVideosValue === "on";
  const posthogAnalyticsEnabled =
    posthogAnalyticsValue === null ? undefined : posthogAnalyticsValue === "on";

  try {
    await serverPatchProfile({
      save_practice_videos: savePracticeVideos,
      posthog_analytics_enabled: posthogAnalyticsEnabled,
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

  if (!isEmailPasswordUser(user)) {
    return { error: "Password changes are only available for email/password accounts." };
  }

  // SECURITY: Server-side password validation (client-side can be bypassed)
  const passwordValidation = validatePassword(newPassword);
  if (!passwordValidation.valid) {
    return { error: passwordValidation.message };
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
