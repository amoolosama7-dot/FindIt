export const ITEM_TYPES = ['lost', 'found'] as const
export type ItemType = (typeof ITEM_TYPES)[number]

export const ITEM_CATEGORIES = [
  'electronics',
  'documents',
  'keys',
  'bags',
  'wallets',
  'accessories',
  'other'
] as const
export type ItemCategory = (typeof ITEM_CATEGORIES)[number]

export const ITEM_STATUSES = [
  'open',
  'in_progress',
  'resolved',
  'closed'
] as const
export type ItemStatus = (typeof ITEM_STATUSES)[number]

export interface Item {
  id: number
  reference_code: string
  type: ItemType
  title: string
  category: ItemCategory
  description: string
  location: string
  event_date: string
  status: ItemStatus
  reporter_name: string
  contact_info: string
  created_at: string
  updated_at: string
}

export interface ItemRecord extends Item {
  manage_token_hash: string
}

export interface CreateItemRecordInput {
  reference_code: string
  type: ItemType
  title: string
  category: ItemCategory
  description: string
  location: string
  event_date: string
  status: ItemStatus
  reporter_name: string
  contact_info: string
  manage_token_hash: string
  created_at: string
  updated_at: string
}

export interface StatusHistoryEntry {
  id: number
  item_id: number
  from_status: ItemStatus | null
  to_status: ItemStatus
  note: string | null
  created_at: string
}

export interface CreateStatusHistoryInput {
  item_id: number
  from_status: ItemStatus | null
  to_status: ItemStatus
  note?: string | null
  created_at: string
}

export interface ItemFilters {
  q?: string
  type?: ItemType
  category?: ItemCategory
  status?: ItemStatus
}

export interface ItemStats {
  total: number
  lost: number
  found: number
  resolved: number
}

export interface ItemDetails {
  item: Item
  history: StatusHistoryEntry[]
}

export interface CreateItemInput {
  type: ItemType
  title: string
  category: ItemCategory
  description: string
  location: string
  event_date: string
  reporter_name: string
  contact_info: string
}

export interface CreateItemResponse {
  item: Item
  manage_token: string
}

export interface UpdateItemStatusInput {
  status: ItemStatus
  manage_token: string
  note: string | null
}
