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
      chats: {
        Row: {
          created_at: string
          description: string
          folder: string | null
          id: string
          messages: NonNullable<Json>
          model: string
          pinned: boolean
          provider: string
          updated_at: string
          url_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          folder?: string | null
          id: string
          messages?: NonNullable<Json>
          model?: string
          pinned?: boolean
          provider?: string
          updated_at?: string
          url_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string
          folder?: string | null
          id?: string
          messages?: NonNullable<Json>
          model?: string
          pinned?: boolean
          provider?: string
          updated_at?: string
          url_id?: string
          user_id?: string
        }
        Relationships: []
      }
      cloud_files: {
        Row: {
          app_user_id: string | null
          created_at: string
          id: string
          mime_type: string
          owner_id: string
          path: string
          project_id: string
          size_bytes: number
        }
        ComputedFields: never
        Insert: {
          app_user_id?: string | null
          created_at?: string
          id?: string
          mime_type?: string
          owner_id: string
          path: string
          project_id: string
          size_bytes?: number
        }
        Update: {
          app_user_id?: string | null
          created_at?: string
          id?: string
          mime_type?: string
          owner_id?: string
          path?: string
          project_id?: string
          size_bytes?: number
        }
        Relationships: [
          {
            foreignKeyName: "cloud_files_app_user_id_fkey"
            columns: ["app_user_id"]
            isOneToOne: false
            referencedRelation: "cloud_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cloud_files_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "cloud_projects"
            referencedColumns: ["project_id"]
          },
        ]
      }
      cloud_projects: {
        Row: {
          api_key: string
          backend: string
          created_at: string
          owner_id: string
          project_id: string
          supabase_key: string | null
          supabase_organization_slug: string | null
          supabase_project_name: string | null
          supabase_project_ref: string | null
          supabase_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          api_key: string
          backend?: string
          created_at?: string
          owner_id: string
          project_id: string
          supabase_key?: string | null
          supabase_organization_slug?: string | null
          supabase_project_name?: string | null
          supabase_project_ref?: string | null
          supabase_url?: string | null
          updated_at?: string
        }
        Update: {
          api_key?: string
          backend?: string
          created_at?: string
          owner_id?: string
          project_id?: string
          supabase_key?: string | null
          supabase_organization_slug?: string | null
          supabase_project_name?: string | null
          supabase_project_ref?: string | null
          supabase_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cloud_projects_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: true
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      cloud_rows: {
        Row: {
          app_user_id: string | null
          created_at: string
          data: NonNullable<Json>
          id: string
          owner_id: string
          project_id: string
          table_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          app_user_id?: string | null
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          owner_id: string
          project_id: string
          table_name: string
          updated_at?: string
        }
        Update: {
          app_user_id?: string | null
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          owner_id?: string
          project_id?: string
          table_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cloud_rows_app_user_id_fkey"
            columns: ["app_user_id"]
            isOneToOne: false
            referencedRelation: "cloud_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cloud_rows_project_id_table_name_fkey"
            columns: ["project_id", "table_name"]
            isOneToOne: false
            referencedRelation: "cloud_tables"
            referencedColumns: ["project_id", "name"]
          },
        ]
      }
      cloud_tables: {
        Row: {
          columns: NonNullable<Json>
          created_at: string
          id: string
          name: string
          owner_id: string
          project_id: string
          read_access: string
          updated_at: string
          write_access: string
        }
        ComputedFields: never
        Insert: {
          columns?: NonNullable<Json>
          created_at?: string
          id?: string
          name: string
          owner_id: string
          project_id: string
          read_access?: string
          updated_at?: string
          write_access?: string
        }
        Update: {
          columns?: NonNullable<Json>
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
          project_id?: string
          read_access?: string
          updated_at?: string
          write_access?: string
        }
        Relationships: [
          {
            foreignKeyName: "cloud_tables_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "cloud_projects"
            referencedColumns: ["project_id"]
          },
        ]
      }
      cloud_users: {
        Row: {
          created_at: string
          email: string
          id: string
          owner_id: string
          password_hash: string
          project_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          owner_id: string
          password_hash: string
          project_id: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          owner_id?: string
          password_hash?: string
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cloud_users_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "cloud_projects"
            referencedColumns: ["project_id"]
          },
        ]
      }
      community_comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          post_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          post_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      community_likes: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      community_posts: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          kind: string
          media_path: string | null
          media_type: string | null
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body?: string
          created_at?: string
          id?: string
          kind: string
          media_path?: string | null
          media_type?: string | null
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          kind?: string
          media_path?: string | null
          media_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "community_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_conversations: {
        Row: {
          created_at: string
          id: string
          last_message_at: string
          user_a: string
          user_b: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_message_at?: string
          user_a: string
          user_b: string
        }
        Update: {
          created_at?: string
          id?: string
          last_message_at?: string
          user_a?: string
          user_b?: string
        }
        Relationships: [
          {
            foreignKeyName: "dm_conversations_user_a_fkey"
            columns: ["user_a"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_conversations_user_b_fkey"
            columns: ["user_b"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          id: string
          read_at: string | null
          recipient_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          conversation_id: string
          created_at?: string
          id?: string
          read_at?: string | null
          recipient_id: string
          sender_id: string
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          id?: string
          read_at?: string | null
          recipient_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dm_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "dm_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_messages_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      github_connections: {
        Row: {
          avatar_url: string
          created_at: string
          login: string
          token_ciphertext: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string
          created_at?: string
          login?: string
          token_ciphertext: string
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string
          created_at?: string
          login?: string
          token_ciphertext?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      legacy_user_imports: {
        Row: {
          bio: string
          claimed_at: string | null
          claimed_by: string | null
          created_at: string
          display_name: string
          email: string
          id: string
          is_admin: boolean
          legacy_uid: string
          photo_url: string
          username: string
        }
        ComputedFields: never
        Insert: {
          bio?: string
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          display_name?: string
          email: string
          id?: string
          is_admin?: boolean
          legacy_uid: string
          photo_url?: string
          username?: string
        }
        Update: {
          bio?: string
          claimed_at?: string | null
          claimed_by?: string | null
          created_at?: string
          display_name?: string
          email?: string
          id?: string
          is_admin?: boolean
          legacy_uid?: string
          photo_url?: string
          username?: string
        }
        Relationships: []
      }
      native_builds: {
        Row: {
          artifacts: NonNullable<Json>
          commit_sha: string
          created_at: string
          failure_log: string
          id: string
          owner_id: string
          platform: string
          project_id: string
          repo: string
          run_id: number | null
          run_url: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          artifacts?: NonNullable<Json>
          commit_sha: string
          created_at?: string
          failure_log?: string
          id?: string
          owner_id: string
          platform: string
          project_id: string
          repo: string
          run_id?: number | null
          run_url?: string
          status?: string
          updated_at?: string
        }
        Update: {
          artifacts?: NonNullable<Json>
          commit_sha?: string
          created_at?: string
          failure_log?: string
          id?: string
          owner_id?: string
          platform?: string
          project_id?: string
          repo?: string
          run_id?: number | null
          run_url?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "native_builds_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          confirmed_at: string | null
          created_at: string
          id: string
          lamports: number
          plan: string
          reference: string
          signature: string | null
          status: string
          user_id: string
          wallet: string
        }
        ComputedFields: never
        Insert: {
          confirmed_at?: string | null
          created_at?: string
          id?: string
          lamports: number
          plan: string
          reference: string
          signature?: string | null
          status?: string
          user_id: string
          wallet: string
        }
        Update: {
          confirmed_at?: string | null
          created_at?: string
          id?: string
          lamports?: number
          plan?: string
          reference?: string
          signature?: string | null
          status?: string
          user_id?: string
          wallet?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          bio: string
          cover_url: string
          created_at: string
          display_name: string
          email: string
          github_username: string
          id: string
          job_title: string
          legacy_uid: string | null
          location: string
          photo_url: string
          skills_tags: string[]
          updated_at: string
          username: string
          website: string
        }
        ComputedFields: never
        Insert: {
          bio?: string
          cover_url?: string
          created_at?: string
          display_name?: string
          email?: string
          github_username?: string
          id: string
          job_title?: string
          legacy_uid?: string | null
          location?: string
          photo_url?: string
          skills_tags?: string[]
          updated_at?: string
          username?: string
          website?: string
        }
        Update: {
          bio?: string
          cover_url?: string
          created_at?: string
          display_name?: string
          email?: string
          github_username?: string
          id?: string
          job_title?: string
          legacy_uid?: string | null
          location?: string
          photo_url?: string
          skills_tags?: string[]
          updated_at?: string
          username?: string
          website?: string
        }
        Relationships: []
      }
      project_checkpoints: {
        Row: {
          created_at: string
          file_count: number
          files: NonNullable<Json>
          id: string
          label: string
          owner_id: string
          project_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_count?: number
          files?: NonNullable<Json>
          id?: string
          label?: string
          owner_id: string
          project_id: string
        }
        Update: {
          created_at?: string
          file_count?: number
          files?: NonNullable<Json>
          id?: string
          label?: string
          owner_id?: string
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_checkpoints_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_files: {
        Row: {
          content: string
          id: string
          mime_type: string
          owner_id: string
          project_id: string
          relative_path: string
          size_bytes: number
          storage_location: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          id: string
          mime_type?: string
          owner_id: string
          project_id: string
          relative_path: string
          size_bytes?: number
          storage_location?: string
          updated_at?: string
        }
        Update: {
          content?: string
          id?: string
          mime_type?: string
          owner_id?: string
          project_id?: string
          relative_path?: string
          size_bytes?: number
          storage_location?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_files_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_secrets: {
        Row: {
          encrypted_value: string
          name: string
          owner_id: string
          project_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          encrypted_value: string
          name: string
          owner_id: string
          project_id: string
          updated_at?: string
        }
        Update: {
          encrypted_value?: string
          name?: string
          owner_id?: string
          project_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_secrets_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          created_at: string
          description: string
          id: string
          last_active_at: string
          last_stopped_at: string | null
          migration_status: string
          name: string
          owner_id: string
          published_at: string | null
          sandbox_id: string | null
          sandbox_status: string
          storage_backend: string
          total_bytes: number
          total_files: number
          updated_at: string
          visibility: string
          volume_id: string | null
          volume_name: string
          volume_subpath: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id: string
          last_active_at?: string
          last_stopped_at?: string | null
          migration_status?: string
          name?: string
          owner_id: string
          published_at?: string | null
          sandbox_id?: string | null
          sandbox_status?: string
          storage_backend?: string
          total_bytes?: number
          total_files?: number
          updated_at?: string
          visibility?: string
          volume_id?: string | null
          volume_name?: string
          volume_subpath?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          last_active_at?: string
          last_stopped_at?: string | null
          migration_status?: string
          name?: string
          owner_id?: string
          published_at?: string | null
          sandbox_id?: string | null
          sandbox_status?: string
          storage_backend?: string
          total_bytes?: number
          total_files?: number
          updated_at?: string
          visibility?: string
          volume_id?: string | null
          volume_name?: string
          volume_subpath?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          created_at: string
          expires_at: string | null
          plan: string
          source: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          plan: string
          source?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          plan?: string
          source?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      supabase_oauth_connections: {
        Row: {
          access_token_ciphertext: string
          created_at: string
          expires_at: string
          refresh_token_ciphertext: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token_ciphertext: string
          created_at?: string
          expires_at: string
          refresh_token_ciphertext: string
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token_ciphertext?: string
          created_at?: string
          expires_at?: string
          refresh_token_ciphertext?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      supabase_oauth_states: {
        Row: {
          code_verifier_ciphertext: string
          created_at: string
          expires_at: string
          project_id: string
          redirect_uri: string
          state_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code_verifier_ciphertext: string
          created_at?: string
          expires_at: string
          project_id: string
          redirect_uri: string
          state_hash: string
          user_id: string
        }
        Update: {
          code_verifier_ciphertext?: string
          created_at?: string
          expires_at?: string
          project_id?: string
          redirect_uri?: string
          state_hash?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supabase_oauth_states_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      usage_daily: {
        Row: {
          count: number
          day: string
          kind: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          count?: number
          day: string
          kind: string
          user_id: string
        }
        Update: {
          count?: number
          day?: string
          kind?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_skills: {
        Row: {
          created_at: string
          description: string
          enabled: boolean
          id: string
          instructions: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          enabled?: boolean
          id?: string
          instructions?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string
          enabled?: boolean
          id?: string
          instructions?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      workspace_sessions: {
        Row: {
          created_at: string
          ended_at: string | null
          id: string
          last_heartbeat_at: string
          owner_id: string
          project_id: string
          sandbox_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ended_at?: string | null
          id: string
          last_heartbeat_at?: string
          owner_id: string
          project_id: string
          sandbox_id?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          ended_at?: string | null
          id?: string
          last_heartbeat_at?: string
          owner_id?: string
          project_id?: string
          sandbox_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_sessions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      consume_usage: {
        Args: { _kind: string; _limit: number; _user: string }
        Returns: boolean
      }
      get_public_profile: {
        Args: { p_username: string }
        Returns: {
          bio: string
          cover_url: string
          created_at: string
          display_name: string
          github_username: string
          id: string
          job_title: string
          location: string
          photo_url: string
          public_projects: number
          skills_tags: string[]
          username: string
          website: string
        }[]
      }
      get_public_project: {
        Args: { p_project_id: string }
        Returns: {
          description: string
          id: string
          name: string
          owner_display_name: string
          owner_id: string
          owner_photo_url: string
          owner_username: string
          published_at: string
          total_bytes: number
          total_files: number
          updated_at: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      list_community_comments: {
        Args: { p_post_id: string }
        Returns: {
          author_display_name: string
          author_id: string
          author_photo_url: string
          author_username: string
          body: string
          created_at: string
          id: string
          post_id: string
        }[]
      }
      list_community_posts: {
        Args: { p_kind?: string; p_limit?: number; p_post_id?: string }
        Returns: {
          author_display_name: string
          author_id: string
          author_photo_url: string
          author_username: string
          body: string
          comment_count: number
          created_at: string
          id: string
          kind: string
          like_count: number
          media_path: string
          media_type: string
        }[]
      }
      list_dm_conversations: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          last_body: string
          last_message_at: string
          last_sender_id: string
          other_display_name: string
          other_id: string
          other_job_title: string
          other_photo_url: string
          other_username: string
          unread_count: number
        }[]
      }
      list_public_project_files: {
        Args: { p_project_id: string }
        Returns: {
          content: string
          mime_type: string
          relative_path: string
          size_bytes: number
        }[]
      }
      list_public_projects: {
        Args: { p_owner_id: string }
        Returns: {
          description: string
          id: string
          name: string
          published_at: string
          total_bytes: number
          total_files: number
          updated_at: string
        }[]
      }
      release_usage: {
        Args: { _kind: string; _user: string }
        Returns: undefined
      }
      search_public_profiles: {
        Args: { p_limit?: number; p_query?: string }
        Returns: {
          bio: string
          cover_url: string
          created_at: string
          display_name: string
          github_username: string
          id: string
          job_title: string
          location: string
          photo_url: string
          public_projects: number
          skills_tags: string[]
          username: string
          website: string
        }[]
      }
      start_dm_conversation: { Args: { p_other: string }; Returns: string }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
    Enums: {
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
