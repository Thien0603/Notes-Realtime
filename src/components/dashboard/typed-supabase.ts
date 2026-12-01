import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

type MapObject<T> = {
  [K in keyof T]: T[K];
};

type CompatTables = {
  [K in keyof Database["public"]["Tables"]]: {
    Row: MapObject<Database["public"]["Tables"][K]["Row"]>;
    Insert: MapObject<Database["public"]["Tables"][K]["Insert"]>;
    Update: MapObject<Database["public"]["Tables"][K]["Update"]>;
    Relationships: [];
  };
};

export type CompatDatabase = {
  __InternalSupabase: { PostgrestVersion: "12" };
  public: {
    Tables: CompatTables;
    Views: Record<string, never>;
    Functions: {
      search_notes: {
        Args: { p_query: string };
        Returns: MapObject<Database["public"]["Tables"]["notes"]["Row"]>[];
      };
    };
  };
};

/**
 * Chuyen doi kieu SupabaseClient<Database> tuong thich @supabase/supabase-js v2.120+
 * ma khong can sua src/types/database.ts va khong dung any.
 */
export function asTypedSupabase<T>(client: T): SupabaseClient<CompatDatabase> {
  return client as unknown as SupabaseClient<CompatDatabase>;
}
