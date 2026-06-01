export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      athletes: {
        Row: {
          available_days: number[]
          birthdate: string | null
          coach_id: string
          constraints_notes: string | null
          created_at: string
          email: string | null
          first_name: string
          id: string
          is_active: boolean
          last_name: string
          notes: string | null
          photo_path: string | null
          user_id: string | null
          weekly_hours_target: number | null
        }
        Insert: {
          available_days?: number[]
          birthdate?: string | null
          coach_id: string
          constraints_notes?: string | null
          created_at?: string
          email?: string | null
          first_name: string
          id?: string
          is_active?: boolean
          last_name: string
          notes?: string | null
          photo_path?: string | null
          user_id?: string | null
          weekly_hours_target?: number | null
        }
        Update: {
          available_days?: number[]
          birthdate?: string | null
          coach_id?: string
          constraints_notes?: string | null
          created_at?: string
          email?: string | null
          first_name?: string
          id?: string
          is_active?: boolean
          last_name?: string
          notes?: string | null
          photo_path?: string | null
          user_id?: string | null
          weekly_hours_target?: number | null
        }
        Relationships: []
      }
      disciplines: {
        Row: { code: string; id: number; name: string; order_index: number }
        Insert: { code: string; id?: never; name: string; order_index?: number }
        Update: { code?: string; id?: never; name?: string; order_index?: number }
        Relationships: []
      }
      mesocycles: {
        Row: {
          end_date: string
          id: string
          notes: string | null
          order_index: number
          periodization_id: string
          phase_id: number
          start_date: string
          weekly_hours_target: number | null
        }
        Insert: {
          end_date: string
          id?: string
          notes?: string | null
          order_index: number
          periodization_id: string
          phase_id: number
          start_date: string
          weekly_hours_target?: number | null
        }
        Update: {
          end_date?: string
          id?: string
          notes?: string | null
          order_index?: number
          periodization_id?: string
          phase_id?: number
          start_date?: string
          weekly_hours_target?: number | null
        }
        Relationships: []
      }
      microcycles: {
        Row: {
          id: string
          intensity_target: string | null
          mesocycle_id: string
          notes: string | null
          week_start: string
        }
        Insert: {
          id?: string
          intensity_target?: string | null
          mesocycle_id: string
          notes?: string | null
          week_start: string
        }
        Update: {
          id?: string
          intensity_target?: string | null
          mesocycle_id?: string
          notes?: string | null
          week_start?: string
        }
        Relationships: []
      }
      periodizations: {
        Row: {
          athlete_id: string
          created_at: string
          end_date: string
          event_date: string | null
          event_type: string | null
          id: string
          name: string
          notes: string | null
          start_date: string
          target_event: string | null
        }
        Insert: {
          athlete_id: string
          created_at?: string
          end_date: string
          event_date?: string | null
          event_type?: string | null
          id?: string
          name: string
          notes?: string | null
          start_date: string
          target_event?: string | null
        }
        Update: {
          athlete_id?: string
          created_at?: string
          end_date?: string
          event_date?: string | null
          event_type?: string | null
          id?: string
          name?: string
          notes?: string | null
          start_date?: string
          target_event?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          role: string
          voice_provider: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          id: string
          role?: string
          voice_provider?: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          role?: string
          voice_provider?: string
        }
        Relationships: []
      }
      session_segments: {
        Row: {
          custom_description: string | null
          duration_seconds: number | null
          id: string
          notes: string | null
          position: number
          segment_kind: string
          session_id: string
          volume_meters: number | null
          workout_id: number | null
        }
        Insert: {
          custom_description?: string | null
          duration_seconds?: number | null
          id?: string
          notes?: string | null
          position: number
          segment_kind: string
          session_id: string
          volume_meters?: number | null
          workout_id?: number | null
        }
        Update: {
          custom_description?: string | null
          duration_seconds?: number | null
          id?: string
          notes?: string | null
          position?: number
          segment_kind?: string
          session_id?: string
          volume_meters?: number | null
          workout_id?: number | null
        }
        Relationships: []
      }
      workout_assignments: {
        Row: {
          athlete_feedback: string | null
          athlete_feeling: string | null
          athlete_rpe: number | null
          created_at: string
          custom_description: string | null
          id: string
          microcycle_id: string
          scheduled_date: string
          scheduled_time: string | null
          session_id: string | null
          status: string
          workout_id: number | null
        }
        Insert: {
          athlete_feedback?: string | null
          created_at?: string
          custom_description?: string | null
          id?: string
          microcycle_id: string
          scheduled_date: string
          scheduled_time?: string | null
          session_id?: string | null
          status?: string
          workout_id?: number | null
        }
        Update: {
          athlete_feedback?: string | null
          created_at?: string
          custom_description?: string | null
          id?: string
          microcycle_id?: string
          scheduled_date?: string
          scheduled_time?: string | null
          session_id?: string | null
          status?: string
          workout_id?: number | null
        }
        Relationships: []
      }
      workout_blocks: {
        Row: {
          discipline_id: number
          id: number
          level_id: number
          notes: string | null
          objective_id: number
          target_duration_seconds: number | null
          target_volume_meters: number | null
          zone_id: number
        }
        Insert: {
          discipline_id: number
          id?: never
          level_id: number
          notes?: string | null
          objective_id: number
          target_duration_seconds?: number | null
          target_volume_meters?: number | null
          zone_id: number
        }
        Update: {
          discipline_id?: number
          id?: never
          level_id?: number
          notes?: string | null
          objective_id?: number
          target_duration_seconds?: number | null
          target_volume_meters?: number | null
          zone_id?: number
        }
        Relationships: []
      }
      workout_sessions: {
        Row: {
          created_at: string
          discipline_id: number
          id: string
          kind: string
          level_id: number | null
          name: string
          notes: string | null
          owner_user_id: string | null
          total_duration_estimate_s: number | null
        }
        Insert: {
          created_at?: string
          discipline_id: number
          id?: string
          kind?: string
          level_id?: number | null
          name: string
          notes?: string | null
          owner_user_id?: string | null
          total_duration_estimate_s?: number | null
        }
        Update: {
          created_at?: string
          discipline_id?: number
          id?: string
          kind?: string
          level_id?: number | null
          name?: string
          notes?: string | null
          owner_user_id?: string | null
          total_duration_estimate_s?: number | null
        }
        Relationships: []
      }
      strava_activity_details: {
        Row: {
          activity_id: number
          best_efforts: Json | null
          hr_zone_buckets: Json | null
          laps: Json | null
          power_zone_buckets: Json | null
          splits_metric: Json | null
          streams: Json | null
          updated_at: string
        }
        Insert: {
          activity_id: number
          best_efforts?: Json | null
          hr_zone_buckets?: Json | null
          laps?: Json | null
          power_zone_buckets?: Json | null
          splits_metric?: Json | null
          streams?: Json | null
          updated_at?: string
        }
        Update: {
          activity_id?: number
          best_efforts?: Json | null
          hr_zone_buckets?: Json | null
          laps?: Json | null
          power_zone_buckets?: Json | null
          splits_metric?: Json | null
          streams?: Json | null
          updated_at?: string
        }
        Relationships: []
      }
      strava_athlete_meta: {
        Row: {
          athlete_id: string
          hr_zones: Json | null
          power_zones: Json | null
          stats: Json | null
          updated_at: string
        }
        Insert: {
          athlete_id: string
          hr_zones?: Json | null
          power_zones?: Json | null
          stats?: Json | null
          updated_at?: string
        }
        Update: {
          athlete_id?: string
          hr_zones?: Json | null
          power_zones?: Json | null
          stats?: Json | null
          updated_at?: string
        }
        Relationships: []
      }
      strava_activities: {
        Row: {
          athlete_id: string
          average_cadence: number | null
          average_heartrate: number | null
          average_speed_ms: number | null
          average_swim_cadence: number | null
          average_watts: number | null
          calories: number | null
          commute: boolean | null
          description: string | null
          device_name: string | null
          device_watts: boolean | null
          distance_m: number | null
          elapsed_time_s: number | null
          fetched_at: string
          gear_id: string | null
          has_heartrate: boolean | null
          id: number
          kilojoules: number | null
          map_polyline: string | null
          matched_assignment_id: string | null
          max_heartrate: number | null
          max_speed: number | null
          max_watts: number | null
          moving_time_s: number | null
          name: string | null
          pool_length: number | null
          sport_type: string | null
          start_date: string
          start_date_local: string
          suffer_score: number | null
          total_elevation_gain: number | null
          trainer: boolean | null
          weighted_average_watts: number | null
        }
        Insert: {
          athlete_id: string
          average_cadence?: number | null
          average_heartrate?: number | null
          average_speed_ms?: number | null
          average_swim_cadence?: number | null
          average_watts?: number | null
          calories?: number | null
          commute?: boolean | null
          description?: string | null
          device_name?: string | null
          device_watts?: boolean | null
          distance_m?: number | null
          elapsed_time_s?: number | null
          fetched_at?: string
          gear_id?: string | null
          has_heartrate?: boolean | null
          id: number
          kilojoules?: number | null
          map_polyline?: string | null
          matched_assignment_id?: string | null
          max_heartrate?: number | null
          max_speed?: number | null
          max_watts?: number | null
          moving_time_s?: number | null
          name?: string | null
          pool_length?: number | null
          sport_type?: string | null
          start_date: string
          start_date_local: string
          suffer_score?: number | null
          total_elevation_gain?: number | null
          trainer?: boolean | null
          weighted_average_watts?: number | null
        }
        Update: {
          athlete_id?: string
          average_cadence?: number | null
          average_heartrate?: number | null
          average_speed_ms?: number | null
          average_swim_cadence?: number | null
          average_watts?: number | null
          calories?: number | null
          commute?: boolean | null
          description?: string | null
          device_name?: string | null
          device_watts?: boolean | null
          distance_m?: number | null
          elapsed_time_s?: number | null
          fetched_at?: string
          gear_id?: string | null
          has_heartrate?: boolean | null
          id?: number
          kilojoules?: number | null
          map_polyline?: string | null
          matched_assignment_id?: string | null
          max_heartrate?: number | null
          max_speed?: number | null
          max_watts?: number | null
          moving_time_s?: number | null
          name?: string | null
          pool_length?: number | null
          sport_type?: string | null
          start_date?: string
          start_date_local?: string
          suffer_score?: number | null
          total_elevation_gain?: number | null
          trainer?: boolean | null
          weighted_average_watts?: number | null
        }
        Relationships: []
      }
      strava_connections: {
        Row: {
          access_token: string
          athlete_id: string
          connected_at: string
          expires_at: string
          refresh_token: string
          scope: string
          strava_athlete_id: number
          updated_at: string
        }
        Insert: {
          access_token: string
          athlete_id: string
          connected_at?: string
          expires_at: string
          refresh_token: string
          scope?: string
          strava_athlete_id: number
          updated_at?: string
        }
        Update: {
          access_token?: string
          athlete_id?: string
          connected_at?: string
          expires_at?: string
          refresh_token?: string
          scope?: string
          strava_athlete_id?: number
          updated_at?: string
        }
        Relationships: []
      }
      workouts: {
        Row: {
          block_id: number
          created_at: string
          description: string
          id: number
          structure: Json | null
          structure_status: string
          variation_index: number
        }
        Insert: {
          block_id: number
          created_at?: string
          description: string
          id?: never
          structure?: Json | null
          structure_status?: string
          variation_index: number
        }
        Update: {
          block_id?: number
          created_at?: string
          description?: string
          id?: never
          structure?: Json | null
          structure_status?: string
          variation_index?: number
        }
        Relationships: []
      }
    }
    Views: { [_ in never]: never }
    Functions: {
      athlete_can_register: { Args: { p_email: string }; Returns: boolean }
      athlete_log_assignment: {
        Args: {
          p_assignment_id: string
          p_status: string | null
          p_feedback: string | null
          p_rpe?: number | null
          p_feeling?: string | null
        }
        Returns: undefined
      }
      strava_status: {
        Args: Record<string, never>
        Returns: {
          connected: boolean
          connected_at: string | null
          scope: string | null
          strava_athlete_id: number | null
        }[]
      }
      strava_save_connection: {
        Args: {
          p_access_token: string
          p_expires_at: string
          p_refresh_token: string
          p_scope: string
          p_strava_athlete_id: number
        }
        Returns: undefined
      }
      strava_get_tokens: {
        Args: Record<string, never>
        Returns: {
          access_token: string
          expires_at: string
          refresh_token: string
        }[]
      }
      strava_update_tokens: {
        Args: {
          p_access_token: string
          p_expires_at: string
          p_refresh_token: string
        }
        Returns: undefined
      }
      strava_disconnect: { Args: Record<string, never>; Returns: undefined }
      strava_upsert_activity_details: {
        Args: {
          p_id: number
          p_description: string | null
          p_suffer_score: number | null
          p_device_name: string | null
          p_gear_id: string | null
          p_map_polyline: string | null
          p_hr_zone_buckets: Json | null
          p_power_zone_buckets: Json | null
          p_splits_metric: Json | null
          p_best_efforts: Json | null
          p_streams: Json | null
        }
        Returns: undefined
      }
      strava_upsert_athlete_meta: {
        Args: {
          p_hr_zones: Json | null
          p_power_zones: Json | null
          p_stats: Json | null
        }
        Returns: undefined
      }
      strava_upsert_activity: {
        Args: {
          p_id: number
          p_start_date: string
          p_start_date_local: string
          p_name: string | null
          p_sport_type: string | null
          p_distance_m: number | null
          p_moving_time_s: number | null
          p_elapsed_time_s: number | null
          p_total_elevation_gain: number | null
          p_average_speed_ms: number | null
          p_average_heartrate?: number | null
          p_max_heartrate?: number | null
          p_average_watts?: number | null
          p_weighted_average_watts?: number | null
          p_max_watts?: number | null
          p_kilojoules?: number | null
          p_calories?: number | null
          p_has_heartrate?: boolean | null
          p_trainer?: boolean | null
          p_commute?: boolean | null
        }
        Returns: undefined
      }
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}

export const Constants = {
  public: { Enums: {} },
} as const
