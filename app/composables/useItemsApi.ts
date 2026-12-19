import type {
  CreateItemInput,
  CreateItemResponse,
  Item,
  ItemDetails,
  ItemFilters,
  ItemStats,
  UpdateItemStatusInput
} from '#shared/types/item'

export interface ApiErrorInfo {
  statusCode: number
  code: string
  message: string
  fields?: Record<string, string>
}

export class ApiClientError extends Error implements ApiErrorInfo {
  statusCode: number
  code: string
  fields?: Record<string, string>

  constructor(info: ApiErrorInfo) {
    super(info.message)
    this.name = 'ApiClientError'
    this.statusCode = info.statusCode
    this.code = info.code
    this.fields = info.fields
  }
}

export function normalizeApiError(error: unknown): ApiClientError {
  if (error instanceof ApiClientError) {
    return error
  }

  const errObj = (error && typeof error === 'object' ? error : {}) as Record<string, unknown>
  const outerData = (errObj.data && typeof errObj.data === 'object'
    ? errObj.data
    : {}) as Record<string, unknown>
  const innerData = (outerData.data && typeof outerData.data === 'object'
    ? outerData.data
    : {}) as Record<string, unknown>

  const statusCode =
    typeof errObj.statusCode === 'number'
      ? errObj.statusCode
      : typeof outerData.statusCode === 'number'
        ? outerData.statusCode
        : 500

  const code =
    typeof innerData.code === 'string'
      ? innerData.code
      : typeof outerData.code === 'string'
        ? outerData.code
        : 'API_ERROR'

  const message =
    typeof innerData.message === 'string'
      ? innerData.message
      : typeof outerData.message === 'string'
        ? outerData.message
        : typeof errObj.message === 'string'
          ? errObj.message
          : 'Request failed'

  const rawFields = innerData.fields ?? outerData.fields
  const fields =
    rawFields && typeof rawFields === 'object' && !Array.isArray(rawFields)
      ? (rawFields as Record<string, string>)
      : undefined

  return new ApiClientError({
    statusCode,
    code,
    message,
    fields
  })
}

function buildFilterQuery(filters: ItemFilters = {}): Record<string, string> {
  const query: Record<string, string> = {}

  const q = filters.q?.trim()
  if (q) {
    query.q = q
  }
  if (filters.type) {
    query.type = filters.type
  }
  if (filters.category) {
    query.category = filters.category
  }
  if (filters.status) {
    query.status = filters.status
  }

  return query
}

export function useItemsApi() {
  async function fetchItems(filters: ItemFilters = {}): Promise<Item[]> {
    try {
      const response = await $fetch<{ items: Item[] }>('/api/items', {
        method: 'GET',
        query: buildFilterQuery(filters)
      })
      return response.items
    } catch (error) {
      throw normalizeApiError(error)
    }
  }

  async function fetchStats(): Promise<ItemStats> {
    try {
      return await $fetch<ItemStats>('/api/stats', {
        method: 'GET'
      })
    } catch (error) {
      throw normalizeApiError(error)
    }
  }

  async function fetchItemDetails(identifier: string | number): Promise<ItemDetails> {
    try {
      const encodedId = encodeURIComponent(String(identifier).trim())
      return await $fetch<ItemDetails>(`/api/items/${encodedId}`, {
        method: 'GET'
      })
    } catch (error) {
      throw normalizeApiError(error)
    }
  }

  async function createItem(payload: CreateItemInput): Promise<CreateItemResponse> {
    try {
      return await $fetch<CreateItemResponse>('/api/items', {
        method: 'POST',
        body: payload
      })
    } catch (error) {
      throw normalizeApiError(error)
    }
  }

  async function updateItemStatus(
    identifier: string | number,
    payload: UpdateItemStatusInput
  ): Promise<ItemDetails> {
    try {
      const encodedId = encodeURIComponent(String(identifier).trim())
      return await $fetch<ItemDetails>(`/api/items/${encodedId}/status`, {
        method: 'PATCH',
        body: payload
      })
    } catch (error) {
      throw normalizeApiError(error)
    }
  }

  return {
    fetchItems,
    fetchStats,
    fetchItemDetails,
    createItem,
    updateItemStatus
  }
}
