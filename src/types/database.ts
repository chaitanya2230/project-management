import type { ProjectStatus, TaskPriority, TaskStatus, WorkspaceRole } from "@/types/domain";

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type InviteRole = Exclude<WorkspaceRole, "owner">;

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string;
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name: string;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          display_name?: string;
          avatar_url?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      workspaces: {
        Row: {
          id: string;
          name: string;
          slug: string;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          slug?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      workspace_members: {
        Row: {
          workspace_id: string;
          user_id: string;
          role: WorkspaceRole;
          joined_at: string;
        };
        Insert: {
          workspace_id: string;
          user_id: string;
          role: WorkspaceRole;
          joined_at?: string;
        };
        Update: {
          role?: WorkspaceRole;
        };
        Relationships: [
          {
            foreignKeyName: "workspace_members_workspace_id_fkey";
            columns: ["workspace_id"];
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workspace_members_user_id_fkey";
            columns: ["user_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      workspace_invites: {
        Row: {
          id: string;
          workspace_id: string;
          token_hash: string;
          role: InviteRole;
          created_by: string | null;
          created_at: string;
          expires_at: string;
          max_uses: number;
          use_count: number;
          revoked_at: string | null;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          token_hash: string;
          role: InviteRole;
          created_by: string | null;
          max_uses?: number;
          use_count?: number;
          revoked_at?: string | null;
        };
        Update: {
          revoked_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "workspace_invites_workspace_id_fkey";
            columns: ["workspace_id"];
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      projects: {
        Row: {
          id: string;
          workspace_id: string;
          name: string;
          description: string | null;
          status: ProjectStatus;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          name: string;
          description?: string | null;
          created_by: string | null;
        };
        Update: {
          name?: string;
          description?: string | null;
          status?: ProjectStatus;
        };
        Relationships: [
          {
            foreignKeyName: "projects_workspace_id_fkey";
            columns: ["workspace_id"];
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_created_by_fkey";
            columns: ["created_by"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      tasks: {
        Row: {
          id: string;
          workspace_id: string;
          project_id: string;
          title: string;
          description: string | null;
          status: TaskStatus;
          priority: TaskPriority;
          position: number;
          assignee_id: string | null;
          due_date: string | null;
          parent_task_id?: string | null;
          milestone_id?: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          project_id: string;
          title: string;
          description?: string | null;
          status?: TaskStatus;
          priority?: TaskPriority;
          position?: number;
          assignee_id?: string | null;
          due_date?: string | null;
          created_by: string | null;
        };
        Update: {
          title?: string;
          description?: string | null;
          status?: TaskStatus;
          priority?: TaskPriority;
          position?: number;
          assignee_id?: string | null;
          due_date?: string | null;
          parent_task_id?: string | null;
          milestone_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "tasks_workspace_id_fkey";
            columns: ["workspace_id"];
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_project_workspace_fkey";
            columns: ["project_id", "workspace_id"];
            referencedRelation: "projects";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "tasks_assignee_id_fkey";
            columns: ["assignee_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_created_by_fkey";
            columns: ["created_by"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      task_comments: {
        Row: {
          id: string;
          workspace_id: string;
          task_id: string;
          author_id: string | null;
          body: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          task_id: string;
          author_id: string | null;
          body: string;
        };
        Update: {
          body?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_comments_task_workspace_fkey";
            columns: ["task_id", "workspace_id"];
            referencedRelation: "tasks";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "task_comments_author_id_fkey";
            columns: ["author_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      activity_events: {
        Row: {
          id: string;
          workspace_id: string;
          project_id: string | null;
          actor_id: string | null;
          entity_type: "project" | "task" | "comment" | "attachment" | "member" | "invite";
          entity_id: string;
          action: string;
          metadata: Json;
          created_at: string;
        };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [
          {
            foreignKeyName: "activity_events_workspace_id_fkey";
            columns: ["workspace_id"];
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activity_events_actor_id_fkey";
            columns: ["actor_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          id: string;
          workspace_id: string;
          user_id: string;
          type: "task_assigned" | "task_comment" | "project_created";
          title: string;
          link_path: string | null;
          read_at: string | null;
          created_at: string;
        };
        Insert: Record<string, never>;
        Update: {
          read_at?: string | null;
        };
        Relationships: [];
      };
      task_attachments: {
        Row: {
          id: string;
          workspace_id: string;
          task_id: string;
          storage_path: string;
          file_name: string;
          mime_type: string;
          size_bytes: number;
          uploaded_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          task_id: string;
          storage_path: string;
          file_name: string;
          mime_type: string;
          size_bytes: number;
          uploaded_by: string | null;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      milestones: {
        Row: {
          id: string;
          workspace_id: string;
          project_id: string;
          title: string;
          description: string | null;
          due_date: string;
          status: "open" | "completed";
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          project_id: string;
          title: string;
          description?: string | null;
          due_date: string;
          created_by: string | null;
        };
        Update: {
          title?: string;
          description?: string | null;
          due_date?: string;
          status?: "open" | "completed";
        };
        Relationships: [];
      };
      task_dependencies: {
        Row: {
          id: string;
          workspace_id: string;
          project_id: string;
          predecessor_task_id: string;
          successor_task_id: string;
          dependency_type: "finish_to_start";
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          project_id: string;
          predecessor_task_id: string;
          successor_task_id: string;
          dependency_type?: "finish_to_start";
          created_by: string | null;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      time_entries: {
        Row: {
          id: string;
          workspace_id: string;
          task_id: string;
          user_id: string;
          duration_minutes: number;
          work_date: string;
          note: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          task_id: string;
          user_id: string;
          duration_minutes: number;
          work_date?: string;
          note?: string | null;
        };
        Update: {
          duration_minutes?: number;
          work_date?: string;
          note?: string | null;
        };
        Relationships: [];
      };
      project_templates: {
        Row: {
          id: string;
          workspace_id: string;
          name: string;
          description: string | null;
          task_definitions: Json;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          name: string;
          description?: string | null;
          task_definitions?: Json;
          created_by: string | null;
        };
        Update: {
          name?: string;
          description?: string | null;
          task_definitions?: Json;
        };
        Relationships: [];
      };
      saved_views: {
        Row: {
          id: string;
          workspace_id: string;
          user_id: string;
          name: string;
          filter_params: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          user_id: string;
          name: string;
          filter_params?: Json;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      create_workspace: {
        Args: { p_name: string; p_slug: string };
        Returns: Database["public"]["Tables"]["workspaces"]["Row"];
      };
      transfer_workspace_ownership: {
        Args: { p_workspace_id: string; p_new_owner_id: string };
        Returns: boolean;
      };
      preview_workspace_invite: {
        Args: { p_token_hash: string };
        Returns: {
          status: string;
          workspace_name: string | null;
          invited_role: string | null;
          expires_at: string | null;
        }[];
      };
      accept_workspace_invite: {
        Args: { p_token_hash: string };
        Returns: {
          status: string;
          workspace_id: string | null;
          role: string | null;
        }[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
export type WorkspaceRow = Database["public"]["Tables"]["workspaces"]["Row"];
export type WorkspaceMemberRow = Database["public"]["Tables"]["workspace_members"]["Row"];
export type WorkspaceInvitePublicRow = Omit<
  Database["public"]["Tables"]["workspace_invites"]["Row"],
  "token_hash"
>;
export type ProjectRow = Database["public"]["Tables"]["projects"]["Row"];
export type TaskRow = Database["public"]["Tables"]["tasks"]["Row"];
export type TaskCommentRow = Database["public"]["Tables"]["task_comments"]["Row"];
export type ActivityEventRow = Database["public"]["Tables"]["activity_events"]["Row"];
export type NotificationRow = Database["public"]["Tables"]["notifications"]["Row"];
export type TaskAttachmentRow = Database["public"]["Tables"]["task_attachments"]["Row"];
export type MilestoneRow = Database["public"]["Tables"]["milestones"]["Row"];
export type TaskDependencyRow = Database["public"]["Tables"]["task_dependencies"]["Row"];
export type TimeEntryRow = Database["public"]["Tables"]["time_entries"]["Row"];
export type ProjectTemplateRow = Database["public"]["Tables"]["project_templates"]["Row"];
export type SavedViewRow = Database["public"]["Tables"]["saved_views"]["Row"];
