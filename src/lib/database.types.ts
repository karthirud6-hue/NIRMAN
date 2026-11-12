
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"business_id": string | null,"created_at": string,"entity_id": string | null,"entity_type": string,"id": string,"metadata": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"business_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type": string,"id"?: string,"metadata"?: NonNullable<Json>
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"business_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string,"id"?: string,"metadata"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "audit_logs_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"business_members": {
                  Row: {
                    "business_id": string,"created_at": string,"id": string,"invited_by": string | null,"role_id": string,"status": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"created_at"?: string,"id"?: string,"invited_by"?: string | null,"role_id": string,"status"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"id"?: string,"invited_by"?: string | null,"role_id"?: string,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "business_members_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "business_members_invited_by_fkey"
      columns: ["invited_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "business_members_role_id_business_id_fkey"
      columns: ["role_id","business_id"]
isOneToOne: false
      referencedRelation: "roles"
      referencedColumns: ["id","business_id"]
    },{
      foreignKeyName: "business_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"businesses": {
                  Row: {
                    "address": string | null,"archived_at": string | null,"archived_by": string | null,"created_at": string,"created_by": string | null,"email": string | null,"gstin": string | null,"id": string,"is_demo": boolean,"name": string,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"archived_at"?: string | null,"archived_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"gstin"?: string | null,"id"?: string,"is_demo"?: boolean,"name": string,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"archived_at"?: string | null,"archived_by"?: string | null,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"gstin"?: string | null,"id"?: string,"is_demo"?: boolean,"name"?: string,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "businesses_archived_by_fkey"
      columns: ["archived_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "businesses_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"documents": {
                  Row: {
                    "archived_at": string | null,"archived_by": string | null,"business_id": string,"created_at": string,"document_type": string,"financial_entry_id": string | null,"id": string,"mime_type": string,"original_name": string,"project_id": string | null,"site_update_id": string | null,"size_bytes": number,"status": string,"storage_path": string,"uploaded_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"archived_by"?: string | null,"business_id": string,"created_at"?: string,"document_type": string,"financial_entry_id"?: string | null,"id"?: string,"mime_type": string,"original_name": string,"project_id"?: string | null,"site_update_id"?: string | null,"size_bytes": number,"status"?: string,"storage_path": string,"uploaded_by": string
                  }
                  Update: {
                    "archived_at"?: string | null,"archived_by"?: string | null,"business_id"?: string,"created_at"?: string,"document_type"?: string,"financial_entry_id"?: string | null,"id"?: string,"mime_type"?: string,"original_name"?: string,"project_id"?: string | null,"site_update_id"?: string | null,"size_bytes"?: number,"status"?: string,"storage_path"?: string,"uploaded_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "documents_archived_by_fkey"
      columns: ["archived_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_financial_entry_id_fkey"
      columns: ["financial_entry_id"]
isOneToOne: false
      referencedRelation: "financial_entries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_project_id_business_id_fkey"
      columns: ["project_id","business_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","business_id"]
    },{
      foreignKeyName: "documents_site_update_id_business_id_fkey"
      columns: ["site_update_id","business_id"]
isOneToOne: false
      referencedRelation: "site_updates"
      referencedColumns: ["id","business_id"]
    },{
      foreignKeyName: "documents_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"financial_entries": {
                  Row: {
                    "amount": number,"approved_at": string | null,"approved_by": string | null,"business_id": string,"category": string,"client_request_id": string,"corrects_entry_id": string | null,"created_at": string,"created_by": string,"description": string,"entry_type": string,"id": string,"paid_amount": number,"project_id": string,"reference_no": string | null,"rejection_reason": string | null,"status": string,"transaction_date": string,"updated_at": string,"vendor_id": string | null,"void_reason": string | null,"voided_at": string | null,"voided_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"approved_at"?: string | null,"approved_by"?: string | null,"business_id": string,"category": string,"client_request_id": string,"corrects_entry_id"?: string | null,"created_at"?: string,"created_by": string,"description": string,"entry_type": string,"id"?: string,"paid_amount"?: number,"project_id": string,"reference_no"?: string | null,"rejection_reason"?: string | null,"status": string,"transaction_date": string,"updated_at"?: string,"vendor_id"?: string | null,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Update: {
                    "amount"?: number,"approved_at"?: string | null,"approved_by"?: string | null,"business_id"?: string,"category"?: string,"client_request_id"?: string,"corrects_entry_id"?: string | null,"created_at"?: string,"created_by"?: string,"description"?: string,"entry_type"?: string,"id"?: string,"paid_amount"?: number,"project_id"?: string,"reference_no"?: string | null,"rejection_reason"?: string | null,"status"?: string,"transaction_date"?: string,"updated_at"?: string,"vendor_id"?: string | null,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "financial_entries_approved_by_fkey"
      columns: ["approved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "financial_entries_corrects_entry_id_fkey"
      columns: ["corrects_entry_id"]
isOneToOne: false
      referencedRelation: "financial_entries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "financial_entries_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "financial_entries_project_id_business_id_fkey"
      columns: ["project_id","business_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","business_id"]
    },{
      foreignKeyName: "financial_entries_vendor_id_business_id_fkey"
      columns: ["vendor_id","business_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id","business_id"]
    },{
      foreignKeyName: "financial_entries_voided_by_fkey"
      columns: ["voided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount": number,"business_id": string,"client_request_id": string,"created_at": string,"created_by": string,"financial_entry_id": string | null,"id": string,"method": string,"notes": string | null,"paid_on": string,"project_id": string | null,"reference": string | null,"status": string,"updated_at": string,"vendor_id": string | null,"void_reason": string | null,"voided_at": string | null,"voided_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"business_id": string,"client_request_id": string,"created_at"?: string,"created_by": string,"financial_entry_id"?: string | null,"id"?: string,"method": string,"notes"?: string | null,"paid_on": string,"project_id"?: string | null,"reference"?: string | null,"status"?: string,"updated_at"?: string,"vendor_id"?: string | null,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Update: {
                    "amount"?: number,"business_id"?: string,"client_request_id"?: string,"created_at"?: string,"created_by"?: string,"financial_entry_id"?: string | null,"id"?: string,"method"?: string,"notes"?: string | null,"paid_on"?: string,"project_id"?: string | null,"reference"?: string | null,"status"?: string,"updated_at"?: string,"vendor_id"?: string | null,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_financial_entry_id_fkey"
      columns: ["financial_entry_id"]
isOneToOne: false
      referencedRelation: "financial_entries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_project_id_business_id_fkey"
      columns: ["project_id","business_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","business_id"]
    },{
      foreignKeyName: "payments_vendor_id_business_id_fkey"
      columns: ["vendor_id","business_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id","business_id"]
    },{
      foreignKeyName: "payments_voided_by_fkey"
      columns: ["voided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"permissions": {
                  Row: {
                    "description": string,"is_protected": boolean,"key": string
                  }
                  ComputedFields: never
                  Insert: {
                    "description": string,"is_protected"?: boolean,"key": string
                  }
                  Update: {
                    "description"?: string,"is_protected"?: boolean,"key"?: string
                  }
                  Relationships: [
                    
                  ]
                },"platform_admins": {
                  Row: {
                    "created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "platform_admins_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"email": string,"full_name": string,"id": string,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"full_name"?: string,"id": string,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"full_name"?: string,"id"?: string,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"project_budgets": {
                  Row: {
                    "amount": number,"business_id": string,"project_id": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"business_id": string,"project_id": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "amount"?: number,"business_id"?: string,"project_id"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "project_budgets_project_id_business_id_fkey"
      columns: ["project_id","business_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","business_id"]
    },{
      foreignKeyName: "project_budgets_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"project_members": {
                  Row: {
                    "added_by": string | null,"business_id": string,"created_at": string,"project_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_by"?: string | null,"business_id": string,"created_at"?: string,"project_id": string,"user_id": string
                  }
                  Update: {
                    "added_by"?: string | null,"business_id"?: string,"created_at"?: string,"project_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "project_members_added_by_fkey"
      columns: ["added_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "project_members_business_id_user_id_fkey"
      columns: ["business_id","user_id"]
isOneToOne: false
      referencedRelation: "business_members"
      referencedColumns: ["business_id","user_id"]
    },{
      foreignKeyName: "project_members_project_id_business_id_fkey"
      columns: ["project_id","business_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","business_id"]
    },{
      foreignKeyName: "project_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"projects": {
                  Row: {
                    "business_id": string,"code": string | null,"created_at": string,"created_by": string | null,"description": string | null,"end_date": string | null,"id": string,"name": string,"site_address": string | null,"start_date": string | null,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"code"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"end_date"?: string | null,"id"?: string,"name": string,"site_address"?: string | null,"start_date"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "business_id"?: string,"code"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"end_date"?: string | null,"id"?: string,"name"?: string,"site_address"?: string | null,"start_date"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "projects_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "projects_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"role_permissions": {
                  Row: {
                    "created_at": string,"permission_key": string,"role_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"permission_key": string,"role_id": string
                  }
                  Update: {
                    "created_at"?: string,"permission_key"?: string,"role_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "role_permissions_permission_key_fkey"
      columns: ["permission_key"]
isOneToOne: false
      referencedRelation: "permissions"
      referencedColumns: ["key"]
    },{
      foreignKeyName: "role_permissions_role_id_fkey"
      columns: ["role_id"]
isOneToOne: false
      referencedRelation: "roles"
      referencedColumns: ["id"]
    }
                  ]
                },"roles": {
                  Row: {
                    "business_id": string,"created_at": string,"description": string | null,"id": string,"is_system": boolean,"key": string,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"created_at"?: string,"description"?: string | null,"id"?: string,"is_system"?: boolean,"key": string,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"is_system"?: boolean,"key"?: string,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "roles_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"site_updates": {
                  Row: {
                    "author_id": string,"blockers": string | null,"business_id": string,"client_request_id": string,"created_at": string,"id": string,"observations": string | null,"project_id": string,"report_date": string,"updated_at": string,"weather": string | null,"work_completed": string,"work_planned": string | null,"workers_count": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"blockers"?: string | null,"business_id": string,"client_request_id": string,"created_at"?: string,"id"?: string,"observations"?: string | null,"project_id": string,"report_date": string,"updated_at"?: string,"weather"?: string | null,"work_completed": string,"work_planned"?: string | null,"workers_count"?: number | null
                  }
                  Update: {
                    "author_id"?: string,"blockers"?: string | null,"business_id"?: string,"client_request_id"?: string,"created_at"?: string,"id"?: string,"observations"?: string | null,"project_id"?: string,"report_date"?: string,"updated_at"?: string,"weather"?: string | null,"work_completed"?: string,"work_planned"?: string | null,"workers_count"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "site_updates_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "site_updates_project_id_business_id_fkey"
      columns: ["project_id","business_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","business_id"]
    }
                  ]
                },"vendors": {
                  Row: {
                    "address": string | null,"business_id": string,"contact_person": string | null,"created_at": string,"created_by": string | null,"email": string | null,"gstin": string | null,"id": string,"is_active": boolean,"name": string,"notes": string | null,"opening_balance": number,"opening_balance_date": string | null,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"business_id": string,"contact_person"?: string | null,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"gstin"?: string | null,"id"?: string,"is_active"?: boolean,"name": string,"notes"?: string | null,"opening_balance"?: number,"opening_balance_date"?: string | null,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"business_id"?: string,"contact_person"?: string | null,"created_at"?: string,"created_by"?: string | null,"email"?: string | null,"gstin"?: string | null,"id"?: string,"is_active"?: boolean,"name"?: string,"notes"?: string | null,"opening_balance"?: number,"opening_balance_date"?: string | null,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "vendors_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vendors_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_invitations":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"add_business_member":
{ Args: { "p_business_id": string,"p_role_id": string,"p_user_id": string }; Returns: string
                           },
"add_project_member":
{ Args: { "p_project_id": string,"p_user_id": string }; Returns: undefined
                           },
"am_i_platform_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"approve_expense":
{ Args: { "p_entry_id": string }; Returns: undefined
                           },
"archive_document":
{ Args: { "p_document_id": string }; Returns: undefined
                           },
"authorize_member_invite":
{ Args: { "p_business_id": string }; Returns: undefined
                           },
"begin_document_upload":
{ Args: { "p_business_id": string,"p_document_type": string,"p_financial_entry_id"?: string,"p_mime_type": string,"p_original_name": string,"p_project_id"?: string,"p_site_update_id"?: string,"p_size_bytes": number }; Returns: {
              "document_id": string,"storage_path": string
            }[]
                           },
"change_member_role":
{ Args: { "p_member_id": string,"p_role_id": string }; Returns: undefined
                           },
"complete_document_upload":
{ Args: { "p_document_id": string }; Returns: undefined
                           },
"create_business":
{ Args: { "p_address"?: string,"p_ceo_user_id": string,"p_email"?: string,"p_is_demo"?: boolean,"p_name": string,"p_phone"?: string }; Returns: string
                           },
"create_custom_role":
{ Args: { "p_business_id": string,"p_description"?: string,"p_name": string }; Returns: string
                           },
"create_expense":
{ Args: { "p_amount": number,"p_category": string,"p_client_request_id": string,"p_corrects_entry_id"?: string,"p_description": string,"p_project_id": string,"p_reference_no"?: string,"p_transaction_date": string,"p_vendor_id"?: string }; Returns: string
                           },
"create_project":
{ Args: { "p_budget"?: number,"p_business_id": string,"p_code"?: string,"p_description"?: string,"p_end_date"?: string,"p_name": string,"p_site_address"?: string,"p_start_date"?: string,"p_status"?: string }; Returns: string
                           },
"create_site_update":
{ Args: { "p_blockers"?: string,"p_client_request_id": string,"p_observations"?: string,"p_project_id": string,"p_report_date": string,"p_weather"?: string,"p_work_completed": string,"p_work_planned"?: string,"p_workers_count"?: number }; Returns: string
                           },
"create_vendor":
{ Args: { "p_address"?: string,"p_business_id": string,"p_contact_person"?: string,"p_email"?: string,"p_gstin"?: string,"p_name": string,"p_notes"?: string,"p_opening_balance"?: number,"p_opening_balance_date"?: string,"p_phone"?: string }; Returns: string
                           },
"expense_totals_by_category":
{ Args: { "p_business_id": string,"p_from": string,"p_project_id"?: string,"p_to": string }; Returns: {
              "category": string,"entry_count": number,"total": string
            }[]
                           },
"monthly_totals":
{ Args: { "p_business_id": string,"p_from": string,"p_project_id"?: string,"p_to": string }; Returns: {
              "expenses": string,"income": string,"month": string
            }[]
                           },
"my_permissions":
{ Args: { "p_business_id": string }; Returns: string[]
                           },
"project_financial_summaries":
{ Args: { "p_business_id": string,"p_project_id"?: string }; Returns: {
              "approved_expenses": string,"budget": string,"income": string,"paid_expenses": string,"pending_expenses": string,"project_id": string,"project_name": string,"project_status": string,"remaining_budget": string
            }[]
                           },
"record_income":
{ Args: { "p_amount": number,"p_category": string,"p_client_request_id": string,"p_description": string,"p_project_id": string,"p_reference_no"?: string,"p_transaction_date": string }; Returns: string
                           },
"record_payment":
{ Args: { "p_amount": number,"p_client_request_id": string,"p_entry_id"?: string,"p_method": string,"p_notes"?: string,"p_paid_on": string,"p_reference"?: string,"p_vendor_id"?: string }; Returns: string
                           },
"reject_expense":
{ Args: { "p_entry_id": string,"p_reason": string }; Returns: undefined
                           },
"remove_project_member":
{ Args: { "p_project_id": string,"p_user_id": string }; Returns: undefined
                           },
"set_business_archived":
{ Args: { "p_archived": boolean,"p_business_id": string,"p_reason": string }; Returns: undefined
                           },
"set_business_demo":
{ Args: { "p_business_id": string,"p_is_demo": boolean,"p_reason": string }; Returns: undefined
                           },
"set_member_status":
{ Args: { "p_member_id": string,"p_status": string }; Returns: undefined
                           },
"set_project_archived":
{ Args: { "p_archived": boolean,"p_project_id": string }; Returns: undefined
                           },
"set_project_budget":
{ Args: { "p_amount": number,"p_project_id": string }; Returns: undefined
                           },
"set_role_permissions":
{ Args: { "p_permission_keys": (string)[],"p_role_id": string }; Returns: undefined
                           },
"update_business":
{ Args: { "p_address": string,"p_business_id": string,"p_email": string,"p_gstin": string,"p_name": string,"p_phone": string }; Returns: undefined
                           },
"update_custom_role":
{ Args: { "p_description": string,"p_name": string,"p_role_id": string }; Returns: undefined
                           },
"update_project":
{ Args: { "p_code": string,"p_description": string,"p_end_date": string,"p_name": string,"p_project_id": string,"p_site_address": string,"p_start_date": string,"p_status": string }; Returns: undefined
                           },
"update_site_update":
{ Args: { "p_blockers": string,"p_observations": string,"p_site_update_id": string,"p_weather": string,"p_work_completed": string,"p_work_planned": string,"p_workers_count": number }; Returns: undefined
                           },
"update_submitted_expense":
{ Args: { "p_amount": number,"p_category": string,"p_description": string,"p_entry_id": string,"p_reference_no": string,"p_transaction_date": string,"p_vendor_id": string }; Returns: undefined
                           },
"update_vendor":
{ Args: { "p_address": string,"p_contact_person": string,"p_email": string,"p_gstin": string,"p_is_active": boolean,"p_name": string,"p_notes": string,"p_opening_balance": number,"p_opening_balance_date": string,"p_phone": string,"p_vendor_id": string }; Returns: undefined
                           },
"vendor_balances":
{ Args: { "p_business_id": string }; Returns: {
              "approved_expenses": string,"balance": string,"is_active": boolean,"opening_balance": string,"payments": string,"vendor_id": string,"vendor_name": string
            }[]
                           },
"void_entry":
{ Args: { "p_entry_id": string,"p_reason": string }; Returns: undefined
                           },
"void_payment":
{ Args: { "p_payment_id": string,"p_reason": string }; Returns: undefined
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

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
