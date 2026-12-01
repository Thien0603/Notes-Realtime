export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type ThemePreference = "light" | "dark" | "system";
export type FontSizePreference = "small" | "normal" | "large";
export type ReadingFontPreference = "sans" | "serif";
export type ShareRole = "viewer" | "editor";
export type TagColorToken =
  | "cobalt"
  | "sage"
  | "amber"
  | "rose"
  | "plum"
  | "slate";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          display_name: string;
          avatar_url: string | null;
          theme: ThemePreference;
          font_size: FontSizePreference;
          reading_font: ReadingFontPreference;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          display_name?: string;
          avatar_url?: string | null;
          theme?: ThemePreference;
          font_size?: FontSizePreference;
          reading_font?: ReadingFontPreference;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          display_name?: string;
          avatar_url?: string | null;
          theme?: ThemePreference;
          font_size?: FontSizePreference;
          reading_font?: ReadingFontPreference;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      folders: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          parent_id: string | null;
          position: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          parent_id?: string | null;
          position?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          parent_id?: string | null;
          position?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      notes: {
        Row: {
          id: string;
          user_id: string;
          folder_id: string | null;
          title: string;
          ydoc_state: string | null;
          content_json: Json;
          content_text: string;
          pinned_at: string | null;
          deleted_at: string | null;
          password_hash: string | null;
          public_share_token: string | null;
          public_share_role: ShareRole | null;
          updated_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          folder_id?: string | null;
          title?: string;
          ydoc_state?: string | null;
          content_json?: Json;
          content_text?: string;
          pinned_at?: string | null;
          deleted_at?: string | null;
          password_hash?: string | null;
          public_share_token?: string | null;
          public_share_role?: ShareRole | null;
          updated_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          folder_id?: string | null;
          title?: string;
          ydoc_state?: string | null;
          content_json?: Json;
          content_text?: string;
          pinned_at?: string | null;
          deleted_at?: string | null;
          password_hash?: string | null;
          public_share_token?: string | null;
          public_share_role?: ShareRole | null;
          updated_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      tags: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          color_token: TagColorToken;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          color_token?: TagColorToken;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          color_token?: TagColorToken;
          created_at?: string;
        };
        Relationships: [];
      };
      note_tags: {
        Row: {
          note_id: string;
          tag_id: string;
          created_at: string;
        };
        Insert: {
          note_id: string;
          tag_id: string;
          created_at?: string;
        };
        Update: {
          note_id?: string;
          tag_id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      note_shares: {
        Row: {
          id: string;
          note_id: string;
          user_id: string | null;
          invited_email: string;
          role: ShareRole;
          created_at: string;
        };
        Insert: {
          id?: string;
          note_id: string;
          user_id?: string | null;
          invited_email: string;
          role?: ShareRole;
          created_at?: string;
        };
        Update: {
          id?: string;
          note_id?: string;
          user_id?: string | null;
          invited_email?: string;
          role?: ShareRole;
          created_at?: string;
        };
        Relationships: [];
      };
      note_versions: {
        Row: {
          id: string;
          note_id: string;
          snapshot_ydoc: string | null;
          content_json: Json;
          title: string;
          summary: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          note_id: string;
          snapshot_ydoc?: string | null;
          content_json: Json;
          title: string;
          summary?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          note_id?: string;
          snapshot_ydoc?: string | null;
          content_json?: Json;
          title?: string;
          summary?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      note_attachments: {
        Row: {
          id: string;
          note_id: string;
          user_id: string;
          storage_path: string;
          file_name: string;
          mime_type: string;
          size_bytes: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          note_id: string;
          user_id: string;
          storage_path: string;
          file_name: string;
          mime_type: string;
          size_bytes?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          note_id?: string;
          user_id?: string;
          storage_path?: string;
          file_name?: string;
          mime_type?: string;
          size_bytes?: number;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      search_notes: {
        Args: {
          p_query: string;
        };
        Returns: Database["public"]["Tables"]["notes"]["Row"][];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
