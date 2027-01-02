// Database types matching supabase/migrations/20260706010000_initial_schema.sql.
// Hand-written to mirror the schema exactly; regenerate with `npm run gen:types`
// once the Supabase CLI is linked (requires `npx supabase login`).

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      budget_categories: {
        Row: {
          id: string
          user_id: string
          name: string
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          name: string
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          name?: string
          created_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          user_id: string
          display_name: string
          created_at: string
          updated_at: string
        }
        Insert: {
          user_id: string
          display_name: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          user_id?: string
          display_name?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      families: {
        Row: {
          id: string
          name: string
          created_by: string
          currency: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          created_by: string
          currency?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          created_by?: string
          currency?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      family_members: {
        Row: {
          id: string
          family_id: string
          user_id: string
          role: 'owner' | 'member'
          created_at: string
        }
        Insert: {
          id?: string
          family_id: string
          user_id: string
          role?: 'owner' | 'member'
          created_at?: string
        }
        Update: {
          id?: string
          family_id?: string
          user_id?: string
          role?: 'owner' | 'member'
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'family_members_family_id_fkey'
            columns: ['family_id']
            isOneToOne: false
            referencedRelation: 'families'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'family_members_profile_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['user_id']
          },
        ]
      }
      family_invites: {
        Row: {
          id: string
          family_id: string
          invited_email: string
          code: string
          invited_by: string
          status: 'pending' | 'accepted' | 'declined' | 'cancelled'
          created_at: string
          expires_at: string
        }
        Insert: {
          id?: string
          family_id: string
          invited_email: string
          code: string
          invited_by: string
          status?: 'pending' | 'accepted' | 'declined' | 'cancelled'
          created_at?: string
          expires_at?: string
        }
        Update: {
          id?: string
          family_id?: string
          invited_email?: string
          code?: string
          invited_by?: string
          status?: 'pending' | 'accepted' | 'declined' | 'cancelled'
          created_at?: string
          expires_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'family_invites_family_id_fkey'
            columns: ['family_id']
            isOneToOne: false
            referencedRelation: 'families'
            referencedColumns: ['id']
          },
        ]
      }
      module_shares: {
        Row: {
          id: string
          family_id: string
          user_id: string
          module: 'budget' | 'wishlist' | 'movies' | 'calendar'
          level: 'summary' | 'full' | 'ask'
          can_edit: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          family_id: string
          user_id: string
          module: 'budget' | 'wishlist' | 'movies' | 'calendar'
          level?: 'summary' | 'full' | 'ask'
          can_edit?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          family_id?: string
          user_id?: string
          module?: 'budget' | 'wishlist' | 'movies' | 'calendar'
          level?: 'summary' | 'full' | 'ask'
          can_edit?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'module_shares_family_id_fkey'
            columns: ['family_id']
            isOneToOne: false
            referencedRelation: 'families'
            referencedColumns: ['id']
          },
        ]
      }
      trips: {
        Row: {
          id: string
          user_id: string
          family_id: string | null
          title: string
          destination: string | null
          cover_emoji: string | null
          starts_on: string
          ends_on: string
          note: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          family_id?: string | null
          title: string
          destination?: string | null
          cover_emoji?: string | null
          starts_on: string
          ends_on: string
          note?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          family_id?: string | null
          title?: string
          destination?: string | null
          cover_emoji?: string | null
          starts_on?: string
          ends_on?: string
          note?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'trips_family_id_fkey'
            columns: ['family_id']
            isOneToOne: false
            referencedRelation: 'families'
            referencedColumns: ['id']
          },
        ]
      }
      trip_items: {
        Row: {
          id: string
          trip_id: string
          user_id: string
          kind: Database['public']['Enums']['trip_item_kind']
          title: string
          starts_on: string | null
          starts_at: string | null
          location: string | null
          link: string | null
          confirmation_no: string | null
          note: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          trip_id: string
          user_id: string
          kind?: Database['public']['Enums']['trip_item_kind']
          title: string
          starts_on?: string | null
          starts_at?: string | null
          location?: string | null
          link?: string | null
          confirmation_no?: string | null
          note?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          trip_id?: string
          user_id?: string
          kind?: Database['public']['Enums']['trip_item_kind']
          title?: string
          starts_on?: string | null
          starts_at?: string | null
          location?: string | null
          link?: string | null
          confirmation_no?: string | null
          note?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'trip_items_trip_id_fkey'
            columns: ['trip_id']
            isOneToOne: false
            referencedRelation: 'trips'
            referencedColumns: ['id']
          },
        ]
      }
      trip_packing_items: {
        Row: {
          id: string
          trip_id: string
          user_id: string
          title: string
          // generated always: never send it on insert or update
          title_key: string
          category: string | null
          is_group_item: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          trip_id: string
          user_id: string
          title: string
          category?: string | null
          is_group_item?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          trip_id?: string
          user_id?: string
          title?: string
          category?: string | null
          is_group_item?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'trip_packing_items_trip_id_fkey'
            columns: ['trip_id']
            isOneToOne: false
            referencedRelation: 'trips'
            referencedColumns: ['id']
          },
        ]
      }
      trip_packing_checks: {
        Row: {
          id: string
          item_id: string
          trip_id: string
          user_id: string
          checked_at: string
        }
        Insert: {
          id?: string
          item_id: string
          trip_id: string
          user_id: string
          checked_at?: string
        }
        Update: {
          id?: string
          item_id?: string
          trip_id?: string
          user_id?: string
          checked_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'trip_packing_checks_item_id_trip_id_fkey'
            columns: ['item_id', 'trip_id']
            isOneToOne: false
            referencedRelation: 'trip_packing_items'
            referencedColumns: ['id', 'trip_id']
          },
        ]
      }
      shared_expenses: {
        Row: {
          id: string
          family_id: string
          title: string
          amount: number
          currency: string
          paid_by: string
          spent_on: string
          category: string | null
          note: string | null
          split_mode: 'equal' | 'weight' | 'amount'
          trip_id: string | null
          created_by: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          family_id: string
          title: string
          amount: number
          currency?: string
          paid_by: string
          spent_on?: string
          category?: string | null
          note?: string | null
          split_mode?: 'equal' | 'weight' | 'amount'
          trip_id?: string | null
          created_by: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          family_id?: string
          title?: string
          amount?: number
          currency?: string
          paid_by?: string
          spent_on?: string
          category?: string | null
          note?: string | null
          split_mode?: 'equal' | 'weight' | 'amount'
          trip_id?: string | null
          created_by?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'shared_expenses_family_id_fkey'
            columns: ['family_id']
            isOneToOne: false
            referencedRelation: 'families'
            referencedColumns: ['id']
          },
        ]
      }
      expense_shares: {
        Row: {
          id: string
          expense_id: string
          family_id: string
          user_id: string
          amount: number
          weight: number | null
          created_at: string
        }
        Insert: {
          id?: string
          expense_id: string
          family_id: string
          user_id: string
          amount: number
          weight?: number | null
          created_at?: string
        }
        Update: {
          id?: string
          expense_id?: string
          family_id?: string
          user_id?: string
          amount?: number
          weight?: number | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'expense_shares_expense_id_family_id_fkey'
            columns: ['expense_id', 'family_id']
            isOneToOne: false
            referencedRelation: 'shared_expenses'
            referencedColumns: ['id', 'family_id']
          },
        ]
      }
      expense_settlements: {
        Row: {
          id: string
          family_id: string
          from_user: string
          to_user: string
          amount: number
          currency: string
          settled_on: string
          note: string | null
          created_by: string
          created_at: string
        }
        Insert: {
          id?: string
          family_id: string
          from_user: string
          to_user: string
          amount: number
          currency?: string
          settled_on?: string
          note?: string | null
          created_by: string
          created_at?: string
        }
        Update: {
          id?: string
          family_id?: string
          from_user?: string
          to_user?: string
          amount?: number
          currency?: string
          settled_on?: string
          note?: string | null
          created_by?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'expense_settlements_family_id_fkey'
            columns: ['family_id']
            isOneToOne: false
            referencedRelation: 'families'
            referencedColumns: ['id']
          },
        ]
      }
      incomes: {
        Row: {
          past_values: Json
          ended_on: string | null
          corrected_at: string | null
          id: string
          user_id: string
          name: string
          amount: number
          currency: string
          salary_day: number | null
          income_date: string | null
          auto_renew: boolean
          is_family_visible: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          past_values?: Json
          ended_on?: string | null
          corrected_at?: string | null
          id?: string
          user_id: string
          name: string
          amount: number
          currency?: string
          salary_day?: number | null
          income_date?: string | null
          auto_renew?: boolean
          is_family_visible?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          past_values?: Json
          ended_on?: string | null
          corrected_at?: string | null
          id?: string
          user_id?: string
          name?: string
          amount?: number
          currency?: string
          salary_day?: number | null
          income_date?: string | null
          auto_renew?: boolean
          is_family_visible?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      expense_items: {
        Row: {
          past_values: Json
          ended_on: string | null
          corrected_at: string | null
          id: string
          user_id: string
          name: string
          amount: number
          currency: string
          period: Database['public']['Enums']['expense_period']
          category: string | null
          expense_date: string | null
          installments: Json | null
          source: Database['public']['Enums']['expense_source']
          is_active: boolean
          is_family_visible: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          past_values?: Json
          ended_on?: string | null
          corrected_at?: string | null
          id?: string
          user_id: string
          name: string
          amount: number
          currency?: string
          period?: Database['public']['Enums']['expense_period']
          category?: string | null
          expense_date?: string | null
          installments?: Json | null
          source?: Database['public']['Enums']['expense_source']
          is_active?: boolean
          is_family_visible?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          past_values?: Json
          ended_on?: string | null
          corrected_at?: string | null
          id?: string
          user_id?: string
          name?: string
          amount?: number
          currency?: string
          period?: Database['public']['Enums']['expense_period']
          category?: string | null
          expense_date?: string | null
          installments?: Json | null
          source?: Database['public']['Enums']['expense_source']
          is_active?: boolean
          is_family_visible?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      transactions: {
        Row: {
          id: string
          user_id: string
          amount: number
          currency: string
          category: string | null
          note: string | null
          spent_on: string
          shared_expense_id: string | null
          is_family_visible: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          amount: number
          currency?: string
          category?: string | null
          note?: string | null
          spent_on?: string
          shared_expense_id?: string | null
          is_family_visible?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          amount?: number
          currency?: string
          category?: string | null
          note?: string | null
          spent_on?: string
          shared_expense_id?: string | null
          is_family_visible?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      wishlist_items: {
        Row: {
          product_url: string | null
          price_checked_at: string | null
          price_check_error: string | null
          id: string
          user_id: string
          name: string
          kind: Database['public']['Enums']['wishlist_kind']
          estimated_amount: number
          currency: string
          target_date: string | null
          status: Database['public']['Enums']['wishlist_status']
          trip_id: string | null
          is_family_visible: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          product_url?: string | null
          price_checked_at?: string | null
          price_check_error?: string | null
          id?: string
          user_id: string
          name: string
          kind: Database['public']['Enums']['wishlist_kind']
          estimated_amount: number
          currency?: string
          target_date?: string | null
          status?: Database['public']['Enums']['wishlist_status']
          trip_id?: string | null
          is_family_visible?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          product_url?: string | null
          price_checked_at?: string | null
          price_check_error?: string | null
          id?: string
          user_id?: string
          name?: string
          kind?: Database['public']['Enums']['wishlist_kind']
          estimated_amount?: number
          currency?: string
          target_date?: string | null
          status?: Database['public']['Enums']['wishlist_status']
          trip_id?: string | null
          is_family_visible?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      savings_goals: {
        Row: {
          id: string
          user_id: string
          wishlist_item_id: string
          target_amount: number
          currency: string
          monthly_amount: number
          start_date: string
          expense_item_id: string | null
          status: Database['public']['Enums']['savings_goal_status']
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          wishlist_item_id: string
          target_amount: number
          currency?: string
          monthly_amount: number
          start_date?: string
          expense_item_id?: string | null
          status?: Database['public']['Enums']['savings_goal_status']
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          wishlist_item_id?: string
          target_amount?: number
          currency?: string
          monthly_amount?: number
          start_date?: string
          expense_item_id?: string | null
          status?: Database['public']['Enums']['savings_goal_status']
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'savings_goals_wishlist_item_id_fkey'
            columns: ['wishlist_item_id']
            isOneToOne: true
            referencedRelation: 'wishlist_items'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'savings_goals_expense_item_id_fkey'
            columns: ['expense_item_id']
            isOneToOne: false
            referencedRelation: 'expense_items'
            referencedColumns: ['id']
          },
        ]
      }
      savings_contributions: {
        Row: {
          id: string
          user_id: string
          savings_goal_id: string | null
          wishlist_item_id: string
          amount: number
          contributed_on: string
          note: string | null
          added_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          savings_goal_id?: string | null
          /** filled in from the goal when only that is given */
          wishlist_item_id?: string
          amount: number
          contributed_on?: string
          note?: string | null
          added_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          savings_goal_id?: string | null
          wishlist_item_id?: string
          amount?: number
          contributed_on?: string
          note?: string | null
          added_by?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'savings_contributions_savings_goal_id_fkey'
            columns: ['savings_goal_id']
            isOneToOne: false
            referencedRelation: 'savings_goals'
            referencedColumns: ['id']
          },
        ]
      }
      wish_orders: {
        Row: {
          id: string
          user_id: string | null
          family_id: string | null
          item_ids: string[]
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          family_id?: string | null
          item_ids?: string[]
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string | null
          family_id?: string | null
          item_ids?: string[]
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      life_categories: {
        Row: {
          id: string
          user_id: string
          name: string
          emoji: string | null
          weekly_target: number | null
          is_family_visible: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          name: string
          emoji?: string | null
          weekly_target?: number | null
          is_family_visible?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          name?: string
          emoji?: string | null
          weekly_target?: number | null
          is_family_visible?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      category_entries: {
        Row: {
          id: string
          user_id: string
          category_id: string
          done_on: string
          note: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          category_id: string
          done_on?: string
          note?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          category_id?: string
          done_on?: string
          note?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'category_entries_category_id_fkey'
            columns: ['category_id']
            isOneToOne: false
            referencedRelation: 'life_categories'
            referencedColumns: ['id']
          },
        ]
      }
      events: {
        Row: {
          time_kind: 'family' | 'me' | null
          category_id: string | null
          id: string
          user_id: string
          kind: Database['public']['Enums']['event_kind']
          title: string
          starts_on: string
          starts_at: string | null
          note: string | null
          movie_id: string | null
          trip_id: string | null
          is_family_visible: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          time_kind?: 'family' | 'me' | null
          category_id?: string | null
          id?: string
          user_id: string
          kind?: Database['public']['Enums']['event_kind']
          title: string
          starts_on: string
          starts_at?: string | null
          note?: string | null
          movie_id?: string | null
          trip_id?: string | null
          is_family_visible?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          time_kind?: 'family' | 'me' | null
          category_id?: string | null
          id?: string
          user_id?: string
          kind?: Database['public']['Enums']['event_kind']
          title?: string
          starts_on?: string
          starts_at?: string | null
          note?: string | null
          movie_id?: string | null
          trip_id?: string | null
          is_family_visible?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'events_movie_id_fkey'
            columns: ['movie_id']
            isOneToOne: false
            referencedRelation: 'movies'
            referencedColumns: ['id']
          },
        ]
      }
      movies: {
        Row: {
          id: string
          user_id: string
          title: string
          tmdb_id: number | null
          poster_path: string | null
          release_date: string | null
          status: Database['public']['Enums']['movie_status']
          rating: number | null
          external_rating: number | null
          external_source: 'imdb' | 'tmdb' | null
          genres: string[]
          watched_on: string | null
          planned_for: string | null
          is_family_visible: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          title: string
          tmdb_id?: number | null
          poster_path?: string | null
          release_date?: string | null
          status?: Database['public']['Enums']['movie_status']
          rating?: number | null
          external_rating?: number | null
          external_source?: 'imdb' | 'tmdb' | null
          genres?: string[]
          watched_on?: string | null
          planned_for?: string | null
          is_family_visible?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          title?: string
          tmdb_id?: number | null
          poster_path?: string | null
          release_date?: string | null
          status?: Database['public']['Enums']['movie_status']
          rating?: number | null
          external_rating?: number | null
          external_source?: 'imdb' | 'tmdb' | null
          genres?: string[]
          watched_on?: string | null
          planned_for?: string | null
          is_family_visible?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      meals: {
        Row: {
          id: string
          user_id: string
          family_id: string | null
          planned_on: string
          title: string
          ingredients: string[]
          minutes: number | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          family_id?: string | null
          planned_on: string
          title: string
          ingredients?: string[]
          minutes?: number | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          family_id?: string | null
          planned_on?: string
          title?: string
          ingredients?: string[]
          minutes?: number | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      shopping_items: {
        Row: {
          id: string
          user_id: string
          family_id: string | null
          meal_id: string | null
          name: string
          name_key: string
          done_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          family_id?: string | null
          meal_id?: string | null
          name: string
          done_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          family_id?: string | null
          meal_id?: string | null
          name?: string
          done_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      activities: {
        Row: {
          id: string
          user_id: string
          family_id: string | null
          title: string
          time_kind: 'family' | 'me'
          done_on: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          family_id?: string | null
          title: string
          time_kind?: 'family' | 'me'
          done_on?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          family_id?: string | null
          title?: string
          time_kind?: 'family' | 'me'
          done_on?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      price_points: {
        Row: {
          id: string
          user_id: string
          wishlist_item_id: string
          price: number
          currency: string
          source: 'manual' | 'auto'
          seen_at: string
        }
        Insert: {
          id?: string
          user_id: string
          wishlist_item_id: string
          price: number
          currency?: string
          source?: 'manual' | 'auto'
          seen_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          wishlist_item_id?: string
          price?: number
          currency?: string
          source?: 'manual' | 'auto'
          seen_at?: string
        }
        Relationships: []
      }
      reminders: {
        Row: {
          id: string
          user_id: string
          title: string
          due_on: string
          source_type: Database['public']['Enums']['reminder_source']
          source_id: string | null
          status: Database['public']['Enums']['reminder_status']
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          title: string
          due_on: string
          source_type?: Database['public']['Enums']['reminder_source']
          source_id?: string | null
          status?: Database['public']['Enums']['reminder_status']
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          title?: string
          due_on?: string
          source_type?: Database['public']['Enums']['reminder_source']
          source_id?: string | null
          status?: Database['public']['Enums']['reminder_status']
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: {
      save_for_family: {
        Args: {
          p_wish: string
          p_amount: number
          p_contributed_on: string
          p_note?: string | null
          p_monthly?: number | null
        }
        Returns: string
      }
      take_back_family_saving: {
        Args: { p_id: string; p_monthly?: number | null }
        Returns: undefined
      }
      plan_meal: {
        Args: {
          p_planned_on: string
          p_title: string
          p_ingredients?: string[]
          p_minutes?: number | null
          p_family_id?: string | null
        }
        Returns: string
      }
      accept_family_invite: {
        Args: { p_code: string }
        Returns: string
      }
      family_budget_summary: {
        Args: { p_owner: string }
        Returns: Json
      }
      save_shared_expense: {
        Args: {
          p_family_id: string
          p_title: string
          p_amount: number
          p_paid_by: string
          p_spent_on: string
          p_shares: Json
          p_split_mode?: string
          p_category?: string | null
          p_note?: string | null
          p_expense_id?: string | null
          p_trip_id?: string | null
        }
        Returns: string
      }
      convert_wishlist_item: {
        Args: {
          p_wishlist_item_id: string
          p_monthly_amount: number
          p_target_date?: string | null
          p_start_date?: string
        }
        Returns: string
      }
    }
    Enums: {
      expense_period: 'weekly' | 'monthly' | 'yearly' | 'once'
      movie_status: 'to_watch' | 'watched'
      event_kind: 'general' | 'movie'
      trip_item_kind: 'stay' | 'transport' | 'activity' | 'note'
      expense_source: 'manual' | 'savings_goal'
      wishlist_kind: 'purchase' | 'travel'
      wishlist_status: 'active' | 'converted' | 'completed' | 'archived'
      savings_goal_status: 'active' | 'paused' | 'completed' | 'cancelled'
      reminder_source:
        'manual' | 'savings_goal' | 'wishlist_item' | 'movie' | 'event'
      reminder_status: 'pending' | 'done' | 'dismissed'
    }
    CompositeTypes: Record<string, never>
  }
}

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row']

export type TablesInsert<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Insert']

export type TablesUpdate<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Update']

export type Enums<T extends keyof Database['public']['Enums']> =
  Database['public']['Enums'][T]

export const Constants = {
  public: {
    Enums: {
      expense_period: ['weekly', 'monthly', 'yearly', 'once'],
      movie_status: ['to_watch', 'watched'],
      event_kind: ['general', 'movie'],
      trip_item_kind: ['stay', 'transport', 'activity', 'note'],
      expense_source: ['manual', 'savings_goal'],
      wishlist_kind: ['purchase', 'travel'],
      wishlist_status: ['active', 'converted', 'completed', 'archived'],
      savings_goal_status: ['active', 'paused', 'completed', 'cancelled'],
      reminder_source: [
        'manual',
        'savings_goal',
        'wishlist_item',
        'movie',
        'event',
      ],
      reminder_status: ['pending', 'done', 'dismissed'],
    },
  },
} as const
