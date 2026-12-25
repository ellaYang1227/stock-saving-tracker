export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      broker_accounts: {
        Row: {
          created_at: string
          dividend_remittance_fee: number | null
          fx_spread: number | null
          id: string
          is_default: boolean
          lot_discount: number | null
          lot_min_fee: number | null
          market: string
          name: string
          odd_lot_discount: number | null
          odd_lot_min_fee: number | null
          rebate_method: string | null
          recurring_fee: number | null
          settlement_currency: string | null
          us_account_type: string | null
          us_fee_rate: number | null
          us_min_fee: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dividend_remittance_fee?: number | null
          fx_spread?: number | null
          id?: string
          is_default?: boolean
          lot_discount?: number | null
          lot_min_fee?: number | null
          market?: string
          name: string
          odd_lot_discount?: number | null
          odd_lot_min_fee?: number | null
          rebate_method?: string | null
          recurring_fee?: number | null
          settlement_currency?: string | null
          us_account_type?: string | null
          us_fee_rate?: number | null
          us_min_fee?: number | null
          user_id?: string
        }
        Update: {
          created_at?: string
          dividend_remittance_fee?: number | null
          fx_spread?: number | null
          id?: string
          is_default?: boolean
          lot_discount?: number | null
          lot_min_fee?: number | null
          market?: string
          name?: string
          odd_lot_discount?: number | null
          odd_lot_min_fee?: number | null
          rebate_method?: string | null
          recurring_fee?: number | null
          settlement_currency?: string | null
          us_account_type?: string | null
          us_fee_rate?: number | null
          us_min_fee?: number | null
          user_id?: string
        }
        Relationships: []
      }
      dividends: {
        Row: {
          account_id: string
          amount: number
          created_at: string
          id: string
          pay_date: string
          security_id: number
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          amount: number
          created_at?: string
          id?: string
          pay_date: string
          security_id: number
          status: string
          user_id?: string
        }
        Update: {
          account_id?: string
          amount?: number
          created_at?: string
          id?: string
          pay_date?: string
          security_id?: number
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'dividends_account_id_user_id_fkey'
            columns: ['account_id', 'user_id']
            isOneToOne: false
            referencedRelation: 'broker_accounts'
            referencedColumns: ['id', 'user_id']
          },
          {
            foreignKeyName: 'dividends_security_id_fkey'
            columns: ['security_id']
            isOneToOne: false
            referencedRelation: 'securities'
            referencedColumns: ['id']
          },
        ]
      }
      exchange_rates: {
        Row: {
          base_currency: string
          quote_currency: string
          rate: number
          rate_date: string
        }
        ComputedFields: never
        Insert: {
          base_currency: string
          quote_currency: string
          rate: number
          rate_date: string
        }
        Update: {
          base_currency?: string
          quote_currency?: string
          rate?: number
          rate_date?: string
        }
        Relationships: []
      }
      job_runs: {
        Row: {
          finished_at: string | null
          id: number
          job: string
          message: string | null
          slot_date: string
          source: string
          started_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          finished_at?: string | null
          id?: never
          job: string
          message?: string | null
          slot_date: string
          source: string
          started_at?: string
          status?: string
        }
        Update: {
          finished_at?: string | null
          id?: never
          job?: string
          message?: string | null
          slot_date?: string
          source?: string
          started_at?: string
          status?: string
        }
        Relationships: []
      }
      prices: {
        Row: {
          close: number
          price_date: string
          security_id: number
        }
        ComputedFields: never
        Insert: {
          close: number
          price_date: string
          security_id: number
        }
        Update: {
          close?: number
          price_date?: string
          security_id?: number
        }
        Relationships: [
          {
            foreignKeyName: 'prices_security_id_fkey'
            columns: ['security_id']
            isOneToOne: false
            referencedRelation: 'securities'
            referencedColumns: ['id']
          },
        ]
      }
      securities: {
        Row: {
          currency: string
          id: number
          market: string
          name: string
          symbol: string
        }
        ComputedFields: never
        Insert: {
          currency: string
          id?: never
          market: string
          name: string
          symbol: string
        }
        Update: {
          currency?: string
          id?: never
          market?: string
          name?: string
          symbol?: string
        }
        Relationships: []
      }
      transactions: {
        Row: {
          account_id: string
          created_at: string
          fee: number
          id: string
          price: number
          quantity: number
          security_id: number
          side: string
          tax: number
          trade_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          created_at?: string
          fee?: number
          id?: string
          price: number
          quantity: number
          security_id: number
          side: string
          tax?: number
          trade_date: string
          user_id?: string
        }
        Update: {
          account_id?: string
          created_at?: string
          fee?: number
          id?: string
          price?: number
          quantity?: number
          security_id?: number
          side?: string
          tax?: number
          trade_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'transactions_account_id_user_id_fkey'
            columns: ['account_id', 'user_id']
            isOneToOne: false
            referencedRelation: 'broker_accounts'
            referencedColumns: ['id', 'user_id']
          },
          {
            foreignKeyName: 'transactions_security_id_fkey'
            columns: ['security_id']
            isOneToOne: false
            referencedRelation: 'securities'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: {
      holdings: {
        Row: {
          account_id: string
          quantity: number | null
          security_id: number
          user_id: string
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: 'transactions_account_id_user_id_fkey'
            columns: ['account_id', 'user_id']
            isOneToOne: false
            referencedRelation: 'broker_accounts'
            referencedColumns: ['id', 'user_id']
          },
          {
            foreignKeyName: 'transactions_security_id_fkey'
            columns: ['security_id']
            isOneToOne: false
            referencedRelation: 'securities'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
