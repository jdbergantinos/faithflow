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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      announcements: {
        Row: {
          body: string
          church_id: string
          created_at: string
          created_by: string | null
          id: string
          published_at: string
          title: string
          updated_at: string
        }
        Insert: {
          body: string
          church_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          published_at?: string
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          church_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          published_at?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance: {
        Row: {
          attended_at: string
          church_id: string
          context_id: string
          context_type: string
          created_at: string
          id: string
          person_id: string
        }
        Insert: {
          attended_at?: string
          church_id: string
          context_id: string
          context_type: string
          created_at?: string
          id?: string
          person_id: string
        }
        Update: {
          attended_at?: string
          church_id?: string
          context_id?: string
          context_type?: string
          created_at?: string
          id?: string
          person_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_user_id: string | null
          church_id: string
          created_at: string
          details: Json
          entity: string
          entity_id: string | null
          id: string
        }
        Insert: {
          action: string
          actor_user_id?: string | null
          church_id: string
          created_at?: string
          details?: Json
          entity: string
          entity_id?: string | null
          id?: string
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          church_id?: string
          created_at?: string
          details?: Json
          entity?: string
          entity_id?: string | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
      blockout_dates: {
        Row: {
          church_id: string
          created_at: string
          ends_on: string
          id: string
          person_id: string
          reason: string | null
          starts_on: string
          updated_at: string
        }
        Insert: {
          church_id: string
          created_at?: string
          ends_on: string
          id?: string
          person_id: string
          reason?: string | null
          starts_on: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          created_at?: string
          ends_on?: string
          id?: string
          person_id?: string
          reason?: string | null
          starts_on?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blockout_dates_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blockout_dates_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      broadcasts: {
        Row: {
          audience: Json
          body: string
          channel: string
          church_id: string
          created_at: string
          id: string
          scheduled_at: string | null
          sent_at: string | null
          stats: Json
          subject: string | null
          updated_at: string
        }
        Insert: {
          audience?: Json
          body: string
          channel?: string
          church_id: string
          created_at?: string
          id?: string
          scheduled_at?: string | null
          sent_at?: string | null
          stats?: Json
          subject?: string | null
          updated_at?: string
        }
        Update: {
          audience?: Json
          body?: string
          channel?: string
          church_id?: string
          created_at?: string
          id?: string
          scheduled_at?: string | null
          sent_at?: string | null
          stats?: Json
          subject?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "broadcasts_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
      checkin_sessions: {
        Row: {
          church_id: string
          created_at: string
          ends_at: string | null
          event_id: string | null
          id: string
          name: string
          security_codes: boolean
          service_id: string | null
          starts_at: string
          updated_at: string
        }
        Insert: {
          church_id: string
          created_at?: string
          ends_at?: string | null
          event_id?: string | null
          id?: string
          name: string
          security_codes?: boolean
          service_id?: string | null
          starts_at?: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          created_at?: string
          ends_at?: string | null
          event_id?: string | null
          id?: string
          name?: string
          security_codes?: boolean
          service_id?: string | null
          starts_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "checkin_sessions_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checkin_sessions_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checkin_sessions_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      checkins: {
        Row: {
          checked_in_at: string
          checked_out_at: string | null
          church_id: string
          client_uuid: string
          created_at: string
          guardian_person_id: string | null
          id: string
          person_id: string
          security_code: string | null
          session_id: string
          station: string | null
        }
        Insert: {
          checked_in_at?: string
          checked_out_at?: string | null
          church_id: string
          client_uuid: string
          created_at?: string
          guardian_person_id?: string | null
          id?: string
          person_id: string
          security_code?: string | null
          session_id: string
          station?: string | null
        }
        Update: {
          checked_in_at?: string
          checked_out_at?: string | null
          church_id?: string
          client_uuid?: string
          created_at?: string
          guardian_person_id?: string | null
          id?: string
          person_id?: string
          security_code?: string | null
          session_id?: string
          station?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "checkins_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checkins_guardian_person_id_fkey"
            columns: ["guardian_person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checkins_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checkins_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "checkin_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      church_memberships: {
        Row: {
          church_id: string
          created_at: string
          id: string
          is_active: boolean
          permissions: Json
          person_id: string | null
          role: string
          updated_at: string
          user_id: string
        }
        Insert: {
          church_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          permissions?: Json
          person_id?: string | null
          role?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          church_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          permissions?: Json
          person_id?: string | null
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "church_memberships_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "church_memberships_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      church_pages: {
        Row: {
          church_id: string
          created_at: string
          id: string
          is_published: boolean
          sections: Json
          slug: string
          theme: Json
          updated_at: string
        }
        Insert: {
          church_id: string
          created_at?: string
          id?: string
          is_published?: boolean
          sections?: Json
          slug: string
          theme?: Json
          updated_at?: string
        }
        Update: {
          church_id?: string
          created_at?: string
          id?: string
          is_published?: boolean
          sections?: Json
          slug?: string
          theme?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "church_pages_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
      churches: {
        Row: {
          address: string | null
          city: string | null
          created_at: string
          id: string
          locale: string
          logo_url: string | null
          name: string
          plan: string
          plan_limits: Json
          province: string | null
          settings: Json
          slug: string
          timezone: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          city?: string | null
          created_at?: string
          id?: string
          locale?: string
          logo_url?: string | null
          name: string
          plan?: string
          plan_limits?: Json
          province?: string | null
          settings?: Json
          slug: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          city?: string | null
          created_at?: string
          id?: string
          locale?: string
          logo_url?: string | null
          name?: string
          plan?: string
          plan_limits?: Json
          province?: string | null
          settings?: Json
          slug?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      conversation_messages: {
        Row: {
          body: string
          church_id: string
          conversation_id: string
          created_at: string
          id: string
          sender: string
          sender_user_id: string | null
        }
        Insert: {
          body: string
          church_id: string
          conversation_id: string
          created_at?: string
          id?: string
          sender: string
          sender_user_id?: string | null
        }
        Update: {
          body?: string
          church_id?: string
          conversation_id?: string
          created_at?: string
          id?: string
          sender?: string
          sender_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversation_messages_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          category: string
          church_id: string
          created_at: string
          id: string
          last_message_at: string
          person_id: string
          status: string
          subject: string
          updated_at: string
        }
        Insert: {
          category?: string
          church_id: string
          created_at?: string
          id?: string
          last_message_at?: string
          person_id: string
          status?: string
          subject: string
          updated_at?: string
        }
        Update: {
          category?: string
          church_id?: string
          created_at?: string
          id?: string
          last_message_at?: string
          person_id?: string
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_field_defs: {
        Row: {
          church_id: string
          created_at: string
          id: string
          key: string
          label: string
          module: string
          options: Json
          type: string
          updated_at: string
        }
        Insert: {
          church_id: string
          created_at?: string
          id?: string
          key: string
          label: string
          module?: string
          options?: Json
          type: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          created_at?: string
          id?: string
          key?: string
          label?: string
          module?: string
          options?: Json
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "custom_field_defs_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
      discipleship_relationships: {
        Row: {
          church_id: string
          created_at: string
          disciple_id: string
          discipler_id: string
          ended_at: string | null
          id: string
          started_at: string
          type: string
          updated_at: string
        }
        Insert: {
          church_id: string
          created_at?: string
          disciple_id: string
          discipler_id: string
          ended_at?: string | null
          id?: string
          started_at?: string
          type?: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          created_at?: string
          disciple_id?: string
          discipler_id?: string
          ended_at?: string | null
          id?: string
          started_at?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "discipleship_relationships_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discipleship_relationships_disciple_id_fkey"
            columns: ["disciple_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discipleship_relationships_discipler_id_fkey"
            columns: ["discipler_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      donation_batches: {
        Row: {
          batch_date: string
          church_id: string
          created_at: string
          entered_by: string | null
          id: string
          name: string
          total_cents: number
          updated_at: string
        }
        Insert: {
          batch_date?: string
          church_id: string
          created_at?: string
          entered_by?: string | null
          id?: string
          name: string
          total_cents?: number
          updated_at?: string
        }
        Update: {
          batch_date?: string
          church_id?: string
          created_at?: string
          entered_by?: string | null
          id?: string
          name?: string
          total_cents?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "donation_batches_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
      donations: {
        Row: {
          amount_cents: number
          batch_id: string | null
          church_id: string
          created_at: string
          currency: string
          donor_contact: string | null
          donor_name: string | null
          fund_id: string
          given_at: string
          id: string
          method: string
          note: string | null
          person_id: string | null
          proof_path: string | null
          provider: string | null
          provider_ref: string | null
          source: string
          status: string
          updated_at: string
        }
        Insert: {
          amount_cents: number
          batch_id?: string | null
          church_id: string
          created_at?: string
          currency?: string
          donor_contact?: string | null
          donor_name?: string | null
          fund_id: string
          given_at?: string
          id?: string
          method: string
          note?: string | null
          person_id?: string | null
          proof_path?: string | null
          provider?: string | null
          provider_ref?: string | null
          source?: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          batch_id?: string | null
          church_id?: string
          created_at?: string
          currency?: string
          donor_contact?: string | null
          donor_name?: string | null
          fund_id?: string
          given_at?: string
          id?: string
          method?: string
          note?: string | null
          person_id?: string | null
          proof_path?: string | null
          provider?: string | null
          provider_ref?: string | null
          source?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "donations_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "donation_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "donations_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "donations_fund_church_fkey"
            columns: ["fund_id", "church_id"]
            isOneToOne: false
            referencedRelation: "funds"
            referencedColumns: ["id", "church_id"]
          },
          {
            foreignKeyName: "donations_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      event_registrations: {
        Row: {
          answers: Json
          checked_in: boolean
          church_id: string
          created_at: string
          event_id: string
          guest_email: string | null
          guest_name: string | null
          guest_phone: string | null
          id: string
          payment_id: string | null
          person_id: string | null
          quantity: number
          status: string
          updated_at: string
        }
        Insert: {
          answers?: Json
          checked_in?: boolean
          church_id: string
          created_at?: string
          event_id: string
          guest_email?: string | null
          guest_name?: string | null
          guest_phone?: string | null
          id?: string
          payment_id?: string | null
          person_id?: string | null
          quantity?: number
          status?: string
          updated_at?: string
        }
        Update: {
          answers?: Json
          checked_in?: boolean
          church_id?: string
          created_at?: string
          event_id?: string
          guest_email?: string | null
          guest_name?: string | null
          guest_phone?: string | null
          id?: string
          payment_id?: string | null
          person_id?: string | null
          quantity?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_registrations_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registrations_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_registrations_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          capacity: number | null
          church_id: string
          created_at: string
          currency: string
          description: string | null
          ends_at: string | null
          form_schema: Json
          id: string
          location: string | null
          price_cents: number
          registration_open: boolean
          reminder_config: Json
          starts_at: string
          title: string
          updated_at: string
          visibility: string
        }
        Insert: {
          capacity?: number | null
          church_id: string
          created_at?: string
          currency?: string
          description?: string | null
          ends_at?: string | null
          form_schema?: Json
          id?: string
          location?: string | null
          price_cents?: number
          registration_open?: boolean
          reminder_config?: Json
          starts_at: string
          title: string
          updated_at?: string
          visibility?: string
        }
        Update: {
          capacity?: number | null
          church_id?: string
          created_at?: string
          currency?: string
          description?: string | null
          ends_at?: string | null
          form_schema?: Json
          id?: string
          location?: string | null
          price_cents?: number
          registration_open?: boolean
          reminder_config?: Json
          starts_at?: string
          title?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
      follow_up_tasks: {
        Row: {
          assigned_to: string | null
          church_id: string
          completed_at: string | null
          created_at: string
          details: string | null
          due_date: string | null
          id: string
          person_id: string | null
          snoozed_until: string | null
          source: string
          status: string
          title: string
          updated_at: string
          workflow_run_id: string | null
        }
        Insert: {
          assigned_to?: string | null
          church_id: string
          completed_at?: string | null
          created_at?: string
          details?: string | null
          due_date?: string | null
          id?: string
          person_id?: string | null
          snoozed_until?: string | null
          source?: string
          status?: string
          title: string
          updated_at?: string
          workflow_run_id?: string | null
        }
        Update: {
          assigned_to?: string | null
          church_id?: string
          completed_at?: string | null
          created_at?: string
          details?: string | null
          due_date?: string | null
          id?: string
          person_id?: string | null
          snoozed_until?: string | null
          source?: string
          status?: string
          title?: string
          updated_at?: string
          workflow_run_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "follow_up_tasks_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "church_memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follow_up_tasks_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follow_up_tasks_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follow_up_tasks_workflow_run_id_fkey"
            columns: ["workflow_run_id"]
            isOneToOne: false
            referencedRelation: "workflow_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      funds: {
        Row: {
          church_id: string
          created_at: string
          id: string
          is_active: boolean
          is_default: boolean
          name: string
          updated_at: string
        }
        Insert: {
          church_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "funds_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
      giving_statements: {
        Row: {
          church_id: string
          generated_at: string
          id: string
          pdf_url: string | null
          person_id: string
          year: number
        }
        Insert: {
          church_id: string
          generated_at?: string
          id?: string
          pdf_url?: string | null
          person_id: string
          year: number
        }
        Update: {
          church_id?: string
          generated_at?: string
          id?: string
          pdf_url?: string | null
          person_id?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "giving_statements_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "giving_statements_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      group_join_requests: {
        Row: {
          church_id: string
          created_at: string
          group_id: string
          id: string
          message: string | null
          person_id: string
          responded_at: string | null
          responded_by: string | null
          status: string
          updated_at: string
        }
        Insert: {
          church_id: string
          created_at?: string
          group_id: string
          id?: string
          message?: string | null
          person_id: string
          responded_at?: string | null
          responded_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          created_at?: string
          group_id?: string
          id?: string
          message?: string | null
          person_id?: string
          responded_at?: string | null
          responded_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_join_requests_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_join_requests_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_join_requests_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      group_meetings: {
        Row: {
          church_id: string
          created_at: string
          group_id: string
          held_at: string
          id: string
          notes: string | null
          prayer_requests: string | null
          updated_at: string
        }
        Insert: {
          church_id: string
          created_at?: string
          group_id: string
          held_at: string
          id?: string
          notes?: string | null
          prayer_requests?: string | null
          updated_at?: string
        }
        Update: {
          church_id?: string
          created_at?: string
          group_id?: string
          held_at?: string
          id?: string
          notes?: string | null
          prayer_requests?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_meetings_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_meetings_group_church_fkey"
            columns: ["group_id", "church_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id", "church_id"]
          },
        ]
      }
      group_members: {
        Row: {
          church_id: string
          created_at: string
          group_id: string
          id: string
          joined_at: string
          left_at: string | null
          person_id: string
          role: string
          updated_at: string
        }
        Insert: {
          church_id: string
          created_at?: string
          group_id: string
          id?: string
          joined_at?: string
          left_at?: string | null
          person_id: string
          role?: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          created_at?: string
          group_id?: string
          id?: string
          joined_at?: string
          left_at?: string | null
          person_id?: string
          role?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_members_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_members_group_church_fkey"
            columns: ["group_id", "church_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id", "church_id"]
          },
          {
            foreignKeyName: "group_members_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          archived_at: string | null
          capacity: number | null
          church_id: string
          created_at: string
          description: string | null
          id: string
          is_open: boolean
          leader_person_id: string | null
          location: string | null
          meeting_day: string | null
          meeting_time: string | null
          name: string
          parent_group_id: string | null
          type: string
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          capacity?: number | null
          church_id: string
          created_at?: string
          description?: string | null
          id?: string
          is_open?: boolean
          leader_person_id?: string | null
          location?: string | null
          meeting_day?: string | null
          meeting_time?: string | null
          name: string
          parent_group_id?: string | null
          type?: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          capacity?: number | null
          church_id?: string
          created_at?: string
          description?: string | null
          id?: string
          is_open?: boolean
          leader_person_id?: string | null
          location?: string | null
          meeting_day?: string | null
          meeting_time?: string | null
          name?: string
          parent_group_id?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "groups_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "groups_leader_person_id_fkey"
            columns: ["leader_person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "groups_parent_group_id_fkey"
            columns: ["parent_group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      households: {
        Row: {
          address: string | null
          church_id: string
          city: string | null
          created_at: string
          id: string
          name: string
          province: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          church_id: string
          city?: string | null
          created_at?: string
          id?: string
          name: string
          province?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          church_id?: string
          city?: string | null
          created_at?: string
          id?: string
          name?: string
          province?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "households_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
      member_invites: {
        Row: {
          church_id: string
          claimed_at: string | null
          claimed_by: string | null
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          person_id: string
          role: string
          token: string
          updated_at: string
        }
        Insert: {
          church_id: string
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          person_id: string
          role?: string
          token: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          person_id?: string
          role?: string
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_invites_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_invites_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      message_log: {
        Row: {
          body: string | null
          broadcast_id: string | null
          channel: string
          church_id: string
          cost_credits: number
          direction: string
          id: string
          person_id: string | null
          provider_ref: string | null
          sent_at: string
          status: string
          to_address: string
        }
        Insert: {
          body?: string | null
          broadcast_id?: string | null
          channel?: string
          church_id: string
          cost_credits?: number
          direction?: string
          id?: string
          person_id?: string | null
          provider_ref?: string | null
          sent_at?: string
          status: string
          to_address: string
        }
        Update: {
          body?: string | null
          broadcast_id?: string | null
          channel?: string
          church_id?: string
          cost_credits?: number
          direction?: string
          id?: string
          person_id?: string | null
          provider_ref?: string | null
          sent_at?: string
          status?: string
          to_address?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_log_broadcast_id_fkey"
            columns: ["broadcast_id"]
            isOneToOne: false
            referencedRelation: "broadcasts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_log_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_log_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      message_templates: {
        Row: {
          body: string
          channel: string
          church_id: string
          created_at: string
          id: string
          name: string
          subject: string | null
          updated_at: string
        }
        Insert: {
          body: string
          channel?: string
          church_id: string
          created_at?: string
          id?: string
          name: string
          subject?: string | null
          updated_at?: string
        }
        Update: {
          body?: string
          channel?: string
          church_id?: string
          created_at?: string
          id?: string
          name?: string
          subject?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_templates_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
      milestone_defs: {
        Row: {
          church_id: string
          created_at: string
          icon: string | null
          id: string
          key: string
          label: string
          updated_at: string
        }
        Insert: {
          church_id: string
          created_at?: string
          icon?: string | null
          id?: string
          key: string
          label: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          created_at?: string
          icon?: string | null
          id?: string
          key?: string
          label?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "milestone_defs_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
      notes: {
        Row: {
          author_user_id: string
          body: string
          category: string | null
          church_id: string
          created_at: string
          id: string
          person_id: string
          updated_at: string
          visibility: string
        }
        Insert: {
          author_user_id: string
          body: string
          category?: string | null
          church_id: string
          created_at?: string
          id?: string
          person_id: string
          updated_at?: string
          visibility?: string
        }
        Update: {
          author_user_id?: string
          body?: string
          category?: string | null
          church_id?: string
          created_at?: string
          id?: string
          person_id?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "notes_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notes_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          church_id: string
          created_at: string
          href: string | null
          id: string
          person_id: string
          read_at: string | null
          title: string
          type: string
        }
        Insert: {
          body?: string | null
          church_id: string
          created_at?: string
          href?: string | null
          id?: string
          person_id: string
          read_at?: string | null
          title: string
          type: string
        }
        Update: {
          body?: string | null
          church_id?: string
          created_at?: string
          href?: string | null
          id?: string
          person_id?: string
          read_at?: string | null
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      pathway_stages: {
        Row: {
          church_id: string
          created_at: string
          criteria: Json
          id: string
          name: string
          pathway_id: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          church_id: string
          created_at?: string
          criteria?: Json
          id?: string
          name: string
          pathway_id: string
          sort_order: number
          updated_at?: string
        }
        Update: {
          church_id?: string
          created_at?: string
          criteria?: Json
          id?: string
          name?: string
          pathway_id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pathway_stages_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pathway_stages_pathway_id_fkey"
            columns: ["pathway_id"]
            isOneToOne: false
            referencedRelation: "pathways"
            referencedColumns: ["id"]
          },
        ]
      }
      pathways: {
        Row: {
          church_id: string
          created_at: string
          description: string | null
          id: string
          is_default: boolean
          name: string
          updated_at: string
        }
        Insert: {
          church_id: string
          created_at?: string
          description?: string | null
          id?: string
          is_default?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          created_at?: string
          description?: string | null
          id?: string
          is_default?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pathways_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
      people: {
        Row: {
          archived_at: string | null
          birthdate: string | null
          church_id: string
          created_at: string
          custom_fields: Json
          directory_visible: boolean
          email: string | null
          first_name: string
          first_visit_date: string | null
          gender: string | null
          household_id: string | null
          household_role: string | null
          id: string
          joined_date: string | null
          last_name: string
          marital_status: string | null
          member_status: string
          nickname: string | null
          occupation: string | null
          phone: string | null
          photo_url: string | null
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          birthdate?: string | null
          church_id: string
          created_at?: string
          custom_fields?: Json
          directory_visible?: boolean
          email?: string | null
          first_name: string
          first_visit_date?: string | null
          gender?: string | null
          household_id?: string | null
          household_role?: string | null
          id?: string
          joined_date?: string | null
          last_name: string
          marital_status?: string | null
          member_status?: string
          nickname?: string | null
          occupation?: string | null
          phone?: string | null
          photo_url?: string | null
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          birthdate?: string | null
          church_id?: string
          created_at?: string
          custom_fields?: Json
          directory_visible?: boolean
          email?: string | null
          first_name?: string
          first_visit_date?: string | null
          gender?: string | null
          household_id?: string | null
          household_role?: string | null
          id?: string
          joined_date?: string | null
          last_name?: string
          marital_status?: string | null
          member_status?: string
          nickname?: string | null
          occupation?: string | null
          phone?: string | null
          photo_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "people_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "people_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      person_milestones: {
        Row: {
          achieved_on: string
          church_id: string
          created_at: string
          id: string
          milestone_def_id: string
          notes: string | null
          person_id: string
          recorded_by: string | null
          updated_at: string
        }
        Insert: {
          achieved_on?: string
          church_id: string
          created_at?: string
          id?: string
          milestone_def_id: string
          notes?: string | null
          person_id: string
          recorded_by?: string | null
          updated_at?: string
        }
        Update: {
          achieved_on?: string
          church_id?: string
          created_at?: string
          id?: string
          milestone_def_id?: string
          notes?: string | null
          person_id?: string
          recorded_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "person_milestones_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_milestones_milestone_def_id_fkey"
            columns: ["milestone_def_id"]
            isOneToOne: false
            referencedRelation: "milestone_defs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_milestones_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      person_pathway_progress: {
        Row: {
          church_id: string
          created_at: string
          current_stage_id: string | null
          entered_stage_at: string
          id: string
          pathway_id: string
          person_id: string
          updated_at: string
        }
        Insert: {
          church_id: string
          created_at?: string
          current_stage_id?: string | null
          entered_stage_at?: string
          id?: string
          pathway_id: string
          person_id: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          created_at?: string
          current_stage_id?: string | null
          entered_stage_at?: string
          id?: string
          pathway_id?: string
          person_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "person_pathway_progress_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_pathway_progress_current_stage_id_fkey"
            columns: ["current_stage_id"]
            isOneToOne: false
            referencedRelation: "pathway_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_pathway_progress_pathway_id_fkey"
            columns: ["pathway_id"]
            isOneToOne: false
            referencedRelation: "pathways"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_pathway_progress_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      person_tags: {
        Row: {
          church_id: string
          created_at: string
          person_id: string
          tag_id: string
        }
        Insert: {
          church_id: string
          created_at?: string
          person_id: string
          tag_id: string
        }
        Update: {
          church_id?: string
          created_at?: string
          person_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "person_tags_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_tags_person_church_fkey"
            columns: ["person_id", "church_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id", "church_id"]
          },
          {
            foreignKeyName: "person_tags_tag_church_fkey"
            columns: ["tag_id", "church_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id", "church_id"]
          },
        ]
      }
      platform_invoices: {
        Row: {
          amount_cents: number
          church_id: string
          created_at: string
          id: string
          paid_at: string | null
          provider_ref: string | null
          status: string
          updated_at: string
        }
        Insert: {
          amount_cents: number
          church_id: string
          created_at?: string
          id?: string
          paid_at?: string | null
          provider_ref?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          church_id?: string
          created_at?: string
          id?: string
          paid_at?: string | null
          provider_ref?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_invoices_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
      pledge_campaigns: {
        Row: {
          church_id: string
          created_at: string
          ends_on: string
          fund_id: string | null
          goal_cents: number
          id: string
          name: string
          starts_on: string
          updated_at: string
        }
        Insert: {
          church_id: string
          created_at?: string
          ends_on: string
          fund_id?: string | null
          goal_cents: number
          id?: string
          name: string
          starts_on: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          created_at?: string
          ends_on?: string
          fund_id?: string | null
          goal_cents?: number
          id?: string
          name?: string
          starts_on?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pledge_campaigns_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pledge_campaigns_fund_id_fkey"
            columns: ["fund_id"]
            isOneToOne: false
            referencedRelation: "funds"
            referencedColumns: ["id"]
          },
        ]
      }
      pledges: {
        Row: {
          amount_cents: number
          campaign_id: string
          church_id: string
          created_at: string
          id: string
          person_id: string
          updated_at: string
        }
        Insert: {
          amount_cents: number
          campaign_id: string
          church_id: string
          created_at?: string
          id?: string
          person_id: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          campaign_id?: string
          church_id?: string
          created_at?: string
          id?: string
          person_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pledges_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "pledge_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pledges_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pledges_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      prayer_reactions: {
        Row: {
          church_id: string
          created_at: string
          id: string
          person_id: string
          prayer_id: string
        }
        Insert: {
          church_id: string
          created_at?: string
          id?: string
          person_id: string
          prayer_id: string
        }
        Update: {
          church_id?: string
          created_at?: string
          id?: string
          person_id?: string
          prayer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prayer_reactions_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prayer_reactions_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prayer_reactions_prayer_id_fkey"
            columns: ["prayer_id"]
            isOneToOne: false
            referencedRelation: "prayer_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      prayer_requests: {
        Row: {
          body: string
          church_id: string
          created_at: string
          id: string
          is_anonymous: boolean
          person_id: string
          pray_count: number
          status: string
          updated_at: string
          visibility: string
        }
        Insert: {
          body: string
          church_id: string
          created_at?: string
          id?: string
          is_anonymous?: boolean
          person_id: string
          pray_count?: number
          status?: string
          updated_at?: string
          visibility?: string
        }
        Update: {
          body?: string
          church_id?: string
          created_at?: string
          id?: string
          is_anonymous?: boolean
          person_id?: string
          pray_count?: number
          status?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "prayer_requests_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prayer_requests_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      recurring_gifts: {
        Row: {
          amount_cents: number
          church_id: string
          created_at: string
          fund_id: string
          id: string
          interval: string
          next_charge_at: string | null
          person_id: string
          provider_subscription_ref: string | null
          status: string
          updated_at: string
        }
        Insert: {
          amount_cents: number
          church_id: string
          created_at?: string
          fund_id: string
          id?: string
          interval: string
          next_charge_at?: string | null
          person_id: string
          provider_subscription_ref?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          church_id?: string
          created_at?: string
          fund_id?: string
          id?: string
          interval?: string
          next_charge_at?: string | null
          person_id?: string
          provider_subscription_ref?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurring_gifts_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_gifts_fund_id_fkey"
            columns: ["fund_id"]
            isOneToOne: false
            referencedRelation: "funds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_gifts_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      sermon_progress: {
        Row: {
          church_id: string
          completed: boolean
          id: string
          person_id: string
          position_seconds: number
          sermon_id: string
          updated_at: string
        }
        Insert: {
          church_id: string
          completed?: boolean
          id?: string
          person_id: string
          position_seconds?: number
          sermon_id: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          completed?: boolean
          id?: string
          person_id?: string
          position_seconds?: number
          sermon_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sermon_progress_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sermon_progress_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sermon_progress_sermon_id_fkey"
            columns: ["sermon_id"]
            isOneToOne: false
            referencedRelation: "sermons"
            referencedColumns: ["id"]
          },
        ]
      }
      sermons: {
        Row: {
          audio_url: string | null
          church_id: string
          created_at: string
          description: string | null
          id: string
          passage: string | null
          preached_on: string
          series: string | null
          speaker: string | null
          title: string
          updated_at: string
          video_url: string | null
        }
        Insert: {
          audio_url?: string | null
          church_id: string
          created_at?: string
          description?: string | null
          id?: string
          passage?: string | null
          preached_on?: string
          series?: string | null
          speaker?: string | null
          title: string
          updated_at?: string
          video_url?: string | null
        }
        Update: {
          audio_url?: string | null
          church_id?: string
          created_at?: string
          description?: string | null
          id?: string
          passage?: string | null
          preached_on?: string
          series?: string | null
          speaker?: string | null
          title?: string
          updated_at?: string
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sermons_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
      service_plan_items: {
        Row: {
          church_id: string
          created_at: string
          duration_seconds: number | null
          id: string
          notes: string | null
          service_id: string
          song_id: string | null
          sort_order: number
          title: string
          type: string
          updated_at: string
        }
        Insert: {
          church_id: string
          created_at?: string
          duration_seconds?: number | null
          id?: string
          notes?: string | null
          service_id: string
          song_id?: string | null
          sort_order: number
          title: string
          type?: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          created_at?: string
          duration_seconds?: number | null
          id?: string
          notes?: string | null
          service_id?: string
          song_id?: string | null
          sort_order?: number
          title?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_plan_items_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_plan_items_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_plan_items_song_id_fkey"
            columns: ["song_id"]
            isOneToOne: false
            referencedRelation: "songs"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          church_id: string
          created_at: string
          id: string
          notes: string | null
          series: string | null
          service_date: string
          service_time: string | null
          title: string
          updated_at: string
        }
        Insert: {
          church_id: string
          created_at?: string
          id?: string
          notes?: string | null
          series?: string | null
          service_date: string
          service_time?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          series?: string | null
          service_date?: string
          service_time?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "services_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
      sms_credit_ledger: {
        Row: {
          balance_after: number
          church_id: string
          created_at: string
          delta: number
          id: string
          reason: string
          ref: string | null
        }
        Insert: {
          balance_after: number
          church_id: string
          created_at?: string
          delta: number
          id?: string
          reason: string
          ref?: string | null
        }
        Update: {
          balance_after?: number
          church_id?: string
          created_at?: string
          delta?: number
          id?: string
          reason?: string
          ref?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sms_credit_ledger_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
      songs: {
        Row: {
          artist: string | null
          attachments: Json
          bpm: number | null
          ccli_number: string | null
          church_id: string
          created_at: string
          default_key: string | null
          id: string
          lyrics: string | null
          title: string
          updated_at: string
        }
        Insert: {
          artist?: string | null
          attachments?: Json
          bpm?: number | null
          ccli_number?: string | null
          church_id: string
          created_at?: string
          default_key?: string | null
          id?: string
          lyrics?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          artist?: string | null
          attachments?: Json
          bpm?: number | null
          ccli_number?: string | null
          church_id?: string
          created_at?: string
          default_key?: string | null
          id?: string
          lyrics?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "songs_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          amount_cents: number
          church_id: string
          created_at: string
          current_period_end: string | null
          id: string
          plan: string
          provider: string
          provider_ref: string | null
          status: string
          updated_at: string
        }
        Insert: {
          amount_cents: number
          church_id: string
          created_at?: string
          current_period_end?: string | null
          id?: string
          plan: string
          provider?: string
          provider_ref?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          church_id?: string
          created_at?: string
          current_period_end?: string | null
          id?: string
          plan?: string
          provider?: string
          provider_ref?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
      tags: {
        Row: {
          church_id: string
          color: string | null
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          church_id: string
          color?: string | null
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          color?: string | null
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tags_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
      team_positions: {
        Row: {
          church_id: string
          created_at: string
          id: string
          name: string
          team_id: string
          updated_at: string
        }
        Insert: {
          church_id: string
          created_at?: string
          id?: string
          name: string
          team_id: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          created_at?: string
          id?: string
          name?: string
          team_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_positions_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_positions_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          church_id: string
          created_at: string
          id: string
          ministry_area: string | null
          name: string
          updated_at: string
        }
        Insert: {
          church_id: string
          created_at?: string
          id?: string
          ministry_area?: string | null
          name: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          created_at?: string
          id?: string
          ministry_area?: string | null
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teams_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
      volunteer_assignments: {
        Row: {
          church_id: string
          created_at: string
          event_id: string | null
          id: string
          person_id: string
          position_id: string | null
          reminder_sent_at: string | null
          respond_token: string
          responded_at: string | null
          serve_on: string | null
          service_id: string | null
          status: string
          team_id: string
          updated_at: string
        }
        Insert: {
          church_id: string
          created_at?: string
          event_id?: string | null
          id?: string
          person_id: string
          position_id?: string | null
          reminder_sent_at?: string | null
          respond_token?: string
          responded_at?: string | null
          serve_on?: string | null
          service_id?: string | null
          status?: string
          team_id: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          created_at?: string
          event_id?: string | null
          id?: string
          person_id?: string
          position_id?: string | null
          reminder_sent_at?: string | null
          respond_token?: string
          responded_at?: string | null
          serve_on?: string | null
          service_id?: string | null
          status?: string
          team_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "volunteer_assignments_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "volunteer_assignments_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "volunteer_assignments_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "volunteer_assignments_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "team_positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "volunteer_assignments_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "volunteer_assignments_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_runs: {
        Row: {
          church_id: string
          created_at: string
          current_step: number
          id: string
          next_run_at: string
          person_id: string
          status: string
          updated_at: string
          workflow_id: string
        }
        Insert: {
          church_id: string
          created_at?: string
          current_step?: number
          id?: string
          next_run_at?: string
          person_id: string
          status?: string
          updated_at?: string
          workflow_id: string
        }
        Update: {
          church_id?: string
          created_at?: string
          current_step?: number
          id?: string
          next_run_at?: string
          person_id?: string
          status?: string
          updated_at?: string
          workflow_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_runs_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workflow_runs_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workflow_runs_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "workflows"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_steps: {
        Row: {
          action_config: Json
          action_type: string
          church_id: string
          created_at: string
          id: string
          sort_order: number
          updated_at: string
          wait_days: number
          workflow_id: string
        }
        Insert: {
          action_config?: Json
          action_type: string
          church_id: string
          created_at?: string
          id?: string
          sort_order: number
          updated_at?: string
          wait_days?: number
          workflow_id: string
        }
        Update: {
          action_config?: Json
          action_type?: string
          church_id?: string
          created_at?: string
          id?: string
          sort_order?: number
          updated_at?: string
          wait_days?: number
          workflow_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_steps_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workflow_steps_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "workflows"
            referencedColumns: ["id"]
          },
        ]
      }
      workflows: {
        Row: {
          church_id: string
          conditions: Json
          created_at: string
          id: string
          is_active: boolean
          name: string
          trigger_config: Json
          trigger_type: string
          updated_at: string
        }
        Insert: {
          church_id: string
          conditions?: Json
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          trigger_config?: Json
          trigger_type: string
          updated_at?: string
        }
        Update: {
          church_id?: string
          conditions?: Json
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          trigger_config?: Json
          trigger_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflows_church_id_fkey"
            columns: ["church_id"]
            isOneToOne: false
            referencedRelation: "churches"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      cancel_rsvp: { Args: { p_event_id: string }; Returns: undefined }
      checkin_person: {
        Args: {
          p_client_uuid: string
          p_guardian_person_id?: string
          p_person_id: string
          p_session_id: string
          p_station?: string
        }
        Returns: {
          already: boolean
          checkin_id: string
          security_code: string
        }[]
      }
      claim_invite: { Args: { p_token: string }; Returns: string }
      create_church: {
        Args: {
          p_city?: string
          p_name: string
          p_province?: string
          p_slug: string
        }
        Returns: string
      }
      current_church_id: { Args: never; Returns: string }
      current_church_role: { Args: never; Returns: string }
      custom_access_token_hook: { Args: { event: Json }; Returns: Json }
      discipleship_descendants: {
        Args: { p_person_id: string }
        Returns: {
          depth: number
          discipler_id: string
          person_id: string
        }[]
      }
      enqueue_workflow_runs: {
        Args: {
          p_church_id: string
          p_match_field?: string
          p_match_key?: string
          p_person_id: string
          p_trigger_type: string
        }
        Returns: undefined
      }
      get_assignment_by_token: {
        Args: { p_token: string }
        Returns: {
          church_name: string
          event_starts_at: string
          event_title: string
          id: string
          person_first_name: string
          position_name: string
          serve_on: string
          status: string
          team_name: string
        }[]
      }
      get_invite_info: {
        Args: { p_token: string }
        Returns: {
          church_name: string
          expires_at: string
          first_name: string
        }[]
      }
      get_member_directory: {
        Args: never
        Returns: {
          email: string
          first_name: string
          last_name: string
          nickname: string
          person_id: string
          phone: string
        }[]
      }
      get_open_groups: {
        Args: never
        Returns: {
          capacity: number
          description: string
          id: string
          location: string
          meeting_day: string
          meeting_time: string
          member_count: number
          my_status: string
          name: string
          type: string
        }[]
      }
      get_public_church: {
        Args: { p_slug: string }
        Returns: {
          address: string
          city: string
          logo_url: string
          name: string
          province: string
          slug: string
        }[]
      }
      get_public_church_settings: { Args: { p_slug: string }; Returns: Json }
      get_public_events: {
        Args: { p_slug: string }
        Returns: {
          capacity: number
          confirmed_count: number
          description: string
          ends_at: string
          id: string
          location: string
          price_cents: number
          registration_open: boolean
          starts_at: string
          title: string
        }[]
      }
      get_public_funds: {
        Args: { p_slug: string }
        Returns: {
          id: string
          is_default: boolean
          name: string
        }[]
      }
      get_public_sermons: {
        Args: { p_slug: string }
        Returns: {
          description: string
          id: string
          passage: string
          preached_on: string
          series: string
          speaker: string
          title: string
          video_url: string
        }[]
      }
      is_church_admin: { Args: never; Returns: boolean }
      is_church_staff: { Args: never; Returns: boolean }
      is_church_volunteer: { Args: never; Returns: boolean }
      leads_group: { Args: { p_group_id: string }; Returns: boolean }
      leads_meeting: { Args: { p_meeting_id: string }; Returns: boolean }
      my_person_id: { Args: never; Returns: string }
      register_for_event: {
        Args: {
          p_email?: string
          p_event_id: string
          p_name: string
          p_phone?: string
          p_quantity?: number
        }
        Returns: string
      }
      request_group_join: {
        Args: { p_group_id: string; p_message?: string }
        Returns: string
      }
      respond_group_join: {
        Args: { p_approve: boolean; p_request_id: string }
        Returns: undefined
      }
      respond_to_assignment: {
        Args: { p_accept: boolean; p_token: string }
        Returns: undefined
      }
      rsvp_to_event: { Args: { p_event_id: string }; Returns: string }
      search_checkin_people: {
        Args: { p_query: string }
        Returns: {
          birthdate: string
          first_name: string
          id: string
          last_name: string
          member_status: string
        }[]
      }
      seed_church_defaults: {
        Args: { p_church_id: string }
        Returns: undefined
      }
      set_active_church: { Args: { p_church_id: string }; Returns: undefined }
      show_limit: { Args: never; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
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
