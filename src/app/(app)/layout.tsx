import * as React from "react";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { asTypedSupabase } from "@/components/dashboard/typed-supabase";
import type {
  FontSizePreference,
  ReadingFontPreference,
  ThemePreference,
} from "@/types/notes";
import { ThemeProvider } from "@/components/layout";
import { ToastProvider } from "@/components/ui";

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let initialTheme: ThemePreference = "system";
  let initialFontSize: FontSizePreference = "normal";
  let initialReadingFont: ReadingFontPreference = "sans";

  if (isSupabaseConfigured()) {
    try {
      const supabase = asTypedSupabase(await createClient());
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("theme, font_size, reading_font")
          .eq("id", user.id)
          .maybeSingle();

        if (profile) {
          initialTheme = profile.theme;
          initialFontSize = profile.font_size;
          initialReadingFont = profile.reading_font;
        }
      }
    } catch {
      // Fallback sang tuy chon mac dinh neu chua ket noi duoc Supabase
    }
  }

  return (
    <ThemeProvider
      initialTheme={initialTheme}
      initialFontSize={initialFontSize}
      initialReadingFont={initialReadingFont}
    >
      <ToastProvider>{children}</ToastProvider>
    </ThemeProvider>
  );
}
