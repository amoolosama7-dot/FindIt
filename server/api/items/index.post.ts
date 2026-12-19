import { readBody, setResponseStatus } from 'h3'
import { createItemReport } from '../../services/itemService'
import { validateCreateItemInput } from '../../utils/validation'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const input = validateCreateItemInput(body)
  const result = createItemReport(input)
  setResponseStatus(event, 201)
  return result
})
