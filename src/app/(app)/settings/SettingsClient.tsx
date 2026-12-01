"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Camera,
  Check,
  KeyRound,
  LogOut,
  Monitor,
  Moon,
  Sun,
  Type,
  User,
} from "lucide-react";
import type {
  FolderRecord,
  FontSizePreference,
  ProfileRecord,
  ReadingFontPreference,
  TagRecord,
  ThemePreference,
} from "@/types/notes";
import { createClient } from "@/lib/supabase/client";
import { asTypedSupabase } from "@/components/dashboard/typed-supabase";
import { AppShell, useTheme } from "@/components/layout";
import { Button, Input, useToast } from "@/components/ui";

export interface SettingsClientProps {
  initialProfile: ProfileRecord;
  folders: FolderRecord[];
  tags: TagRecord[];
}

const ALLOWED_AVATAR_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

/**
 * Giao dien cai dat ho so, anh dai dien, giao dien sang/toi, co chu, font doc va doi mat khau.
 */
export function SettingsClient({
  initialProfile,
  folders,
  tags,
}: SettingsClientProps) {
  const router = useRouter();
  const { toast } = useToast();
  const {
    theme,
    fontSize,
    readingFont,
    setTheme,
    setFontSize,
    setReadingFont,
  } = useTheme();

  const [profile, setProfile] = React.useState<ProfileRecord>(initialProfile);
  const [displayName, setDisplayName] = React.useState(
    initialProfile.display_name,
  );
  const [savingProfile, setSavingProfile] = React.useState(false);
  const [uploadingAvatar, setUploadingAvatar] = React.useState(false);
  const [savingPreferences, setSavingPreferences] = React.useState(false);

  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [passwordError, setPasswordError] = React.useState<string | undefined>();
  const [changingPassword, setChangingPassword] = React.useState(false);

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleAvatarChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
      toast({
        title: "Định dạng ảnh không hỗ trợ",
        description: "Vui lòng chọn ảnh PNG, JPG hoặc WebP.",
        variant: "error",
      });
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      toast({
        title: "Ảnh quá lớn",
        description: "Dung lượng ảnh đại diện tối đa là 2 MB.",
        variant: "error",
      });
      return;
    }

    setUploadingAvatar(true);
    try {
      const supabase = asTypedSupabase(createClient());
      const safeExt = file.name.split(".").pop()?.toLowerCase() || "png";
      const filePath = `${profile.id}/avatar-${Date.now()}.${safeExt}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: true,
        });

      if (uploadError) {
        throw new Error(uploadError.message);
      }

      const { data: publicData } = supabase.storage
        .from("avatars")
        .getPublicUrl(filePath);

      const avatarUrl = publicData.publicUrl;

      const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: avatarUrl })
        .eq("id", profile.id);

      if (updateError) {
        throw new Error(updateError.message);
      }

      await supabase.auth.updateUser({
        data: { avatar_url: avatarUrl },
      });

      setProfile((prev) => ({ ...prev, avatar_url: avatarUrl }));
      toast({ title: "Đã cập nhật ảnh đại diện", variant: "success" });
    } catch (err) {
      toast({
        title: "Không thể tải ảnh đại diện",
        description: err instanceof Error ? err.message : "Vui lòng thử lại.",
        variant: "error",
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = displayName.trim();
    if (trimmed.length < 2) {
      toast({
        title: "Tên hiển thị quá ngắn",
        description: "Tên hiển thị cần tối thiểu 2 ký tự.",
        variant: "warning",
      });
      return;
    }

    setSavingProfile(true);
    try {
      const supabase = asTypedSupabase(createClient());
      const { error } = await supabase
        .from("profiles")
        .update({ display_name: trimmed })
        .eq("id", profile.id);

      if (error) throw new Error(error.message);

      await supabase.auth.updateUser({
        data: { display_name: trimmed },
      });

      setProfile((prev) => ({ ...prev, display_name: trimmed }));
      toast({ title: "Đã lưu thông tin hồ sơ", variant: "success" });
    } catch (err) {
      toast({
        title: "Lỗi lưu hồ sơ",
        description: err instanceof Error ? err.message : "Vui lòng thử lại.",
        variant: "error",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const persistAppearancePreference = async (patch: {
    theme?: ThemePreference;
    font_size?: FontSizePreference;
    reading_font?: ReadingFontPreference;
  }) => {
    if (patch.theme) setTheme(patch.theme);
    if (patch.font_size) setFontSize(patch.font_size);
    if (patch.reading_font) setReadingFont(patch.reading_font);

    setSavingPreferences(true);
    try {
      const supabase = asTypedSupabase(createClient());
      const { error } = await supabase
        .from("profiles")
        .update(patch)
        .eq("id", profile.id);

      if (error) throw new Error(error.message);
      setProfile((prev) => ({ ...prev, ...patch }));
    } catch (err) {
      toast({
        title: "Đã áp dụng cục bộ",
        description:
          err instanceof Error
            ? `Chưa đồng bộ được lên máy chủ: ${err.message}`
            : "Chưa đồng bộ được lên máy chủ.",
        variant: "warning",
      });
    } finally {
      setSavingPreferences(false);
    }
  };

  const handleChangePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setPasswordError(undefined);

    if (newPassword.length < 8) {
      setPasswordError("Mật khẩu mới cần tối thiểu 8 ký tự.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Mật khẩu xác nhận không khớp.");
      return;
    }

    setChangingPassword(true);
    try {
      const supabase = asTypedSupabase(createClient());
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) throw new Error(error.message);

      setNewPassword("");
      setConfirmPassword("");
      toast({ title: "Đã đổi mật khẩu thành công", variant: "success" });
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : "Không thể đổi mật khẩu.",
      );
    } finally {
      setChangingPassword(false);
    }
  };

  const handleSignOut = async () => {
    try {
      const supabase = asTypedSupabase(createClient());
      await supabase.auth.signOut();
    } finally {
      router.push("/login");
      router.refresh();
    }
  };

  const initials = (profile.display_name || "T").trim().slice(0, 1).toUpperCase();

  return (
    <AppShell
      profile={profile}
      folders={folders}
      tags={tags}
      currentPath="/settings"
      mobileTitle="Cài đặt"
      onSignOut={handleSignOut}
    >
      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 md:px-8 md:py-8">
        <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-5">
          <div>
            <Link
              href="/notes"
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-ink-secondary)] hover:text-[var(--color-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Quay lại bảng ghi chú</span>
            </Link>
            <h1 className="text-[26px] font-bold tracking-[-0.02em]">
              Cài đặt tài khoản & giao diện
            </h1>
            <p className="mt-1 text-sm text-[var(--color-ink-secondary)]">
              Tùy chỉnh không gian đọc viết và quản lý bảo mật cá nhân.
            </p>
          </div>
        </div>

        <div className="mt-6 space-y-6">
          {/* 1. Ho so ca nhan */}
          <section className="rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
            <div className="flex items-center gap-2 text-base font-semibold">
              <User className="h-4 w-4 text-[var(--color-primary)]" strokeWidth={1.5} />
              <h2>Hồ sơ cá nhân</h2>
            </div>

            <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="relative shrink-0">
                {profile.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={profile.avatar_url}
                    alt={profile.display_name}
                    className="h-16 w-16 rounded-full border border-[var(--color-border)] object-cover"
                  />
                ) : (
                  <span className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-[var(--color-primary-soft)] text-xl font-bold text-[var(--color-primary)]">
                    {initials}
                  </span>
                )}
              </div>

              <div className="space-y-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
                <Button
                  variant="secondary"
                  size="sm"
                  loading={uploadingAvatar}
                  onClick={() => fileInputRef.current?.click()}
                  leftIcon={<Camera className="h-3.5 w-3.5" strokeWidth={1.5} />}
                >
                  Đổi ảnh đại diện
                </Button>
                <p className="text-xs text-[var(--color-ink-muted)]">
                  Hỗ trợ PNG, JPG, WebP dung lượng tối đa 2 MB.
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Tên hiển thị"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={80}
                  required
                />
                <Input
                  label="Email"
                  value={profile.email}
                  disabled
                  hint="Email đăng nhập được quản lý bởi Supabase Auth."
                />
              </div>

              <div className="flex justify-end">
                <Button type="submit" loading={savingProfile}>
                  Lưu hồ sơ
                </Button>
              </div>
            </form>
          </section>

          {/* 2. Giao dien & Trải nghiệm đọc */}
          <section className="rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-base font-semibold">
                <Type className="h-4 w-4 text-[var(--color-primary)]" strokeWidth={1.5} />
                <h2>Giao diện & trải nghiệm đọc</h2>
              </div>
              {savingPreferences && (
                <span className="text-xs text-[var(--color-ink-muted)]">
                  Đang lưu...
                </span>
              )}
            </div>

            <div className="mt-5 space-y-5">
              {/* Theme Mode */}
              <div>
                <span className="mb-2 block text-xs font-semibold text-[var(--color-ink-secondary)]">
                  Chế độ màu sắc
                </span>
                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      {
                        value: "light",
                        label: "Sáng",
                        icon: <Sun className="h-4 w-4" strokeWidth={1.5} />,
                      },
                      {
                        value: "dark",
                        label: "Tối",
                        icon: <Moon className="h-4 w-4" strokeWidth={1.5} />,
                      },
                      {
                        value: "system",
                        label: "Hệ thống",
                        icon: <Monitor className="h-4 w-4" strokeWidth={1.5} />,
                      },
                    ] as const
                  ).map((opt) => {
                    const active = theme === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          void persistAppearancePreference({ theme: opt.value })
                        }
                        className={[
                          "flex items-center justify-center gap-2 rounded-[6px] border px-3 py-2.5 text-sm font-medium transition-colors",
                          active
                            ? "border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]"
                            : "border-[var(--color-border)] bg-[var(--color-canvas)] text-[var(--color-ink-secondary)] hover:text-[var(--color-ink-primary)]",
                        ].join(" ")}
                      >
                        {opt.icon}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Font Size */}
              <div>
                <span className="mb-2 block text-xs font-semibold text-[var(--color-ink-secondary)]">
                  Cỡ chữ trình soạn thảo
                </span>
                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      { value: "small", label: "Nhỏ (14px)" },
                      { value: "normal", label: "Chuẩn (16px)" },
                      { value: "large", label: "Lớn (18px)" },
                    ] as const
                  ).map((opt) => {
                    const active = fontSize === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          void persistAppearancePreference({
                            font_size: opt.value,
                          })
                        }
                        className={[
                          "flex items-center justify-center gap-1.5 rounded-[6px] border px-3 py-2.5 text-sm font-medium transition-colors",
                          active
                            ? "border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]"
                            : "border-[var(--color-border)] bg-[var(--color-canvas)] text-[var(--color-ink-secondary)] hover:text-[var(--color-ink-primary)]",
                        ].join(" ")}
                      >
                        {active && <Check className="h-3.5 w-3.5" strokeWidth={2} />}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Reading Font */}
              <div>
                <span className="mb-2 block text-xs font-semibold text-[var(--color-ink-secondary)]">
                  Phông chữ đọc & viết
                </span>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    aria-pressed={readingFont === "sans"}
                    onClick={() =>
                      void persistAppearancePreference({ reading_font: "sans" })
                    }
                    className={[
                      "flex flex-col items-start rounded-[10px] border p-3.5 text-left transition-colors",
                      readingFont === "sans"
                        ? "border-[var(--color-primary)] bg-[var(--color-primary-soft)]"
                        : "border-[var(--color-border)] bg-[var(--color-canvas)] hover:border-[var(--color-ink-muted)]/50",
                    ].join(" ")}
                  >
                    <span className="text-sm font-semibold text-[var(--color-ink-primary)]">
                      Be Vietnam Pro (Sans)
                    </span>
                    <span className="mt-1 text-xs text-[var(--color-ink-secondary)]">
                      Sắc nét, hiện đại, tối ưu dấu tiếng Việt ở mọi kích thước.
                    </span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={readingFont === "serif"}
                    onClick={() =>
                      void persistAppearancePreference({ reading_font: "serif" })
                    }
                    className={[
                      "flex flex-col items-start rounded-[10px] border p-3.5 text-left transition-colors",
                      readingFont === "serif"
                        ? "border-[var(--color-primary)] bg-[var(--color-primary-soft)]"
                        : "border-[var(--color-border)] bg-[var(--color-canvas)] hover:border-[var(--color-ink-muted)]/50",
                    ].join(" ")}
                  >
                    <span
                      className="text-sm font-semibold text-[var(--color-ink-primary)]"
                      style={{ fontFamily: "var(--font-serif-stack)" }}
                    >
                      Literata (Reading Serif)
                    </span>
                    <span className="mt-1 text-xs text-[var(--color-ink-secondary)]">
                      Êm dịu như trang sách in cho bài luận và ghi chú dài.
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 3. Doi mat khau */}
          <section className="rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
            <div className="flex items-center gap-2 text-base font-semibold">
              <KeyRound className="h-4 w-4 text-[var(--color-primary)]" strokeWidth={1.5} />
              <h2>Đổi mật khẩu</h2>
            </div>

            <form onSubmit={handleChangePassword} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Mật khẩu mới"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Tối thiểu 8 ký tự"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
                <Input
                  label="Xác nhận mật khẩu mới"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Nhập lại mật khẩu mới"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  error={passwordError}
                  required
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <Button
                  variant="danger-ghost"
                  onClick={handleSignOut}
                  leftIcon={<LogOut className="h-4 w-4" strokeWidth={1.5} />}
                >
                  Đăng xuất thiết bị này
                </Button>
                <Button type="submit" loading={changingPassword}>
                  Cập nhật mật khẩu
                </Button>
              </div>
            </form>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
