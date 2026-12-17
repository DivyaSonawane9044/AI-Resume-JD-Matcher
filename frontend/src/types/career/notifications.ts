/** Mirrors backend /api/notifications. */
export type NotificationPrefs = { weeklyReportEmail: boolean; lastWeeklySentAt: string | null };

export type NotificationPrefsResponse = {
  prefs: NotificationPrefs;
  /** configured: the server can really send email. available: false for the shared demo account. */
  email: { configured: boolean; to: string; available: boolean };
};

export type TestEmailResult = { delivered: boolean; reason: "no_key" | null; to: string };
