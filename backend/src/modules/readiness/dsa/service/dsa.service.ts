import { dsaRepository, AggregatedDSAData } from '../repository/dsa.repository.js';
import { readinessScoreEngine } from '../scoring/ReadinessScoreEngine.js';
import { consistencyEngine } from '../scoring/ConsistencyEngine.js';
import { hardProgressEngine } from '../scoring/HardProgressEngine.js';
import { confidenceEngine } from '../scoring/ConfidenceEngine.js';
import { trendEngine } from '../trend-engine/TrendEngine.js';
import { recommendationEngine } from '../recommendation-engine/RecommendationEngine.js';
import { DSAIntelligenceInput, DSAIntelligenceOutput, Platform, TopicBreakdown } from '../types/dsa.types';
import { syncAllPlatforms } from '../../../platform-sync/sync.service.js';
import { DsaIntelligenceEngine } from '../../intelligence/DsaIntelligenceEngine.js';
import { TrustAwareReadinessScoringEngine } from '../../scoring/TrustAwareReadinessScoringEngine.js';
import { logger } from '../../../../shared/logger.js';
import { syncExternalSolvesToCurriculum, recomputeAndPersistPatternMastery } from '../curriculum/curriculumSync.service.js';

export class DSAService {
  /**
   * Generate comprehensive DSA intelligence
   * Orchestrates all intelligence engines to produce complete DSA analysis
   */
  async generateDSAIntelligence(input: DSAIntelligenceInput): Promise<DSAIntelligenceOutput> {
    const { userId, platform } = input;

    const [dsaData, { recentActivity, hardGrowthTrend }, targetRole] = await Promise.all([
      dsaRepository.aggregateByUserId(userId),
      dsaRepository.getSolveHistory(userId),
      dsaRepository.getTargetRole(userId),
    ]);

    // Calculate consistency score. Frequency uses the existing rolling activity
    // window (one solve per problem) rather than the time since the last solve.
    const consistencyScore = consistencyEngine.calculateConsistencyScore({
      currentStreak: dsaData.currentStreak,
      longestStreak: dsaData.longestStreak,
      lastSolvedDate: dsaData.lastSolvedDate,
      totalSolved: dsaData.totalSolved,
      recentSolved: recentActivity.reduce((sum, solves) => sum + solves, 0),
      recentWindowDays: recentActivity.length,
    });

    // Calculate readiness score
    const readinessScore = readinessScoreEngine.calculateReadinessScore({
      totalSolved: dsaData.totalSolved,
      easySolved: dsaData.easySolved,
      mediumSolved: dsaData.mediumSolved,
      hardSolved: dsaData.hardSolved,
      topicBreakdown: dsaData.topicBreakdown,
      consistencyScore,
    });

    // Calculate hard progress score
    const hardProgressScore = hardProgressEngine.calculateHardProgressScore({
      hardSolved: dsaData.hardSolved,
      totalSolved: dsaData.totalSolved,
      hardGrowthTrend,
    });

    // Calculate confidence score
    const confidenceScore = confidenceEngine.calculateConfidenceScore({
      lastSyncedAt: dsaData.lastSyncedAt,
      isVerified: dsaData.isVerified,
      totalSolved: dsaData.totalSolved,
      lastSolvedDate: dsaData.lastSolvedDate,
      platform: platform || dsaData.platforms[0] || 'manual',
    });

    // Calculate trend status
    const status = trendEngine.calculateTrend({
      recentActivity,
      currentStreak: dsaData.currentStreak,
      hardGrowthTrend,
    });

    // Generate topic recommendations
    const { strongTopics, weakTopics, nextTopics } = recommendationEngine.generateRecommendations({
      targetRole,
      evidenceOnly: true,
      topicBreakdown: dsaData.topicBreakdown,
      difficultyDistribution: {
        easy: dsaData.easySolved,
        medium: dsaData.mediumSolved,
        hard: dsaData.hardSolved,
      },
      topicDifficultyBreakdown: dsaData.topicDifficultyBreakdown,
    });

    // Calculate readiness impact (contribution to overall readiness)
    const readinessImpact = Math.round(readinessScore * 0.2); // 20% weight in overall readiness

    // Calculate verification coverage
    const verificationCoverage = dsaData.isVerified ? 100 : 0;

    // Build difficulty distribution
    const difficultyDistribution = {
      easy: dsaData.easySolved,
      medium: dsaData.mediumSolved,
      hard: dsaData.hardSolved,
      total: dsaData.totalSolved,
      unknown: dsaData.unknownSolved ?? Math.max(0, dsaData.totalSolved - dsaData.easySolved - dsaData.mediumSolved - dsaData.hardSolved),
    };

    return {
      readinessScore,
      consistencyScore,
      hardProgressScore,
      readinessImpact,
      difficultyDistribution,
      strongTopics,
      weakTopics,
      nextTopics,
      confidenceScore,
      verificationCoverage,
      status,
      lastUpdated: dsaData.lastSyncedAt,
      identifiedSolved: dsaData.identifiedSolved,
      solvedProblemKeys: dsaData.solvedProblemKeys,
      topicExamples: dsaData.topicExamples,
      pendingSources: dsaData.pendingSources,
      staleSources: dsaData.staleSources,
      failedSources: dsaData.failedSources,
      platformBreakdown: dsaData.platformBreakdown,
      codeforcesRatingBands: dsaData.codeforcesRatingBands,
    };
  }

