import { getRouterParam } from 'h3'
import { getItemDetails } from '../../services/itemService'
import { validateItemIdentifier } from '../../utils/validation'

export default defineEventHandler((event) => {
  const identifier = validateItemIdentifier(getRouterParam(event, 'id'))
  return getItemDetails(identifier)
})
