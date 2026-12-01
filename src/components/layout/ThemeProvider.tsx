"use client";

import * as React from "react";
import type {
  FontSizePreference,
  ReadingFontPreference,
  ThemePreference,
} from "@/types/notes";

const THEME_STORAGE_KEY = "tdtu-notes-theme";
const FONT_SIZE_STORAGE_KEY = "tdtu-notes-font-size";
const READING_FONT_STORAGE_KEY = "tdtu-notes-reading-font";

export interface ThemeContextValue {
  theme: ThemePreference;
  resolvedTheme: "light" | "dark";
  fontSize: FontSizePreference;
  readingFont: ReadingFontPreference;
  setTheme: (theme: ThemePreference) => void;
  toggleTheme: () => void;
  setFontSize: (fontSize: FontSizePreference) => void;
  setReadingFont: (readingFont: ReadingFontPreference) => void;
}

const ThemeContext = React.createContext<ThemeContextValue>({
  theme: "system",
  resolvedTheme: "light",
  fontSize: "normal",
  readingFont: "sans",
  setTheme: () => {},
  toggleTheme: () => {},
  setFontSize: () => {},
  setReadingFont: () => {},
});

function isThemePreference(val: string | null): val is ThemePreference {
  return val === "light" || val === "dark" || val === "system";
}

function isFontSizePreference(val: string | null): val is FontSizePreference {
  return val === "small" || val === "normal" || val === "large";
}

function isReadingFontPreference(
  val: string | null,
): val is ReadingFontPreference {
  return val === "sans" || val === "serif";
}

export interface ThemeProviderProps {
  initialTheme?: ThemePreference;
  initialFontSize?: FontSizePreference;
  initialReadingFont?: ReadingFontPreference;
  children: React.ReactNode;
}

/**
 * Quan ly che do Light/Dark/System, co chu (small/normal/large) va font doc (sans/serif).
 */
export function ThemeProvider({
  initialTheme = "system",
  initialFontSize = "normal",
  initialReadingFont = "sans",
  children,
}: ThemeProviderProps) {
  const [theme, setThemeState] = React.useState<ThemePreference>(initialTheme);
  const [fontSize, setFontSizeState] =
    React.useState<FontSizePreference>(initialFontSize);
  const [readingFont, setReadingFontState] =
    React.useState<ReadingFontPreference>(initialReadingFont);
  const [systemDark, setSystemDark] = React.useState<boolean>(false);

  // Dong bo tu localStorage sau mount neu nguoi dung da luu tuy chon cuc bo
  React.useEffect(() => {
    try {
      const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
      const storedFontSize = window.localStorage.getItem(FONT_SIZE_STORAGE_KEY);
      const storedReadingFont = window.localStorage.getItem(
        READING_FONT_STORAGE_KEY,
      );

      if (isThemePreference(storedTheme)) {
        setThemeState(storedTheme);
      }
      if (isFontSizePreference(storedFontSize)) {
        setFontSizeState(storedFontSize);
      }
      if (isReadingFontPreference(storedReadingFont)) {
        setReadingFontState(storedReadingFont);
      }
    } catch {
      // Bo qua neu localStorage bi chan
    }
  }, []);

  // Lang nghe prefers-color-scheme tu he dieu hanh
  React.useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemDark(media.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      setSystemDark(event.matches);
    };

    media.addEventListener("change", handleChange);
    return () => media.removeEventListener("change", handleChange);
  }, []);

  const resolvedTheme: "light" | "dark" =
    theme === "dark" || (theme === "system" && systemDark) ? "dark" : "light";

  // Cap nhat class `dark` va data attributes tren <html>
  React.useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    root.setAttribute("data-font-size", fontSize);
    root.setAttribute("data-reading-font", readingFont);
  }, [resolvedTheme, fontSize, readingFont]);

  const setTheme = React.useCallback((next: ThemePreference) => {
    setThemeState(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Bo qua loi storage
    }
  }, []);

  const toggleTheme = React.useCallback(() => {
    const next: ThemePreference = resolvedTheme === "dark" ? "light" : "dark";
    setTheme(next);
  }, [resolvedTheme, setTheme]);

  const setFontSize = React.useCallback((next: FontSizePreference) => {
    setFontSizeState(next);
    try {
      window.localStorage.setItem(FONT_SIZE_STORAGE_KEY, next);
    } catch {
      // Bo qua loi storage
    }
  }, []);

  const setReadingFont = React.useCallback((next: ReadingFontPreference) => {
    setReadingFontState(next);
    try {
      window.localStorage.setItem(READING_FONT_STORAGE_KEY, next);
    } catch {
      // Bo qua loi storage
    }
  }, []);

  const value = React.useMemo<ThemeContextValue>(
    () => ({
      theme,
      resolvedTheme,
      fontSize,
      readingFont,
      setTheme,
      toggleTheme,
      setFontSize,
      setReadingFont,
    }),
    [
      theme,
      resolvedTheme,
      fontSize,
      readingFont,
      setTheme,
      toggleTheme,
      setFontSize,
      setReadingFont,
    ],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return React.useContext(ThemeContext);
}
