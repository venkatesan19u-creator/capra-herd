import type { HerdAppState } from '../types';

export const EMPTY_APP_STATE: HerdAppState = {
  version: 2,
  settings: {
    adminPin: '1234',
    notificationsEnabled: false,
    acknowledgedAlerts: {},
    lastBackupISO: undefined,
  },
  goats: [],
  ledgerEntries: [],
};
