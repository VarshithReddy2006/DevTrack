export default {
  async scheduled(_event, env) {
    const endpoint = new URL('/api/v1/ops/contests/email-reminders/run', env.DEVTRACK_API_ORIGIN);
    if (endpoint.protocol !== 'https:' || !env.CONTEST_REMINDER_CRON_TOKEN) {
      throw new Error('Contest reminder scheduler configuration is invalid');
    }

    // Reject redirects so a misconfigured API URL cannot forward the bearer token.
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.CONTEST_REMINDER_CRON_TOKEN}` },
      redirect: 'error',
    });
    await response.body?.cancel();
    if (!response.ok) {
      throw new Error(`Contest reminder sweep returned HTTP ${response.status}`);
    }
  },
};
