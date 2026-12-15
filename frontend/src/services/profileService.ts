// ============================================================================
// profileService.ts — Profile API Service
// ============================================================================

import axiosClient from '../utils/axiosClient';
import type { AxiosResponse } from 'axios';
import type { ApiPlatformStats, ApiProfileUpdatePayload } from '../types/api.types';

const PROFILE_BASE = '/profile';

export interface ProfileAchievementItem {
  id: string;
  achievementTemplateId?: string;
  name: string;
  description: string;
  icon: string;
  category: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary' | string;
  unlockedAt?: string | null;
  xpReward: number;
  progress?: number;
  target?: number;
}

export interface ProfileAchievementsPayload {
  unlocked: ProfileAchievementItem[];
  available: ProfileAchievementItem[];
}

export interface ProfilePlatformStatsPayload {
  platforms: ApiPlatformStats[];
  totals?: {
    totalSolvedAllPlatforms: number;
  };
}

/**
 * Connect a platform username for the authenticated user.
 * POST /profile/platforms/connect
 */
export async function connectPlatform(platformName: string, username: string): Promise<void> {
  await axiosClient.post(`${PROFILE_BASE}/platforms/connect`, { platformName, username });
}

/**
 * Trigger a server-side sync for all connected platforms.
 * POST /platforms/sync-all
 */
export async function syncAllPlatforms(): Promise<AxiosResponse> {
  return axiosClient.post('/platforms/sync-all');
}

/**
 * Get user profile data.
 * GET /profile
 */
export async function getProfile(): Promise<AxiosResponse> {
  return axiosClient.get(PROFILE_BASE);
}

/**
 * Get stored per-platform stats.
 * GET /profile/platforms/stats
 */
export async function getPlatformStats(): Promise<AxiosResponse<{ success: boolean; data: ProfilePlatformStatsPayload }>> {
  return axiosClient.get(`${PROFILE_BASE}/platforms/stats`);
}

/**
 * Get unlocked & available achievements derived from user stats.
 * GET /profile/achievements
 */
export async function getAchievements(): Promise<AxiosResponse<{ success: boolean; data: ProfileAchievementsPayload }>> {
  return axiosClient.get(`${PROFILE_BASE}/achievements`);
}

/**
 * Update user profile data.
 * PATCH /profile
 */
export async function updateProfile(payload: ApiProfileUpdatePayload): Promise<AxiosResponse> {
  return axiosClient.patch(PROFILE_BASE, payload);
}

/**
 * Get public profile by username.
 * GET /profile/public/:username
 */
export async function getPublicProfile(username: string): Promise<AxiosResponse> {
  return axiosClient.get(`${PROFILE_BASE}/public/${username}`);
}
