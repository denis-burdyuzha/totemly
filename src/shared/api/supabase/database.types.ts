export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      alliance_members: {
        Row: {
          alliance_id: string;
          contribution: number | null;
          joined_at: string | null;
          joined_on: string | null;
          result_seen: boolean;
          status: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          alliance_id: string;
          contribution?: number | null;
          joined_at?: string | null;
          joined_on?: string | null;
          result_seen?: boolean;
          status?: string;
          user_id: string;
        };
        Update: {
          alliance_id?: string;
          contribution?: number | null;
          joined_at?: string | null;
          joined_on?: string | null;
          result_seen?: boolean;
          status?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "alliance_members_alliance_id_fkey";
            columns: ["alliance_id"];
            isOneToOne: false;
            referencedRelation: "alliances";
            referencedColumns: ["id"];
          },
        ];
      };
      alliances: {
        Row: {
          attribute_code: string | null;
          created_at: string;
          creator_id: string;
          end_date: string | null;
          finished_at: string | null;
          id: string;
          metric: string;
          skill_label: string | null;
          skill_name: string | null;
          start_date: string | null;
          started_at: string | null;
          status: string;
          target_hours: number;
          title: string;
          total: number | null;
        };
        ComputedFields: never;
        Insert: {
          attribute_code?: string | null;
          created_at?: string;
          creator_id: string;
          end_date?: string | null;
          finished_at?: string | null;
          id?: string;
          metric: string;
          skill_label?: string | null;
          skill_name?: string | null;
          start_date?: string | null;
          started_at?: string | null;
          status?: string;
          target_hours: number;
          title: string;
          total?: number | null;
        };
        Update: {
          attribute_code?: string | null;
          created_at?: string;
          creator_id?: string;
          end_date?: string | null;
          finished_at?: string | null;
          id?: string;
          metric?: string;
          skill_label?: string | null;
          skill_name?: string | null;
          start_date?: string | null;
          started_at?: string | null;
          status?: string;
          target_hours?: number;
          title?: string;
          total?: number | null;
        };
        Relationships: [];
      };
      app_settings: {
        Row: {
          key: string;
          value: string | null;
        };
        ComputedFields: never;
        Insert: {
          key: string;
          value?: string | null;
        };
        Update: {
          key?: string;
          value?: string | null;
        };
        Relationships: [];
      };
      attribute_definitions: {
        Row: {
          code: string;
          created_at: string;
          description: string | null;
          id: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          name: string;
        };
        Update: {
          code?: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          name?: string;
        };
        Relationships: [];
      };
      banned_words: {
        Row: {
          word: string;
        };
        ComputedFields: never;
        Insert: {
          word: string;
        };
        Update: {
          word?: string;
        };
        Relationships: [];
      };
      challenge_seals: {
        Row: {
          alliance_id: string | null;
          challenge_id: string | null;
          created_at: string;
          id: string;
          kind: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          alliance_id?: string | null;
          challenge_id?: string | null;
          created_at?: string;
          id?: string;
          kind: string;
          user_id: string;
        };
        Update: {
          alliance_id?: string | null;
          challenge_id?: string | null;
          created_at?: string;
          id?: string;
          kind?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "challenge_seals_alliance_id_fkey";
            columns: ["alliance_id"];
            isOneToOne: false;
            referencedRelation: "alliances";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "challenge_seals_challenge_id_fkey";
            columns: ["challenge_id"];
            isOneToOne: false;
            referencedRelation: "challenges";
            referencedColumns: ["id"];
          },
        ];
      };
      challenges: {
        Row: {
          accepted_at: string | null;
          created_at: string;
          creator_id: string;
          creator_score: number | null;
          duration_days: number;
          end_date: string | null;
          finished_at: string | null;
          id: string;
          invite_token: string;
          is_draw: boolean;
          metric: string;
          opponent_id: string | null;
          opponent_score: number | null;
          rematch_of: string | null;
          result_seen_creator: boolean;
          result_seen_opponent: boolean;
          skill_label: string | null;
          skill_name: string | null;
          start_date: string | null;
          status: string;
          winner_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          created_at?: string;
          creator_id: string;
          creator_score?: number | null;
          duration_days: number;
          end_date?: string | null;
          finished_at?: string | null;
          id?: string;
          invite_token?: string;
          is_draw?: boolean;
          metric: string;
          opponent_id?: string | null;
          opponent_score?: number | null;
          rematch_of?: string | null;
          result_seen_creator?: boolean;
          result_seen_opponent?: boolean;
          skill_label?: string | null;
          skill_name?: string | null;
          start_date?: string | null;
          status?: string;
          winner_id?: string | null;
        };
        Update: {
          accepted_at?: string | null;
          created_at?: string;
          creator_id?: string;
          creator_score?: number | null;
          duration_days?: number;
          end_date?: string | null;
          finished_at?: string | null;
          id?: string;
          invite_token?: string;
          is_draw?: boolean;
          metric?: string;
          opponent_id?: string | null;
          opponent_score?: number | null;
          rematch_of?: string | null;
          result_seen_creator?: boolean;
          result_seen_opponent?: boolean;
          skill_label?: string | null;
          skill_name?: string | null;
          start_date?: string | null;
          status?: string;
          winner_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "challenges_rematch_of_fkey";
            columns: ["rematch_of"];
            isOneToOne: false;
            referencedRelation: "challenges";
            referencedColumns: ["id"];
          },
        ];
      };
      character_attributes: {
        Row: {
          attribute_id: string;
          character_id: string;
          created_at: string;
          hours: number;
          id: string;
          updated_at: string;
          value: number;
        };
        ComputedFields: never;
        Insert: {
          attribute_id: string;
          character_id: string;
          created_at?: string;
          hours?: number;
          id?: string;
          updated_at?: string;
          value?: number;
        };
        Update: {
          attribute_id?: string;
          character_id?: string;
          created_at?: string;
          hours?: number;
          id?: string;
          updated_at?: string;
          value?: number;
        };
        Relationships: [
          {
            foreignKeyName: "character_attributes_attribute_id_fkey";
            columns: ["attribute_id"];
            isOneToOne: false;
            referencedRelation: "attribute_definitions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "character_attributes_character_id_fkey";
            columns: ["character_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id"];
          },
        ];
      };
      character_skills: {
        Row: {
          aliases: string[];
          character_id: string;
          created_at: string;
          icon: string | null;
          id: string;
          last_practiced_at: string | null;
          name: string;
          primary_attribute_id: string | null;
          secondary_attribute_id: string | null;
          total_hours: number;
          total_xp: number;
        };
        ComputedFields: never;
        Insert: {
          aliases?: string[];
          character_id: string;
          created_at?: string;
          icon?: string | null;
          id?: string;
          last_practiced_at?: string | null;
          name: string;
          primary_attribute_id?: string | null;
          secondary_attribute_id?: string | null;
          total_hours?: number;
          total_xp?: number;
        };
        Update: {
          aliases?: string[];
          character_id?: string;
          created_at?: string;
          icon?: string | null;
          id?: string;
          last_practiced_at?: string | null;
          name?: string;
          primary_attribute_id?: string | null;
          secondary_attribute_id?: string | null;
          total_hours?: number;
          total_xp?: number;
        };
        Relationships: [
          {
            foreignKeyName: "character_skills_character_id_fkey";
            columns: ["character_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "character_skills_primary_attribute_id_fkey";
            columns: ["primary_attribute_id"];
            isOneToOne: false;
            referencedRelation: "attribute_definitions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "character_skills_secondary_attribute_id_fkey";
            columns: ["secondary_attribute_id"];
            isOneToOne: false;
            referencedRelation: "attribute_definitions";
            referencedColumns: ["id"];
          },
        ];
      };
      character_snapshots: {
        Row: {
          aspect: string | null;
          attributes: NonNullable<Json>;
          character_id: string;
          created_at: string;
          id: string;
          level: number;
          relics: NonNullable<Json>;
          skills_count: number;
          snapshot_date: string;
          streak: number;
          tier: number;
          top_skills: NonNullable<Json>;
          total_xp: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          aspect?: string | null;
          attributes: NonNullable<Json>;
          character_id: string;
          created_at?: string;
          id?: string;
          level: number;
          relics?: NonNullable<Json>;
          skills_count?: number;
          snapshot_date: string;
          streak?: number;
          tier: number;
          top_skills?: NonNullable<Json>;
          total_xp: number;
          updated_at?: string;
        };
        Update: {
          aspect?: string | null;
          attributes?: NonNullable<Json>;
          character_id?: string;
          created_at?: string;
          id?: string;
          level?: number;
          relics?: NonNullable<Json>;
          skills_count?: number;
          snapshot_date?: string;
          streak?: number;
          tier?: number;
          top_skills?: NonNullable<Json>;
          total_xp?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "character_snapshots_character_id_fkey";
            columns: ["character_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id"];
          },
        ];
      };
      characters: {
        Row: {
          class: string | null;
          class_changed_at: string | null;
          created_at: string;
          id: string;
          level: number;
          name: string;
          profile_id: string;
          total_xp: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          class?: string | null;
          class_changed_at?: string | null;
          created_at?: string;
          id?: string;
          level?: number;
          name: string;
          profile_id: string;
          total_xp?: number;
          updated_at?: string;
        };
        Update: {
          class?: string | null;
          class_changed_at?: string | null;
          created_at?: string;
          id?: string;
          level?: number;
          name?: string;
          profile_id?: string;
          total_xp?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "characters_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      daily_plans: {
        Row: {
          character_id: string;
          created_at: string;
          date: string;
          id: string;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          character_id: string;
          created_at?: string;
          date: string;
          id?: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          character_id?: string;
          created_at?: string;
          date?: string;
          id?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "daily_plans_character_id_fkey";
            columns: ["character_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id"];
          },
        ];
      };
      daily_reports: {
        Row: {
          character_id: string;
          content: string;
          created_at: string;
          date: string;
          id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          character_id: string;
          content: string;
          created_at?: string;
          date: string;
          id?: string;
          updated_at?: string;
        };
        Update: {
          character_id?: string;
          content?: string;
          created_at?: string;
          date?: string;
          id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "daily_reports_character_id_fkey";
            columns: ["character_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id"];
          },
        ];
      };
      daily_states: {
        Row: {
          character_id: string;
          created_at: string;
          date: string;
          energy: number;
          fatigue: number;
          focus: number;
          id: string;
          mood: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          character_id: string;
          created_at?: string;
          date: string;
          energy?: number;
          fatigue?: number;
          focus?: number;
          id?: string;
          mood?: number;
          updated_at?: string;
        };
        Update: {
          character_id?: string;
          created_at?: string;
          date?: string;
          energy?: number;
          fatigue?: number;
          focus?: number;
          id?: string;
          mood?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "daily_states_character_id_fkey";
            columns: ["character_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id"];
          },
        ];
      };
      day_plan_applications: {
        Row: {
          created_at: string;
          parse_id: string;
          plan_date: string;
          result: Json | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          parse_id: string;
          plan_date: string;
          result?: Json | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          parse_id?: string;
          plan_date?: string;
          result?: Json | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "day_plan_applications_parse_id_fkey";
            columns: ["parse_id"];
            isOneToOne: true;
            referencedRelation: "day_plan_parses";
            referencedColumns: ["id"];
          },
        ];
      };
      day_plan_parses: {
        Row: {
          attempt: number;
          created_at: string;
          error_message: string | null;
          id: string;
          input_text: string;
          latency_ms: number | null;
          model: string;
          parsed_items: Json | null;
          plan_date: string;
          raw_output: Json | null;
          status: string;
          usage: Json | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          attempt?: number;
          created_at?: string;
          error_message?: string | null;
          id?: string;
          input_text: string;
          latency_ms?: number | null;
          model: string;
          parsed_items?: Json | null;
          plan_date: string;
          raw_output?: Json | null;
          status: string;
          usage?: Json | null;
          user_id: string;
        };
        Update: {
          attempt?: number;
          created_at?: string;
          error_message?: string | null;
          id?: string;
          input_text?: string;
          latency_ms?: number | null;
          model?: string;
          parsed_items?: Json | null;
          plan_date?: string;
          raw_output?: Json | null;
          status?: string;
          usage?: Json | null;
          user_id?: string;
        };
        Relationships: [];
      };
      day_report_applications: {
        Row: {
          created_at: string;
          parse_id: string;
          report_date: string;
          result: Json | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          parse_id: string;
          report_date: string;
          result?: Json | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          parse_id?: string;
          report_date?: string;
          result?: Json | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "day_report_applications_parse_id_fkey";
            columns: ["parse_id"];
            isOneToOne: true;
            referencedRelation: "day_report_parses";
            referencedColumns: ["id"];
          },
        ];
      };
      day_report_parses: {
        Row: {
          attempt: number;
          created_at: string;
          error_message: string | null;
          id: string;
          input_text: string;
          latency_ms: number | null;
          model: string;
          parsed_events: Json | null;
          raw_output: Json | null;
          report_date: string;
          status: string;
          usage: Json | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          attempt?: number;
          created_at?: string;
          error_message?: string | null;
          id?: string;
          input_text: string;
          latency_ms?: number | null;
          model: string;
          parsed_events?: Json | null;
          raw_output?: Json | null;
          report_date: string;
          status: string;
          usage?: Json | null;
          user_id: string;
        };
        Update: {
          attempt?: number;
          created_at?: string;
          error_message?: string | null;
          id?: string;
          input_text?: string;
          latency_ms?: number | null;
          model?: string;
          parsed_events?: Json | null;
          raw_output?: Json | null;
          report_date?: string;
          status?: string;
          usage?: Json | null;
          user_id?: string;
        };
        Relationships: [];
      };
      event_impacts: {
        Row: {
          attribute_id: string | null;
          created_at: string;
          id: string;
          report_event_id: string;
          skill_id: string | null;
          value: number;
        };
        ComputedFields: never;
        Insert: {
          attribute_id?: string | null;
          created_at?: string;
          id?: string;
          report_event_id: string;
          skill_id?: string | null;
          value: number;
        };
        Update: {
          attribute_id?: string | null;
          created_at?: string;
          id?: string;
          report_event_id?: string;
          skill_id?: string | null;
          value?: number;
        };
        Relationships: [
          {
            foreignKeyName: "event_impacts_attribute_id_fkey";
            columns: ["attribute_id"];
            isOneToOne: false;
            referencedRelation: "attribute_definitions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "event_impacts_report_event_id_fkey";
            columns: ["report_event_id"];
            isOneToOne: false;
            referencedRelation: "report_events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "event_impacts_skill_id_fkey";
            columns: ["skill_id"];
            isOneToOne: false;
            referencedRelation: "skills";
            referencedColumns: ["id"];
          },
        ];
      };
      friendships: {
        Row: {
          created_at: string;
          created_by: string;
          user_high: string;
          user_low: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by: string;
          user_high: string;
          user_low: string;
        };
        Update: {
          created_at?: string;
          created_by?: string;
          user_high?: string;
          user_low?: string;
        };
        Relationships: [];
      };
      league_awards: {
        Row: {
          created_at: string;
          place: number;
          user_id: string;
          week_start: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          place: number;
          user_id: string;
          week_start: string;
        };
        Update: {
          created_at?: string;
          place?: number;
          user_id?: string;
          week_start?: string;
        };
        Relationships: [];
      };
      league_groups: {
        Row: {
          created_at: string;
          division: number;
          id: string;
          is_newcomer: boolean;
          is_shadow: boolean;
          week_start: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          division: number;
          id?: string;
          is_newcomer?: boolean;
          is_shadow?: boolean;
          week_start: string;
        };
        Update: {
          created_at?: string;
          division?: number;
          id?: string;
          is_newcomer?: boolean;
          is_shadow?: boolean;
          week_start?: string;
        };
        Relationships: [];
      };
      league_memberships: {
        Row: {
          final_points: number | null;
          final_rank: number | null;
          group_id: string;
          joined_at: string;
          new_division: number | null;
          old_division: number | null;
          result: string | null;
          result_seen: boolean;
          user_id: string;
          week_start: string;
        };
        ComputedFields: never;
        Insert: {
          final_points?: number | null;
          final_rank?: number | null;
          group_id: string;
          joined_at?: string;
          new_division?: number | null;
          old_division?: number | null;
          result?: string | null;
          result_seen?: boolean;
          user_id: string;
          week_start: string;
        };
        Update: {
          final_points?: number | null;
          final_rank?: number | null;
          group_id?: string;
          joined_at?: string;
          new_division?: number | null;
          old_division?: number | null;
          result?: string | null;
          result_seen?: boolean;
          user_id?: string;
          week_start?: string;
        };
        Relationships: [
          {
            foreignKeyName: "league_memberships_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "league_groups";
            referencedColumns: ["id"];
          },
        ];
      };
      league_reports: {
        Row: {
          created_at: string;
          reason: string;
          reported_user_id: string;
          reporter_id: string;
          week_start: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          reason: string;
          reported_user_id: string;
          reporter_id: string;
          week_start: string;
        };
        Update: {
          created_at?: string;
          reason?: string;
          reported_user_id?: string;
          reporter_id?: string;
          week_start?: string;
        };
        Relationships: [];
      };
      newbie_steps: {
        Row: {
          character_id: string;
          claimed_at: string;
          step: string;
        };
        ComputedFields: never;
        Insert: {
          character_id: string;
          claimed_at: string;
          step: string;
        };
        Update: {
          character_id?: string;
          claimed_at?: string;
          step?: string;
        };
        Relationships: [
          {
            foreignKeyName: "newbie_steps_character_id_fkey";
            columns: ["character_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id"];
          },
        ];
      };
      onboarding_classify_usage: {
        Row: {
          count: number;
          day: string;
          ip_hash: string;
        };
        ComputedFields: never;
        Insert: {
          count?: number;
          day: string;
          ip_hash: string;
        };
        Update: {
          count?: number;
          day?: string;
          ip_hash?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          day_start_time: string;
          display_name: string | null;
          friend_code: string;
          handle: string | null;
          handle_changed_at: string | null;
          id: string;
          league_division: number;
          og_hash: string | null;
          og_updated_at: string | null;
          onboarding_completed: boolean;
          onboarding_profile: Json | null;
          public_profile: boolean;
          share_daily_summary: boolean;
          timezone: string | null;
          updated_at: string;
          username: string | null;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          day_start_time?: string;
          display_name?: string | null;
          friend_code?: string;
          handle?: string | null;
          handle_changed_at?: string | null;
          id: string;
          league_division?: number;
          og_hash?: string | null;
          og_updated_at?: string | null;
          onboarding_completed?: boolean;
          onboarding_profile?: Json | null;
          public_profile?: boolean;
          share_daily_summary?: boolean;
          timezone?: string | null;
          updated_at?: string;
          username?: string | null;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          day_start_time?: string;
          display_name?: string | null;
          friend_code?: string;
          handle?: string | null;
          handle_changed_at?: string | null;
          id?: string;
          league_division?: number;
          og_hash?: string | null;
          og_updated_at?: string | null;
          onboarding_completed?: boolean;
          onboarding_profile?: Json | null;
          public_profile?: boolean;
          share_daily_summary?: boolean;
          timezone?: string | null;
          updated_at?: string;
          username?: string | null;
        };
        Relationships: [];
      };
      quests: {
        Row: {
          attribute_id: string | null;
          created_at: string;
          daily_plan_id: string;
          description: string | null;
          duration_minutes: number | null;
          hours: number | null;
          id: string;
          planned_at: string;
          position: number;
          scheduled_at: string;
          skill_id: string | null;
          skill_name: string | null;
          source: string;
          start_time: string | null;
          status: string;
          title: string;
          updated_at: string;
          xp_reward: number;
        };
        ComputedFields: never;
        Insert: {
          attribute_id?: string | null;
          created_at?: string;
          daily_plan_id: string;
          description?: string | null;
          duration_minutes?: number | null;
          hours?: number | null;
          id?: string;
          planned_at?: string;
          position?: number;
          scheduled_at?: string;
          skill_id?: string | null;
          skill_name?: string | null;
          source?: string;
          start_time?: string | null;
          status?: string;
          title: string;
          updated_at?: string;
          xp_reward?: number;
        };
        Update: {
          attribute_id?: string | null;
          created_at?: string;
          daily_plan_id?: string;
          description?: string | null;
          duration_minutes?: number | null;
          hours?: number | null;
          id?: string;
          planned_at?: string;
          position?: number;
          scheduled_at?: string;
          skill_id?: string | null;
          skill_name?: string | null;
          source?: string;
          start_time?: string | null;
          status?: string;
          title?: string;
          updated_at?: string;
          xp_reward?: number;
        };
        Relationships: [
          {
            foreignKeyName: "quests_attribute_id_fkey";
            columns: ["attribute_id"];
            isOneToOne: false;
            referencedRelation: "attribute_definitions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "quests_daily_plan_id_fkey";
            columns: ["daily_plan_id"];
            isOneToOne: false;
            referencedRelation: "daily_plans";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "quests_skill_id_fkey";
            columns: ["skill_id"];
            isOneToOne: false;
            referencedRelation: "character_skills";
            referencedColumns: ["id"];
          },
        ];
      };
      report_events: {
        Row: {
          created_at: string;
          daily_report_id: string;
          description: string;
          id: string;
          type: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          daily_report_id: string;
          description: string;
          id?: string;
          type: string;
        };
        Update: {
          created_at?: string;
          daily_report_id?: string;
          description?: string;
          id?: string;
          type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "report_events_daily_report_id_fkey";
            columns: ["daily_report_id"];
            isOneToOne: false;
            referencedRelation: "daily_reports";
            referencedColumns: ["id"];
          },
        ];
      };
      skill_aliases: {
        Row: {
          alias: string;
          canonical: string;
        };
        ComputedFields: never;
        Insert: {
          alias: string;
          canonical: string;
        };
        Update: {
          alias?: string;
          canonical?: string;
        };
        Relationships: [];
      };
      skill_relics: {
        Row: {
          character_id: string;
          earned_at: string;
          earned_date: string;
          skill_id: string;
          tier: number;
        };
        ComputedFields: never;
        Insert: {
          character_id: string;
          earned_at?: string;
          earned_date: string;
          skill_id: string;
          tier: number;
        };
        Update: {
          character_id?: string;
          earned_at?: string;
          earned_date?: string;
          skill_id?: string;
          tier?: number;
        };
        Relationships: [
          {
            foreignKeyName: "skill_relics_character_id_fkey";
            columns: ["character_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "skill_relics_skill_id_fkey";
            columns: ["skill_id"];
            isOneToOne: false;
            referencedRelation: "character_skills";
            referencedColumns: ["id"];
          },
        ];
      };
      skills: {
        Row: {
          code: string;
          created_at: string;
          description: string | null;
          id: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          name: string;
        };
        Update: {
          code?: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          name?: string;
        };
        Relationships: [];
      };
      xp_transactions: {
        Row: {
          amount: number;
          character_id: string;
          created_at: string;
          id: string;
          reason: string | null;
          report_event_id: string | null;
          skill_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          character_id: string;
          created_at?: string;
          id?: string;
          reason?: string | null;
          report_event_id?: string | null;
          skill_id?: string | null;
        };
        Update: {
          amount?: number;
          character_id?: string;
          created_at?: string;
          id?: string;
          reason?: string | null;
          report_event_id?: string | null;
          skill_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "xp_transactions_character_id_fkey";
            columns: ["character_id"];
            isOneToOne: false;
            referencedRelation: "characters";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "xp_transactions_report_event_id_fkey";
            columns: ["report_event_id"];
            isOneToOne: false;
            referencedRelation: "report_events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "xp_transactions_skill_id_fkey";
            columns: ["skill_id"];
            isOneToOne: false;
            referencedRelation: "skills";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      _alliance_cancel_if_empty: {
        Args: { p_alliance_id: string };
        Returns: undefined;
      };
      _alliance_day_value: {
        Args: { p_alliance: string; p_date: string; p_user_id: string };
        Returns: number;
      };
      _alliance_join_days_left: {
        Args: { p_alliance: string; p_user_id: string };
        Returns: number;
      };
      _alliance_member_total: {
        Args: { p_alliance: string; p_user_id: string };
        Returns: number;
      };
      _alliance_open_count: { Args: { p_user_id: string }; Returns: number };
      _alliance_view: { Args: { p_id: string; p_me: string }; Returns: Json };
      _alliances_finalize_due: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      _are_friends: { Args: { p_a: string; p_b: string }; Returns: boolean };
      _assert_date_editable: {
        Args: { p_character_id: string; p_date: string; p_now?: string };
        Returns: undefined;
      };
      _assign_league_member: {
        Args: { p_min_total?: number; p_user_id: string; p_week_start: string };
        Returns: string;
      };
      _attribute_hours_on: {
        Args: { p_character_id: string; p_code: string; p_date: string };
        Returns: number;
      };
      _attribute_value_for_hours: { Args: { p_hours: number }; Returns: number };
      _challenge_card: { Args: { p_user_id: string }; Returns: Json };
      _challenge_day_value: {
        Args: { p_challenge: string; p_date: string; p_user_id: string };
        Returns: number;
      };
      _challenge_insert: {
        Args: {
          p_duration_days: number;
          p_me: string;
          p_metric: string;
          p_opponent_id: string;
          p_rematch_of: string;
          p_skill_name: string;
        };
        Returns: Json;
      };
      _challenge_metric_value: {
        Args: {
          p_date: string;
          p_key: string;
          p_metric: string;
          p_user_id: string;
        };
        Returns: number;
      };
      _challenge_open_count: { Args: { p_user_id: string }; Returns: number };
      _challenge_require_player: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      _challenge_total: {
        Args: { p_challenge: string; p_user_id: string };
        Returns: number;
      };
      _challenge_view: { Args: { p_id: string; p_me: string }; Returns: Json };
      _challenges_cron: { Args: { p_now?: string }; Returns: number };
      _challenges_finalize_due: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      _check_character_name: { Args: { p_name: string }; Returns: string };
      _check_display_text: {
        Args: {
          p_invalid_code: string;
          p_max: number;
          p_min: number;
          p_pattern: string;
          p_text: string;
        };
        Returns: string;
      };
      _check_quest_fields: {
        Args: { p_duration_minutes: number; p_title: string };
        Returns: string;
      };
      _check_skill_name: { Args: { p_name: string }; Returns: string };
      _class_native_attributes: { Args: { p_class: string }; Returns: string[] };
      _clean_onboarding_profile: { Args: { p_profile: Json }; Returns: Json };
      _complete_quest_core: {
        Args: { p_character_id: string; p_quest_id: string; p_skill_id: string };
        Returns: Json;
      };
      _current_character_id: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      _day_summary: {
        Args: { p_character_id: string; p_date: string };
        Returns: Json;
      };
      _ensure_daily_plan: {
        Args: { p_character_id: string; p_date: string };
        Returns: string;
      };
      _evolution_keyframes: { Args: { p_character_id: string }; Returns: Json };
      _evolution_payload: { Args: { p_user_id: string }; Returns: Json };
      _find_skill_by_name: {
        Args: { p_character_id: string; p_name: string };
        Returns: {
          skill_id: string;
          skill_name: string;
        }[];
      };
      _friend_card: { Args: { p_user_id: string }; Returns: Json };
      _grant_relics: {
        Args: { p_character_id: string; p_date: string; p_skill_id: string };
        Returns: Json;
      };
      _handle_error: { Args: { p_handle: string }; Returns: string };
      _handle_reserved: { Args: Record<PropertyKey, never>; Returns: string[] };
      _handle_translit: { Args: { p_text: string }; Returns: string };
      _hours_for_attribute_value: { Args: { p_value: number }; Returns: number };
      _is_sim_user: { Args: { p_user_id: string }; Returns: boolean };
      _is_test_account: { Args: { p_user_id: string }; Returns: boolean };
      _league_catch_up: { Args: Record<PropertyKey, never>; Returns: Json };
      _league_catch_up_throttled: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      _league_cron_finalize: { Args: { p_now?: string }; Returns: number };
      _league_cron_open: { Args: { p_now?: string }; Returns: number };
      _league_day_points: {
        Args: { p_character_id: string; p_date: string };
        Returns: Json;
      };
      _league_finalize_at: { Args: { p_week_start: string }; Returns: string };
      _league_form_groups: {
        Args: { p_users: string[]; p_week_start: string };
        Returns: undefined;
      };
      _league_group_standings: {
        Args: { p_group_id: string };
        Returns: {
          character_id: string;
          last_report: string;
          points: number;
          rank: number;
          streak: number;
          user_id: string;
        }[];
      };
      _league_touch: {
        Args: { p_date: string; p_user_id: string };
        Returns: undefined;
      };
      _league_week_ahead: { Args: { p_week_start: string }; Returns: boolean };
      _league_week_ends_at: { Args: { p_week_start: string }; Returns: string };
      _league_week_finalize: { Args: { p_week_start: string }; Returns: number };
      _league_week_finalized: {
        Args: { p_week_start: string };
        Returns: boolean;
      };
      _league_week_open: { Args: { p_week_start: string }; Returns: number };
      _league_week_points: {
        Args: { p_character_id: string; p_week_start: string };
        Returns: number;
      };
      _league_week_start: { Args: { p_at?: string }; Returns: string };
      _name_ban_variants: { Args: { p_text: string }; Returns: string[] };
      _name_is_banned: { Args: { p_text: string }; Returns: boolean };
      _new_challenge_token: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      _new_friend_code: { Args: Record<PropertyKey, never>; Returns: string };
      _normalize_name_for_ban: { Args: { p_text: string }; Returns: string };
      _normalize_skill_name: { Args: { p_name: string }; Returns: string };
      _now: { Args: Record<PropertyKey, never>; Returns: string };
      _og_image_owner: { Args: { p_user_id: string }; Returns: string };
      _onboarding_classify_take: {
        Args: { p_ip_hash: string };
        Returns: boolean;
      };
      _own_skill_name: {
        Args: { p_character_id: string; p_skill_id: string };
        Returns: string;
      };
      _path_first_day: { Args: { p_character_id: string }; Returns: string };
      _public_profile_id: { Args: { p_handle: string }; Returns: string };
      _public_relics: { Args: { p_relics: Json }; Returns: Json };
      _recompute_attributes_from_quests: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      _relic_threshold: { Args: { p_tier: number }; Returns: number };
      _relic_tier_for_hours: { Args: { p_hours: number }; Returns: number };
      _resolve_event_skill: {
        Args: { p_character_id: string; p_invalid_code: string; p_skill: Json };
        Returns: {
          codes: string[];
          created: boolean;
          icon: string;
          skill_id: string;
          skill_name: string;
        }[];
      };
      _seal_counts: { Args: { p_user_id: string }; Returns: Json };
      _sim_assert_enabled: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      _sim_enabled: { Args: Record<PropertyKey, never>; Returns: boolean };
      _sim_purge_future: { Args: Record<PropertyKey, never>; Returns: Json };
      _sim_virtual_time_active: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      _skill_base_key: { Args: { p_name: string }; Returns: string };
      _skill_hours: {
        Args: { p_character_id: string; p_from: string; p_to: string };
        Returns: {
          hours: number;
          skill_id: string;
        }[];
      };
      _skill_hours_on: {
        Args: { p_character_id: string; p_date: string; p_key: string };
        Returns: number;
      };
      _skill_key: { Args: { p_name: string }; Returns: string };
      _skill_level_for_xp: { Args: { p_xp: number }; Returns: number };
      _skill_rank: { Args: { p_level: number }; Returns: string };
      _snapshot_aspect: { Args: { p_attributes: Json }; Returns: string };
      _snapshot_tier: { Args: { p_level: number }; Returns: number };
      _streak_info: {
        Args: { p_character_id: string; p_now?: string };
        Returns: Json;
      };
      _top_relics: { Args: { p_character_id: string }; Returns: Json };
      _translit_for_ban: { Args: { p_text: string }; Returns: string };
      _upsert_character_snapshot: {
        Args: { p_character_id: string; p_date: string };
        Returns: undefined;
      };
      _user_day_start: {
        Args: { p_date: string; p_user_id: string };
        Returns: string;
      };
      _user_today: {
        Args: { p_now?: string; p_user_id: string };
        Returns: string;
      };
      _valid_skill_icon: { Args: { p_icon: string }; Returns: boolean };
      accept_challenge: {
        Args: { p_challenge_id: string; p_token: string };
        Returns: Json;
      };
      add_friend_by_code: { Args: { p_code: string }; Returns: Json };
      apply_day_plan: {
        Args: { p_items: Json; p_parse_id: string; p_plan_date: string };
        Returns: Json;
      };
      apply_day_report: {
        Args: { p_events: Json; p_parse_id: string; p_report_date: string };
        Returns: Json;
      };
      calculate_quest_effects: {
        Args: { p_hours: number; p_skill_id: string };
        Returns: Json;
      };
      cancel_challenge: { Args: { p_challenge_id: string }; Returns: boolean };
      change_class: { Args: { p_class: string }; Returns: Json };
      claim_newbie_step: { Args: { p_step: string }; Returns: Json };
      complete_onboarding: {
        Args: {
          p_character_name: string;
          p_class_id: string;
          p_day_start_time?: string;
          p_local_date?: string;
          p_onboarding_profile?: Json;
        };
        Returns: Json;
      };
      complete_quest: { Args: { p_quest_id: string }; Returns: Json };
      create_alliance: {
        Args: {
          p_attribute_code: string;
          p_friend_ids: string[];
          p_metric: string;
          p_skill_name: string;
          p_target_hours: number;
          p_title: string;
        };
        Returns: Json;
      };
      create_challenge: {
        Args: {
          p_duration_days: number;
          p_metric: string;
          p_opponent_id: string;
          p_skill_name: string;
        };
        Returns: Json;
      };
      create_quest: {
        Args: {
          p_date: string;
          p_duration_minutes?: number;
          p_skill_id?: string;
          p_start_time?: string;
          p_title: string;
        };
        Returns: Json;
      };
      create_rematch: { Args: { p_challenge_id: string }; Returns: Json };
      create_skill: {
        Args: { p_attributes: string[]; p_icon?: string; p_name: string };
        Returns: Json;
      };
      decline_alliance: { Args: { p_alliance_id: string }; Returns: boolean };
      decline_challenge: { Args: { p_challenge_id: string }; Returns: boolean };
      delete_quest: { Args: { p_quest_id: string }; Returns: Json };
      get_challenge_invite: { Args: { p_token: string }; Returns: Json };
      get_friend_profile: { Args: { p_friend_user_id: string }; Returns: Json };
      get_friends: { Args: Record<PropertyKey, never>; Returns: Json };
      get_invite_preview: { Args: { p_code: string }; Returns: Json };
      get_my_alliances: { Args: Record<PropertyKey, never>; Returns: Json };
      get_my_awards: { Args: Record<PropertyKey, never>; Returns: Json };
      get_my_challenges: { Args: Record<PropertyKey, never>; Returns: Json };
      get_my_evolution: { Args: Record<PropertyKey, never>; Returns: Json };
      get_my_friend_code: { Args: Record<PropertyKey, never>; Returns: Json };
      get_my_league: { Args: Record<PropertyKey, never>; Returns: Json };
      get_my_league_result: { Args: Record<PropertyKey, never>; Returns: Json };
      get_my_relics: { Args: Record<PropertyKey, never>; Returns: Json };
      get_my_seals: { Args: Record<PropertyKey, never>; Returns: Json };
      get_my_streak: { Args: Record<PropertyKey, never>; Returns: Json };
      get_or_create_daily_plan: { Args: { p_date: string }; Returns: Json };
      get_public_character: { Args: { p_handle: string }; Returns: Json };
      get_public_evolution: { Args: { p_handle: string }; Returns: Json };
      get_recent_gains: { Args: Record<PropertyKey, never>; Returns: Json };
      get_server_now: { Args: Record<PropertyKey, never>; Returns: string };
      get_week_review: { Args: { p_week_start: string }; Returns: Json };
      get_week_review_list: { Args: Record<PropertyKey, never>; Returns: Json };
      join_alliance: { Args: { p_alliance_id: string }; Returns: Json };
      leave_alliance: { Args: { p_alliance_id: string }; Returns: boolean };
      mark_alliance_result_seen: {
        Args: { p_alliance_id: string };
        Returns: boolean;
      };
      mark_challenge_result_seen: {
        Args: { p_challenge_id: string };
        Returns: boolean;
      };
      mark_league_result_seen: {
        Args: { p_week_start: string };
        Returns: undefined;
      };
      quest_counts_for_league: {
        Args: { p_quest_id: string };
        Returns: boolean;
      };
      regenerate_friend_code: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      remove_friend: { Args: { p_friend_user_id: string }; Returns: Json };
      rename_character: { Args: { p_name: string }; Returns: Json };
      rename_skill: {
        Args: { p_name: string; p_skill_id: string };
        Returns: Json;
      };
      report_league_member: {
        Args: { p_reason: string; p_user_id: string };
        Returns: Json;
      };
      save_daily_report: {
        Args: { p_content: string; p_date: string };
        Returns: Json;
      };
      set_handle: { Args: { p_handle: string }; Returns: Json };
      set_og_meta: { Args: { p_hash: string }; Returns: Json };
      set_skill_icon: {
        Args: { p_icon: string; p_skill_id: string };
        Returns: Json;
      };
      sim_act_as: {
        Args: {
          p_action: string;
          p_at: string;
          p_payload: Json;
          p_user_id: string;
        };
        Returns: Json;
      };
      sim_cleanup_future: { Args: { p_execute?: boolean }; Returns: Json };
      sim_disable: { Args: Record<PropertyKey, never>; Returns: Json };
      sim_enable: { Args: Record<PropertyKey, never>; Returns: boolean };
      sim_finalize_challenges: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      sim_finalize_week: { Args: { p_week_start: string }; Returns: number };
      sim_open_week: { Args: { p_week_start: string }; Returns: number };
      sim_reset: { Args: Record<PropertyKey, never>; Returns: Json };
      sim_set_virtual_now: { Args: { p_at: string }; Returns: string };
      sim_summary: { Args: Record<PropertyKey, never>; Returns: Json };
      suggest_handle: { Args: Record<PropertyKey, never>; Returns: Json };
      update_quest: {
        Args: {
          p_date: string;
          p_duration_minutes?: number;
          p_quest_id: string;
          p_skill_id?: string;
          p_start_time?: string;
          p_title: string;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
