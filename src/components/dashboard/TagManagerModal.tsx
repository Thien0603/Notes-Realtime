"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import type { TagColorToken, TagRecord } from "@/types/notes";
import { createClient } from "@/lib/supabase/client";
import { asTypedSupabase } from "./typed-supabase";
import {
  Button,
  Dialog,
  Input,
  TAG_COLOR_LABELS,
  TAG_COLOR_TOKENS,
  TagChip,
  getTagDotStyle,
  useToast,
} from "@/components/ui";

export interface TagManagerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  tags: TagRecord[];
  onTagsChange: (tags: TagRecord[]) => void;
}

/**
 * Hop thoai tao va quan ly nhan da sac (6 cap mau WCAG AA).
 */
export function TagManagerModal({
  open,
  onOpenChange,
  userId,
  tags,
  onTagsChange,
}: TagManagerModalProps) {
  const { toast } = useToast();
  const [name, setName] = React.useState("");
  const [colorToken, setColorToken] = React.useState<TagColorToken>("cobalt");
  const [creating, setCreating] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;

    setCreating(true);
    try {
      const supabase = asTypedSupabase(createClient());
      const { data, error } = await supabase
        .from("tags")
        .insert({
          user_id: userId,
          name: trimmed,
          color_token: colorToken,
        })
        .select("*")
        .single();

      if (error || !data) {
        throw new Error(error?.message ?? "Không thể tạo nhãn.");
      }

      onTagsChange([...tags, data]);
      setName("");
      toast({ title: "Đã tạo nhãn mới", description: trimmed, variant: "success" });
    } catch (err) {
      toast({
        title: "Lỗi tạo nhãn",
        description: err instanceof Error ? err.message : "Tên nhãn có thể đã tồn tại.",
        variant: "error",
      });
    } finally {
      setCreating(false);
    }
  };

  const handleUpdateColor = async (tag: TagRecord, nextColor: TagColorToken) => {
    if (tag.color_token === nextColor) return;
    setBusyId(tag.id);
    try {
      const supabase = asTypedSupabase(createClient());
      const { data, error } = await supabase
        .from("tags")
        .update({ color_token: nextColor })
        .eq("id", tag.id)
        .select("*")
        .single();

      if (error || !data) {
        throw new Error(error?.message ?? "Không thể đổi màu nhãn.");
      }

      onTagsChange(tags.map((item) => (item.id === tag.id ? data : item)));
    } catch (err) {
      toast({
        title: "Lỗi cập nhật màu",
        description: err instanceof Error ? err.message : "Vui lòng thử lại.",
        variant: "error",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (tag: TagRecord) => {
    setBusyId(tag.id);
    try {
      const supabase = asTypedSupabase(createClient());
      const { error } = await supabase.from("tags").delete().eq("id", tag.id);
      if (error) {
        throw new Error(error.message);
      }
      onTagsChange(tags.filter((item) => item.id !== tag.id));
      toast({ title: "Đã xóa nhãn", description: tag.name });
    } catch (err) {
      toast({
        title: "Không thể xóa nhãn",
        description: err instanceof Error ? err.message : "Vui lòng thử lại.",
        variant: "error",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Quản lý nhãn"
      description="Phân loại nhanh ghi chú bằng 6 tông màu dịu mắt."
    >
      <form onSubmit={handleCreate} className="space-y-3">
        <Input
          label="Tên nhãn mới"
          placeholder="Ví dụ: Ôn thi, Quan trọng, Ý tưởng..."
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={36}
        />

        <div>
          <span className="mb-1.5 block text-xs font-semibold text-[var(--color-ink-secondary)]">
            Chọn màu sắc
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {TAG_COLOR_TOKENS.map((token) => {
              const selected = colorToken === token;
              return (
                <button
                  key={token}
                  type="button"
                  onClick={() => setColorToken(token)}
                  aria-pressed={selected}
                  title={TAG_COLOR_LABELS[token]}
                  className={[
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                    selected
                      ? "border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]"
                      : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-ink-secondary)] hover:bg-[var(--color-rail)]",
                  ].join(" ")}
                >
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 rounded-full"
                    style={getTagDotStyle(token)}
                  />
                  <span>{TAG_COLOR_LABELS[token]}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end">
          <Button
            type="submit"
            loading={creating}
            disabled={!name.trim()}
            leftIcon={<Plus className="h-4 w-4" strokeWidth={1.5} />}
          >
            Tạo nhãn
          </Button>
        </div>
      </form>

      <div className="mt-5 max-h-64 space-y-2 overflow-y-auto pr-1">
        {tags.length === 0 ? (
          <p className="rounded-[10px] border border-dashed border-[var(--color-border)] py-6 text-center text-sm text-[var(--color-ink-muted)]">
            Chưa có nhãn nào.
          </p>
        ) : (
          tags.map((tag) => {
            const isBusy = busyId === tag.id;
            return (
              <div
                key={tag.id}
                className="flex items-center justify-between gap-2 rounded-[6px] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2"
              >
                <TagChip name={tag.name} colorToken={tag.color_token} />

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1" role="group" aria-label={`Đổi màu nhãn ${tag.name}`}>
                    {TAG_COLOR_TOKENS.map((token) => (
                      <button
                        key={token}
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleUpdateColor(tag, token)}
                        title={TAG_COLOR_LABELS[token]}
                        aria-label={`Chọn màu ${TAG_COLOR_LABELS[token]}`}
                        className={[
                          "inline-flex h-5 w-5 items-center justify-center rounded-full border transition-transform hover:scale-110",
                          tag.color_token === token
                            ? "border-[var(--color-ink-primary)]"
                            : "border-transparent",
                        ].join(" ")}
                      >
                        <span
                          className="h-3 w-3 rounded-full"
                          style={getTagDotStyle(token)}
                        />
                      </button>
                    ))}
                  </div>

                  <Button
                    size="icon"
                    variant="danger-ghost"
                    disabled={isBusy}
                    aria-label={`Xóa nhãn ${tag.name}`}
                    onClick={() => void handleDelete(tag)}
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </Dialog>
  );
}
