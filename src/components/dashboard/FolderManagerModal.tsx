"use client";

import * as React from "react";
import { Check, Folder, Pencil, Plus, Trash2, X } from "lucide-react";
import type { FolderRecord } from "@/types/notes";
import { createClient } from "@/lib/supabase/client";
import { asTypedSupabase } from "./typed-supabase";
import { Button, Dialog, Input, useToast } from "@/components/ui";

export interface FolderManagerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  folders: FolderRecord[];
  onFoldersChange: (folders: FolderRecord[]) => void;
}

/**
 * Hop thoai tao, doi ten va xoa thu muc cua nguoi dung.
 */
export function FolderManagerModal({
  open,
  onOpenChange,
  userId,
  folders,
  onFoldersChange,
}: FolderManagerModalProps) {
  const { toast } = useToast();
  const [newName, setNewName] = React.useState("");
  const [creating, setCreating] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editingName, setEditingName] = React.useState("");
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;

    setCreating(true);
    try {
      const supabase = asTypedSupabase(createClient());
      const { data, error } = await supabase
        .from("folders")
        .insert({
          user_id: userId,
          name: trimmed,
          position: folders.length,
        })
        .select("*")
        .single();

      if (error || !data) {
        throw new Error(error?.message ?? "Không thể tạo thư mục.");
      }

      onFoldersChange([...folders, data]);
      setNewName("");
      toast({ title: "Đã tạo thư mục", description: trimmed, variant: "success" });
    } catch (err) {
      toast({
        title: "Lỗi tạo thư mục",
        description: err instanceof Error ? err.message : "Vui lòng thử lại.",
        variant: "error",
      });
    } finally {
      setCreating(false);
    }
  };

  const handleRename = async (folder: FolderRecord) => {
    const trimmed = editingName.trim();
    if (!trimmed || trimmed === folder.name) {
      setEditingId(null);
      return;
    }

    setBusyId(folder.id);
    try {
      const supabase = asTypedSupabase(createClient());
      const { data, error } = await supabase
        .from("folders")
        .update({ name: trimmed })
        .eq("id", folder.id)
        .select("*")
        .single();

      if (error || !data) {
        throw new Error(error?.message ?? "Không thể đổi tên thư mục.");
      }

      onFoldersChange(
        folders.map((item) => (item.id === folder.id ? data : item)),
      );
      setEditingId(null);
      toast({ title: "Đã cập nhật thư mục", variant: "success" });
    } catch (err) {
      toast({
        title: "Không thể đổi tên",
        description: err instanceof Error ? err.message : "Vui lòng thử lại.",
        variant: "error",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (folder: FolderRecord) => {
    setBusyId(folder.id);
    try {
      const supabase = asTypedSupabase(createClient());
      const { error } = await supabase
        .from("folders")
        .delete()
        .eq("id", folder.id);

      if (error) {
        throw new Error(error.message);
      }

      onFoldersChange(folders.filter((item) => item.id !== folder.id));
      toast({
        title: "Đã xóa thư mục",
        description: "Các ghi chú bên trong vẫn được giữ lại.",
        variant: "default",
      });
    } catch (err) {
      toast({
        title: "Không thể xóa thư mục",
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
      title="Quản lý thư mục"
      description="Tổ chức ghi chú theo môn học, dự án hoặc học kỳ."
    >
      <form onSubmit={handleCreate} className="flex items-end gap-2">
        <div className="flex-1">
          <Input
            label="Tạo thư mục mới"
            placeholder="Ví dụ: Lập trình Web, Đồ án..."
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            maxLength={60}
          />
        </div>
        <Button
          type="submit"
          loading={creating}
          disabled={!newName.trim()}
          leftIcon={<Plus className="h-4 w-4" strokeWidth={1.5} />}
        >
          Thêm
        </Button>
      </form>

      <div className="mt-5 max-h-72 space-y-1.5 overflow-y-auto pr-1">
        {folders.length === 0 ? (
          <p className="rounded-[10px] border border-dashed border-[var(--color-border)] py-6 text-center text-sm text-[var(--color-ink-muted)]">
            Chưa có thư mục nào. Hãy tạo thư mục đầu tiên ở trên.
          </p>
        ) : (
          folders.map((folder) => {
            const isEditing = editingId === folder.id;
            const isBusy = busyId === folder.id;

            return (
              <div
                key={folder.id}
                className="flex items-center justify-between gap-2 rounded-[6px] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2"
              >
                {isEditing ? (
                  <div className="flex flex-1 items-center gap-2">
                    <input
                      type="text"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void handleRename(folder);
                        } else if (e.key === "Escape") {
                          setEditingId(null);
                        }
                      }}
                      autoFocus
                      className="flex-1 rounded-[4px] border border-[var(--color-primary)] bg-[var(--color-surface)] px-2 py-1 text-sm focus:outline-none"
                    />
                    <Button
                      size="icon"
                      variant="ghost"
                      disabled={isBusy}
                      aria-label="Lưu tên thư mục"
                      onClick={() => void handleRename(folder)}
                    >
                      <Check className="h-4 w-4 text-[var(--color-synced)]" strokeWidth={1.5} />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Hủy sửa"
                      onClick={() => setEditingId(null)}
                    >
                      <X className="h-4 w-4" strokeWidth={1.5} />
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="flex min-w-0 items-center gap-2">
                      <Folder
                        className="h-4 w-4 shrink-0 text-[var(--color-ink-muted)]"
                        strokeWidth={1.5}
                      />
                      <span className="truncate text-sm font-medium">
                        {folder.name}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        disabled={isBusy}
                        aria-label={`Đổi tên ${folder.name}`}
                        onClick={() => {
                          setEditingId(folder.id);
                          setEditingName(folder.name);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </Button>
                      <Button
                        size="icon"
                        variant="danger-ghost"
                        disabled={isBusy}
                        aria-label={`Xóa thư mục ${folder.name}`}
                        onClick={() => void handleDelete(folder)}
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </Button>
                    </div>
                  </>
                )}
              </div>
            );
          })
        )}
      </div>
    </Dialog>
  );
}
