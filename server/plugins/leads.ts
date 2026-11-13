export default defineNitroPlugin((nitroApp) => {
  if (import.meta.prerender) return

  const leads = useLeadService()
  void leads.start()
  nitroApp.hooks.hook('close', () => leads.stop())
})