  /**
   * Update DSA profile data
   */
  async updateDSAProfile(
    userId: string,
    platform: Platform,
    data: Partial<{
      totalSolved: number;
      easySolved: number;
      mediumSolved: number;
      hardSolved: number;
      currentStreak: number;
      longestStreak: number;
      lastSolvedDate: Date | null;
      topicBreakdown: TopicBreakdown;
    }>
  ): Promise<void> {
    const updateData = {
      ...data,
      lastSyncedAt: new Date(),
    };

    await dsaRepository.update(userId, platform, updateData);
  }

  /**
   * Get DSA profile by user and platform
   */
  async getDSAProfile(userId: string, platform?: Platform): Promise<AggregatedDSAData> {
    if (platform) {
      const profile = await dsaRepository.findByUserIdAndPlatform(userId, platform);
      if (profile) {
        return {
          totalSolved: profile.totalSolved,
          easySolved: profile.easySolved,
          mediumSolved: profile.mediumSolved,
          hardSolved: profile.hardSolved,
          currentStreak: profile.currentStreak,
          longestStreak: profile.longestStreak,
          lastSolvedDate: profile.lastSolvedDate,
          topicBreakdown: profile.topicBreakdown,
          isVerified: profile.isVerified,
          lastSyncedAt: profile.lastSyncedAt,
          platforms: [profile.platform],
        };
      }
    }

    return await dsaRepository.aggregateByUserId(userId);
  }

  /**
   * Synchronize connected DSA platforms, recompute readiness intelligence,
   * and return the updated DSA intelligence snapshot.
   */
  async syncAndGenerateDSAIntelligence(userId: string, platform?: Platform): Promise<DSAIntelligenceOutput> {
    let failures = 0;
    try {
      const results = await syncAllPlatforms(userId, { force: true, dsaOnly: true });
      failures = results.filter(result => !result.success).length;
    } catch (error) {
      failures = 1;
      logger.warn('[dsaService] Platform sync during on-demand refresh failed (continuing with local data)', {
        userId,
        error: error instanceof Error ? error.message : String(error),
      });
    }

    try {
      const enginePlatform = platform === 'leetcode' || platform === 'codeforces' ? platform : undefined;
      await DsaIntelligenceEngine.generateIntelligence({ userId, platform: enginePlatform });
      await TrustAwareReadinessScoringEngine.calculateReadinessScore({ userId, persist: true });
      await syncExternalSolvesToCurriculum(userId);
      await recomputeAndPersistPatternMastery(userId);
    } catch (error) {
      logger.warn('[dsaService] On-demand readiness recalculation failed (non-fatal)', {
        userId,
        error: error instanceof Error ? error.message : String(error),
      });
    }

    const snapshot = await this.generateDSAIntelligence({ userId, platform });
    return { ...snapshot, failedSources: Math.max(failures, snapshot.failedSources ?? 0) };
  }
}

export const dsaService = new DSAService();
