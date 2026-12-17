// Public business/legal details only. Never put credentials into VITE_* variables.
const controller = import.meta.env.VITE_KVKK_CONTROLLER_NAME?.trim() || '';
const channel = import.meta.env.VITE_KVKK_APPLICATION_CHANNEL?.trim() || '';
export const privacyConfig = {
  controller,
  channel,
  noticeApproved: Boolean(controller && channel && import.meta.env.VITE_KVKK_NOTICE_APPROVED === 'true'),
  // Development can exercise opt-in against a mock iframe. Production must verify the actual
  // provider, data transfer, cookie inventory and appropriate legal grounds before enabling.
  mapEnabled: import.meta.env.DEV || import.meta.env.VITE_MAP_EMBED_APPROVED === 'true',
};
