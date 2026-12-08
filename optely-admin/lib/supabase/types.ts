// Hand-written to match supabase/migrations/0001_admin_init.sql (same shape as `supabase gen types`).
// Regenerate with the Supabase CLI or MCP if the schema changes.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      admin_months: {
        Row: {
          id: number;
          month: string;
          revenue: number;
          mrr: number;
          one_off: number;
          costs: number;
          customers: number;
          leads: number;
          hours: number;
          note: string | null;
          cum_revenue_override: number | null;
          cum_net_override: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: number;
          month: string;
          revenue?: number;
          mrr?: number;
          one_off?: number;
          costs?: number;
          customers?: number;
          leads?: number;
          hours?: number;
          note?: string | null;
          cum_revenue_override?: number | null;
          cum_net_override?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: number;
          month?: string;
          revenue?: number;
          mrr?: number;
          one_off?: number;
          costs?: number;
          customers?: number;
          leads?: number;
          hours?: number;
          note?: string | null;
          cum_revenue_override?: number | null;
          cum_net_override?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      admin_invoices: {
        Row: {
          id: number;
          number: string | null;
          customer: string;
          description: string;
          amount: number;
          vat: number;
          issued: string | null;
          due: string | null;
          status: string;
          paid_at: string | null;
          source: string;
          external_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: number;
          number?: string | null;
          customer: string;
          description?: string;
          amount?: number;
          vat?: number;
          issued?: string | null;
          due?: string | null;
          status?: string;
          paid_at?: string | null;
          source?: string;
          external_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: number;
          number?: string | null;
          customer?: string;
          description?: string;
          amount?: number;
          vat?: number;
          issued?: string | null;
          due?: string | null;
          status?: string;
          paid_at?: string | null;
          source?: string;
          external_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      admin_holdings: {
        Row: {
          id: number;
          name: string;
          type: string;
          isin: string | null;
          value: number;
          price: number | null;
          purchase_value: number;
          purchase_date: string | null;
          monthly_saving: number;
          illiquid: boolean;
          return_pct_override: number | null;
          updated: string | null;
          created_at: string;
        };
        Insert: {
          id?: number;
          name: string;
          type?: string;
          isin?: string | null;
          value?: number;
          price?: number | null;
          purchase_value?: number;
          purchase_date?: string | null;
          monthly_saving?: number;
          illiquid?: boolean;
          return_pct_override?: number | null;
          updated?: string | null;
          created_at?: string;
        };
        Update: {
          id?: number;
          name?: string;
          type?: string;
          isin?: string | null;
          value?: number;
          price?: number | null;
          purchase_value?: number;
          purchase_date?: string | null;
          monthly_saving?: number;
          illiquid?: boolean;
          return_pct_override?: number | null;
          updated?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      admin_invest_months: {
        Row: {
          id: number;
          month: string;
          total: number;
          snapshot: Json | null;
          created_at: string;
        };
        Insert: {
          id?: number;
          month: string;
          total?: number;
          snapshot?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: number;
          month?: string;
          total?: number;
          snapshot?: Json | null;
          created_at?: string;
        };
        Relationships: [];
      };
      admin_invest_transactions: {
        Row: {
          id: number;
          date: string;
          type: string;
          holding_id: number | null;
          units: number | null;
          price: number | null;
          fee: number;
          amount: number;
          note: string;
          external_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: number;
          date: string;
          type: string;
          holding_id?: number | null;
          units?: number | null;
          price?: number | null;
          fee?: number;
          amount: number;
          note?: string;
          external_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: number;
          date?: string;
          type?: string;
          holding_id?: number | null;
          units?: number | null;
          price?: number | null;
          fee?: number;
          amount?: number;
          note?: string;
          external_id?: string | null;
          created_at?: string;
        };
        Relationships: [{ foreignKeyName: "admin_invest_transactions_holding_id_fkey"; columns: ["holding_id"]; isOneToOne: false; referencedRelation: "admin_holdings"; referencedColumns: ["id"] }];
      };
      admin_events: {
        Row: {
          id: number;
          source: string;
          type: string;
          summary: string;
          ok: boolean;
          created_at: string;
        };
        Insert: {
          id?: number;
          source: string;
          type: string;
          summary?: string;
          ok?: boolean;
          created_at?: string;
        };
        Update: {
          id?: number;
          source?: string;
          type?: string;
          summary?: string;
          ok?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

type PublicTables = Database["public"]["Tables"];
export type Tables<T extends keyof PublicTables> = PublicTables[T]["Row"];
export type TablesInsert<T extends keyof PublicTables> = PublicTables[T]["Insert"];
export type TablesUpdate<T extends keyof PublicTables> = PublicTables[T]["Update"];

