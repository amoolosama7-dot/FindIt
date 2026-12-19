import { getQuery } from 'h3'
import { listItems } from '../../services/itemService'
import { validateItemFilters } from '../../utils/validation'

export default defineEventHandler((event) => {
  const filters = validateItemFilters(getQuery(event))
  const items = listItems(filters)
  return { items }
})
