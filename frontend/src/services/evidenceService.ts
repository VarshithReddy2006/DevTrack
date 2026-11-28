// ============================================================================
// evidenceService.ts - Evidence & Verification Types
// ============================================================================
// Shared verification claim types used by Resume, Job Targets, and Badges.
// ============================================================================

// Mirrors backend/src/db/models/resumeEvidenceClaim.model.ts
export const EVIDENCE_SUBJECT_TYPES = ['resume_claim', 'repo', 'dsa_rating', 'focus_consistency', 'certification'] as const;
export const VERIFICATION_STATUSES = ['verified', 'partial', 'unverified', 'flagged'] as const;

export type EvidenceSubjectType = typeof EVIDENCE_SUBJECT_TYPES[number];
export type VerificationStatus = typeof VERIFICATION_STATUSES[number];
export type EvidenceSource = 'github' | 'leetcode' | 'codeforces' | 'devtrack_focus' | 'user';

export interface EvidenceClaim {
  id: string;
  /** Claims written by legacy versions have no subject type; treat them as resume claims. */
  subjectType?: EvidenceSubjectType | null;
  subjectKey?: string;
  source: EvidenceSource;
  sourceUrl?: string;
  fetchedAt?: string;
  staleAfter?: string;
  claimText: string;
  verificationStatus: VerificationStatus;
  /** 0-100 */
  confidence: number;
  metadata?: {
    lastVerifiedAt: string | null;
    verificationAttempts: number;
    flaggedReason: string | null;
    verificationProof?: {
      hash?: string;
      authority?: string;
      signatureStatus?: 'gpg_verified' | 'platform_attested' | 'unverified';
      sourceUrl?: string;
      verifiedAt?: string;
      platform?: string;
    };
    [key: string]: unknown;
  };
  createdAt: string;
  updatedAt: string;
}
