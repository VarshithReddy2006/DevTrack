import axiosClient from '../utils/axiosClient';
import type { ApiResponse } from '../types/api.types';
import type { ContestPlatform, UpcomingContest } from '../features/contests/contestsUtils';

export async function getUpcomingContests(
  platform?: ContestPlatform,
  options?: { signal?: AbortSignal; refresh?: boolean }
): Promise<UpcomingContest[]> {
  const params: Record<string, string> = {};
  if (platform) params.platform = platform;
  if (options?.refresh) params.refresh = 'true';

  const { data } = await axiosClient.get<ApiResponse<UpcomingContest[]>>('/contests/upcoming', {
    params: Object.keys(params).length ? params : undefined,
    signal: options?.signal,
  });

  if (!data.success) {
    throw new Error(data.message || 'Unable to load upcoming contests');
  }

  return data.data;
}

export async function updateContestRegistration(
  platform: ContestPlatform,
  externalId: string,
  registered: boolean
): Promise<{ platform: ContestPlatform; externalId: string; registered: boolean }> {
  const { data } = await axiosClient.patch<
    ApiResponse<{ platform: ContestPlatform; externalId: string; registered: boolean }>
  >(`/contests/${platform}/${encodeURIComponent(externalId)}/registration`, { registered });

  if (!data.success) {
    throw new Error(data.message || 'Unable to update contest registration');
  }

  return data.data;
}

export async function updateContestEmailReminder(
  platform: ContestPlatform,
  externalId: string,
  enabled: boolean,
): Promise<boolean> {
  const { data } = await axiosClient.patch<ApiResponse<{ emailReminder: boolean }>>(
    `/contests/${platform}/${encodeURIComponent(externalId)}/email-reminder`,
    { enabled },
  );
  if (!data.success) throw new Error(data.message || 'Unable to update the email reminder.');
  return data.data.emailReminder;
}
