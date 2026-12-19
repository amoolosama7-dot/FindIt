import { getRouterParam, readBody } from 'h3'
import { updateItemReportStatus } from '../../../services/itemService'
import { validateItemIdentifier, validateUpdateItemStatusInput } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  const identifier = validateItemIdentifier(getRouterParam(event, 'id'))
  const body = await readBody(event)
  const input = validateUpdateItemStatusInput(body)
  return updateItemReportStatus(identifier, input)
})
