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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      commitments: {
        Row: {
          created_at: string
          distance: string | null
          event_date: string
          id: string
          name: string
          personal_goal: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          distance?: string | null
          event_date: string
          id?: string
          name: string
          personal_goal?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          distance?: string | null
          event_date?: string
          id?: string
          name?: string
          personal_goal?: string | null
          user_id?: string
        }
        Relationships: []
      }
      exercises: {
        Row: {
          created_at: string
          id: string
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      meal_goals: {
        Row: {
          breakfast: number
          dinner: number
          id: string
          lunch: number
          snack: number
          updated_at: string
          user_id: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          breakfast: number
          dinner: number
          id?: string
          lunch: number
          snack: number
          updated_at?: string
          user_id?: string
          week_start: string
        }
        Update: {
          breakfast?: number
          dinner?: number
          id?: string
          lunch?: number
          snack?: number
          updated_at?: string
          user_id?: string
          week_start?: string
        }
        Relationships: []
      }
      meal_logs: {
        Row: {
          id: string
          log_date: string
          meal: string
          note: string | null
          status: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          log_date: string
          meal: string
          note?: string | null
          status?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          id?: string
          log_date?: string
          meal?: string
          note?: string | null
          status?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          age: number | null
          created_at: string
          full_name: string
          height_cm: number | null
          id: string
          last_progress_exercise_key: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          age?: number | null
          created_at?: string
          full_name?: string
          height_cm?: number | null
          id: string
          last_progress_exercise_key?: string | null
          updated_at?: string
        }
        Update: {
          age?: number | null
          created_at?: string
          full_name?: string
          height_cm?: number | null
          id?: string
          last_progress_exercise_key?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      supplement_logs: {
        Row: {
          confirmed_at: string
          id: string
          log_date: string
          status: string
          supplement_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          confirmed_at?: string
          id?: string
          log_date: string
          status: string
          supplement_id: string
          user_id?: string
        }
        Update: {
          confirmed_at?: string
          id?: string
          log_date?: string
          status?: string
          supplement_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplement_logs_supplement_id_fkey"
            columns: ["supplement_id"]
            isOneToOne: false
            referencedRelation: "supplements"
            referencedColumns: ["id"]
          },
        ]
      }
      supplement_schedules: {
        Row: {
          active: boolean
          created_at: string
          id: string
          supplement_id: string
          user_id: string
          valid_from: string
          weekdays: number[]
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          supplement_id: string
          user_id?: string
          valid_from: string
          weekdays?: number[]
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          supplement_id?: string
          user_id?: string
          valid_from?: string
          weekdays?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "supplement_schedules_supplement_id_fkey"
            columns: ["supplement_id"]
            isOneToOne: false
            referencedRelation: "supplements"
            referencedColumns: ["id"]
          },
        ]
      }
      supplements: {
        Row: {
          created_at: string
          deleted_on: string | null
          dosage: string | null
          end_date: string | null
          id: string
          name: string
          notes: string | null
          start_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_on?: string | null
          dosage?: string | null
          end_date?: string | null
          id?: string
          name: string
          notes?: string | null
          start_date: string
          user_id?: string
        }
        Update: {
          created_at?: string
          deleted_on?: string | null
          dosage?: string | null
          end_date?: string | null
          id?: string
          name?: string
          notes?: string | null
          start_date?: string
          user_id?: string
        }
        Relationships: []
      }
      template_exercises: {
        Row: {
          exercise_id: string
          id: string
          position: number
          template_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          exercise_id: string
          id?: string
          position?: number
          template_id: string
          user_id?: string
        }
        Update: {
          exercise_id?: string
          id?: string
          position?: number
          template_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "template_exercises_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "template_exercises_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "workout_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_goals: {
        Row: {
          created_at: string
          goal: number
          id: string
          updated_at: string
          user_id: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          goal: number
          id?: string
          updated_at?: string
          user_id?: string
          week_start: string
        }
        Update: {
          created_at?: string
          goal?: number
          id?: string
          updated_at?: string
          user_id?: string
          week_start?: string
        }
        Relationships: []
      }
      weight_entries: {
        Row: {
          created_at: string
          entry_date: string
          id: string
          user_id: string
          weight_kg: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entry_date: string
          id?: string
          user_id?: string
          weight_kg: number
        }
        Update: {
          created_at?: string
          entry_date?: string
          id?: string
          user_id?: string
          weight_kg?: number
        }
        Relationships: []
      }
      workout_exercises: {
        Row: {
          exercise_id: string | null
          exercise_name: string
          id: string
          position: number
          user_id: string
          workout_id: string
        }
        ComputedFields: never
        Insert: {
          exercise_id?: string | null
          exercise_name: string
          id?: string
          position?: number
          user_id?: string
          workout_id: string
        }
        Update: {
          exercise_id?: string | null
          exercise_name?: string
          id?: string
          position?: number
          user_id?: string
          workout_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workout_exercises_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workout_exercises_workout_id_fkey"
            columns: ["workout_id"]
            isOneToOne: false
            referencedRelation: "workouts"
            referencedColumns: ["id"]
          },
        ]
      }
      workout_sets: {
        Row: {
          id: string
          reps: number
          set_number: number
          user_id: string
          weight_kg: number
          workout_exercise_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          reps: number
          set_number: number
          user_id?: string
          weight_kg: number
          workout_exercise_id: string
        }
        Update: {
          id?: string
          reps?: number
          set_number?: number
          user_id?: string
          weight_kg?: number
          workout_exercise_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workout_sets_workout_exercise_id_fkey"
            columns: ["workout_exercise_id"]
            isOneToOne: false
            referencedRelation: "workout_exercises"
            referencedColumns: ["id"]
          },
        ]
      }
      workout_templates: {
        Row: {
          created_at: string
          id: string
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      workouts: {
        Row: {
          created_at: string
          id: string
          performed_at: string
          template_id: string | null
          template_name: string
          user_id: string
          workout_date: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          performed_at?: string
          template_id?: string | null
          template_name: string
          user_id?: string
          workout_date: string
        }
        Update: {
          created_at?: string
          id?: string
          performed_at?: string
          template_id?: string | null
          template_name?: string
          user_id?: string
          workout_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "workouts_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "workout_templates"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      save_workout: {
        Args: {
          p_exercises: Json
          p_id: string
          p_performed_at: string
          p_template_id: string
          p_template_name: string
          p_workout_date: string
        }
        Returns: string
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
