export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "12.2.3 (519615d)"
  }
  public: {
    Tables: {
      tbl_admin_details: {
        Row: {
          created_at: string
          id: number
          login_id: number | null
          status: number | null
          user_name: string | null
          user_phone: string | null
        }
        Insert: {
          created_at?: string
          id?: number
          login_id?: number | null
          status?: number | null
          user_name?: string | null
          user_phone?: string | null
        }
        Update: {
          created_at?: string
          id?: number
          login_id?: number | null
          status?: number | null
          user_name?: string | null
          user_phone?: string | null
        }
        Relationships: []
      }
      tbl_bdm_details: {
        Row: {
          added_by: number | null
          approval_status: string | null
          bdm_address: string | null
          bdm_agree_conditions: boolean | null
          bdm_bank_account: string | null
          bdm_bank_name: string | null
          bdm_branch: string | null
          bdm_code: string | null
          bdm_current_label: string | null
          bdm_dob: string | null
          bdm_dob_new: string | null
          bdm_email_id: string | null
          bdm_gender: string | null
          bdm_gender_new: string | null
          bdm_ifsc_code: string | null
          bdm_marital_status: string | null
          bdm_marital_status_new: string | null
          bdm_mobile_number: string | null
          bdm_mobile_number_2: string | null
          bdm_mobile_number_2_new: string | null
          bdm_mother_name: string | null
          bdm_mother_name_new: string | null
          bdm_name: string | null
          bdm_nominee: string | null
          bdm_nominee_new: string | null
          bdm_nominee_relationship: string | null
          bdm_pan: string | null
          bdm_reff_by_status: number | null
          bdm_reff_id: string | null
          bdm_spouse_mother_age: string | null
          bdm_spouse_name: string | null
          bdm_spouse_name_new: string | null
          bdm_type: string | null
          created_at: string
          id: number
          login_id: number | null
          status: number | null
        }
        Insert: {
          added_by?: number | null
          approval_status?: string | null
          bdm_address?: string | null
          bdm_agree_conditions?: boolean | null
          bdm_bank_account?: string | null
          bdm_bank_name?: string | null
          bdm_branch?: string | null
          bdm_code?: string | null
          bdm_current_label?: string | null
          bdm_dob?: string | null
          bdm_dob_new?: string | null
          bdm_email_id?: string | null
          bdm_gender?: string | null
          bdm_gender_new?: string | null
          bdm_ifsc_code?: string | null
          bdm_marital_status?: string | null
          bdm_marital_status_new?: string | null
          bdm_mobile_number?: string | null
          bdm_mobile_number_2?: string | null
          bdm_mobile_number_2_new?: string | null
          bdm_mother_name?: string | null
          bdm_mother_name_new?: string | null
          bdm_name?: string | null
          bdm_nominee?: string | null
          bdm_nominee_new?: string | null
          bdm_nominee_relationship?: string | null
          bdm_pan?: string | null
          bdm_reff_by_status?: number | null
          bdm_reff_id?: string | null
          bdm_spouse_mother_age?: string | null
          bdm_spouse_name?: string | null
          bdm_spouse_name_new?: string | null
          bdm_type?: string | null
          created_at?: string
          id?: number
          login_id?: number | null
          status?: number | null
        }
        Update: {
          added_by?: number | null
          approval_status?: string | null
          bdm_address?: string | null
          bdm_agree_conditions?: boolean | null
          bdm_bank_account?: string | null
          bdm_bank_name?: string | null
          bdm_branch?: string | null
          bdm_code?: string | null
          bdm_current_label?: string | null
          bdm_dob?: string | null
          bdm_dob_new?: string | null
          bdm_email_id?: string | null
          bdm_gender?: string | null
          bdm_gender_new?: string | null
          bdm_ifsc_code?: string | null
          bdm_marital_status?: string | null
          bdm_marital_status_new?: string | null
          bdm_mobile_number?: string | null
          bdm_mobile_number_2?: string | null
          bdm_mobile_number_2_new?: string | null
          bdm_mother_name?: string | null
          bdm_mother_name_new?: string | null
          bdm_name?: string | null
          bdm_nominee?: string | null
          bdm_nominee_new?: string | null
          bdm_nominee_relationship?: string | null
          bdm_pan?: string | null
          bdm_reff_by_status?: number | null
          bdm_reff_id?: string | null
          bdm_spouse_mother_age?: string | null
          bdm_spouse_name?: string | null
          bdm_spouse_name_new?: string | null
          bdm_type?: string | null
          created_at?: string
          id?: number
          login_id?: number | null
          status?: number | null
        }
        Relationships: []
      }
      tbl_branchs: {
        Row: {
          branch_name: string | null
          code: string | null
          created_at: string
          id: number
          status: number | null
        }
        Insert: {
          branch_name?: string | null
          code?: string | null
          created_at?: string
          id?: number
          status?: number | null
        }
        Update: {
          branch_name?: string | null
          code?: string | null
          created_at?: string
          id?: number
          status?: number | null
        }
        Relationships: []
      }
      tbl_business_rule: {
        Row: {
          commission: string | null
          created_at: string
          duration: string | null
          end_amount: string | null
          id: number
          label: string | null
          leadership_bonus: string | null
          performance_bonus: number | null
          role: string | null
          start_amount: string | null
          status: number | null
        }
        Insert: {
          commission?: string | null
          created_at?: string
          duration?: string | null
          end_amount?: string | null
          id?: number
          label?: string | null
          leadership_bonus?: string | null
          performance_bonus?: number | null
          role?: string | null
          start_amount?: string | null
          status?: number | null
        }
        Update: {
          commission?: string | null
          created_at?: string
          duration?: string | null
          end_amount?: string | null
          id?: number
          label?: string | null
          leadership_bonus?: string | null
          performance_bonus?: number | null
          role?: string | null
          start_amount?: string | null
          status?: number | null
        }
        Relationships: []
      }
      tbl_coach_details: {
        Row: {
          bdm_reff_code: string | null
          coach_address: string | null
          coach_bank_account: string | null
          coach_bank_name: string | null
          coach_branch: string | null
          coach_code: string | null
          coach_current_label: string | null
          coach_dob: string | null
          coach_email_id: string | null
          coach_gender: string | null
          coach_ifsc_code: string | null
          coach_marital_status: string | null
          coach_mobile_number: string | null
          coach_mobile_number_2: string | null
          coach_mother_name: string | null
          coach_name: string | null
          coach_nominee: string | null
          coach_pan: string | null
          coach_spouse_name: string | null
          coach_type: string | null
          created_at: string
          id: number
          login_id: number | null
          reff_bdm_id: number | null
          status: number | null
        }
        Insert: {
          bdm_reff_code?: string | null
          coach_address?: string | null
          coach_bank_account?: string | null
          coach_bank_name?: string | null
          coach_branch?: string | null
          coach_code?: string | null
          coach_current_label?: string | null
          coach_dob?: string | null
          coach_email_id?: string | null
          coach_gender?: string | null
          coach_ifsc_code?: string | null
          coach_marital_status?: string | null
          coach_mobile_number?: string | null
          coach_mobile_number_2?: string | null
          coach_mother_name?: string | null
          coach_name?: string | null
          coach_nominee?: string | null
          coach_pan?: string | null
          coach_spouse_name?: string | null
          coach_type?: string | null
          created_at?: string
          id?: number
          login_id?: number | null
          reff_bdm_id?: number | null
          status?: number | null
        }
        Update: {
          bdm_reff_code?: string | null
          coach_address?: string | null
          coach_bank_account?: string | null
          coach_bank_name?: string | null
          coach_branch?: string | null
          coach_code?: string | null
          coach_current_label?: string | null
          coach_dob?: string | null
          coach_email_id?: string | null
          coach_gender?: string | null
          coach_ifsc_code?: string | null
          coach_marital_status?: string | null
          coach_mobile_number?: string | null
          coach_mobile_number_2?: string | null
          coach_mother_name?: string | null
          coach_name?: string | null
          coach_nominee?: string | null
          coach_pan?: string | null
          coach_spouse_name?: string | null
          coach_type?: string | null
          created_at?: string
          id?: number
          login_id?: number | null
          reff_bdm_id?: number | null
          status?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_coach_bdm_ref"
            columns: ["reff_bdm_id"]
            isOneToOne: false
            referencedRelation: "tbl_bdm_details"
            referencedColumns: ["id"]
          },
        ]
      }
      tbl_customer: {
        Row: {
          added_by: number | null
          bdm_code: string | null
          bdm_id: number | null
          coach_code: string | null
          coach_id: number | null
          created_at: string
          customer_address: string | null
          customer_age: number | null
          customer_code: string | null
          customer_mobile_number: string | null
          customer_name: string | null
          customer_targetted_wellness_support: string | null
          id: number
          reff_bdm_id: number | null
          reff_coach_id: number | null
          status: number | null
        }
        Insert: {
          added_by?: number | null
          bdm_code?: string | null
          bdm_id?: number | null
          coach_code?: string | null
          coach_id?: number | null
          created_at?: string
          customer_address?: string | null
          customer_age?: number | null
          customer_code?: string | null
          customer_mobile_number?: string | null
          customer_name?: string | null
          customer_targetted_wellness_support?: string | null
          id?: number
          reff_bdm_id?: number | null
          reff_coach_id?: number | null
          status?: number | null
        }
        Update: {
          added_by?: number | null
          bdm_code?: string | null
          bdm_id?: number | null
          coach_code?: string | null
          coach_id?: number | null
          created_at?: string
          customer_address?: string | null
          customer_age?: number | null
          customer_code?: string | null
          customer_mobile_number?: string | null
          customer_name?: string | null
          customer_targetted_wellness_support?: string | null
          id?: number
          reff_bdm_id?: number | null
          reff_coach_id?: number | null
          status?: number | null
        }
        Relationships: []
      }
      tbl_email_change_requests: {
        Row: {
          approved_by: number | null
          approved_date: string | null
          current_email: string
          id: number
          login_id: number
          remarks: string | null
          request_date: string
          requested_email: string
          status: string
          user_role: string
        }
        Insert: {
          approved_by?: number | null
          approved_date?: string | null
          current_email: string
          id?: never
          login_id: number
          remarks?: string | null
          request_date?: string
          requested_email: string
          status?: string
          user_role: string
        }
        Update: {
          approved_by?: number | null
          approved_date?: string | null
          current_email?: string
          id?: never
          login_id?: number
          remarks?: string | null
          request_date?: string
          requested_email?: string
          status?: string
          user_role?: string
        }
        Relationships: []
      }
      tbl_label_tracker: {
        Row: {
          created_at: string
          id: number
          label: string | null
          login_id: number | null
          role: string | null
          status: number | null
        }
        Insert: {
          created_at?: string
          id?: number
          label?: string | null
          login_id?: number | null
          role?: string | null
          status?: number | null
        }
        Update: {
          created_at?: string
          id?: number
          label?: string | null
          login_id?: number | null
          role?: string | null
          status?: number | null
        }
        Relationships: []
      }
      tbl_login: {
        Row: {
          blocked_status: number | null
          created_at: string
          id: number
          last_login: string | null
          password: string | null
          status: number | null
          uniqueCode: string | null
          user_role: string | null
          username: string | null
        }
        Insert: {
          blocked_status?: number | null
          created_at?: string
          id?: number
          last_login?: string | null
          password?: string | null
          status?: number | null
          uniqueCode?: string | null
          user_role?: string | null
          username?: string | null
        }
        Update: {
          blocked_status?: number | null
          created_at?: string
          id?: number
          last_login?: string | null
          password?: string | null
          status?: number | null
          uniqueCode?: string | null
          user_role?: string | null
          username?: string | null
        }
        Relationships: []
      }
      tbl_monthly_PB: {
        Row: {
          created_at: string
          id: number
          PB: number | null
          status: number | null
        }
        Insert: {
          created_at?: string
          id?: number
          PB?: number | null
          status?: number | null
        }
        Update: {
          created_at?: string
          id?: number
          PB?: number | null
          status?: number | null
        }
        Relationships: []
      }
      tbl_notifications: {
        Row: {
          created_at: string
          id: number
          is_read: boolean
          login_id: number
          message: string
          related_id: number | null
          title: string
          type: string
          user_role: string
        }
        Insert: {
          created_at?: string
          id?: never
          is_read?: boolean
          login_id: number
          message: string
          related_id?: number | null
          title: string
          type: string
          user_role: string
        }
        Update: {
          created_at?: string
          id?: never
          is_read?: boolean
          login_id?: number
          message?: string
          related_id?: number | null
          title?: string
          type?: string
          user_role?: string
        }
        Relationships: []
      }
      tbl_sales: {
        Row: {
          amount: number | null
          BDM: string | null
          Coach: string | null
          created_at: string
          customer_id: number | null
          Date: string | null
          Discount_code: string | null
          id: number
          Month: string | null
          Name_of_the_BDM: string | null
          Name_of_the_Coach: string | null
          order_id: string | null
          sales_history_id: number | null
          status: number | null
        }
        Insert: {
          amount?: number | null
          BDM?: string | null
          Coach?: string | null
          created_at?: string
          customer_id?: number | null
          Date?: string | null
          Discount_code?: string | null
          id?: number
          Month?: string | null
          Name_of_the_BDM?: string | null
          Name_of_the_Coach?: string | null
          order_id?: string | null
          sales_history_id?: number | null
          status?: number | null
        }
        Update: {
          amount?: number | null
          BDM?: string | null
          Coach?: string | null
          created_at?: string
          customer_id?: number | null
          Date?: string | null
          Discount_code?: string | null
          id?: number
          Month?: string | null
          Name_of_the_BDM?: string | null
          Name_of_the_Coach?: string | null
          order_id?: string | null
          sales_history_id?: number | null
          status?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "tbl_sales_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "tbl_customer"
            referencedColumns: ["id"]
          },
        ]
      }
      tbl_sales_upload_history: {
        Row: {
          created_at: string
          excel_name: string | null
          id: number
          uploaded_by: string | null
          uploaded_by_id: string | null
          uploaded_status: number | null
        }
        Insert: {
          created_at?: string
          excel_name?: string | null
          id?: number
          uploaded_by?: string | null
          uploaded_by_id?: string | null
          uploaded_status?: number | null
        }
        Update: {
          created_at?: string
          excel_name?: string | null
          id?: number
          uploaded_by?: string | null
          uploaded_by_id?: string | null
          uploaded_status?: number | null
        }
        Relationships: []
      }
      tbl_super_admin: {
        Row: {
          created_at: string
          id: number
          login_id: number | null
          name: string | null
          SP_status: number | null
          status: number | null
        }
        Insert: {
          created_at?: string
          id?: number
          login_id?: number | null
          name?: string | null
          SP_status?: number | null
          status?: number | null
        }
        Update: {
          created_at?: string
          id?: number
          login_id?: number | null
          name?: string | null
          SP_status?: number | null
          status?: number | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      check_user_status: {
        Args: { user_email: string }
        Returns: {
          status: number
          user_role: string
        }[]
      }
      generate_bdm_code: {
        Args: { branch_code: string }
        Returns: string
      }
      generate_coach_code: {
        Args: { bdm_code_param: string }
        Returns: string
      }
      get_latest_monthly_pb: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      hash_password_string: {
        Args: { plain_password: string }
        Returns: string
      }
      initialize_user_label: {
        Args: { user_login_id: number; user_role: string }
        Returns: undefined
      }
      update_monthly_performance: {
        Args: { target_month?: string }
        Returns: Json
      }
      verify_user_password: {
        Args: { user_email: string; user_password: string }
        Returns: {
          id: number
          password: string
          status: number
          user_role: string
          username: string
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
