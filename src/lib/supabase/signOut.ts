import { supabase } from "./client";

// Shared by AccountWidget.astro (header) and AccountSidebar.astro (account
// pages) - both render their own sign-out button and used to each
// implement this identically.
export function bindSignOutButton(button: HTMLButtonElement | null | undefined) {
  button?.addEventListener("click", async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.error("Failed to sign out", err);
    }
    window.location.href = "/";
  });
}
