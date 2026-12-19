import { getItemStats } from '../services/itemService'

export default defineEventHandler(() => {
  return getItemStats()
})
