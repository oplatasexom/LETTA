import { siteSettings } from '../../catalog'

export default defineEventHandler(() => ({
  ...siteSettings,
  demoLeads: useLeadService().journalOnly,
}))
