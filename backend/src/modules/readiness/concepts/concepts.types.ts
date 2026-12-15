import type { ConceptConfidence, ConceptDomain } from '../../../db/models/userConceptProgress.model.js';

export type ConceptLevel = 'beginner' | 'intermediate' | 'advanced' | 'case-study';
export type CsSubTrack =
  | 'oops'
  | 'os'
  | 'dbms'
  | 'networks'
  | 'distributed-systems'
  | 'behavioral';

export interface ConceptQA {
  id: string;
  question: string;
  answer: string;
}

export interface TradeOffComparison {
  topic: string;
  whenToUse: string;
  whenToAvoid: string;
  alternative?: string;
}

export interface ScaleBenchmark {
  label: string;
  value: string;
  note?: string;
}

export interface ConceptYouTubeLink {
  title: string;
  channel: string;
  url: string;
  focus?: string;
}

export interface ConceptStudyNotes {
  coreDeepDive: string[];
  capacityAndScale: string[];
  failureModes: string[];
}

export interface ConceptDefinition {
  id: string;
  domain: ConceptDomain;
  title: string;
  subtitle: string;
  level: ConceptLevel;
  track: 'system-design' | 'core-cs' | 'distributed-systems';
  subTrack?: CsSubTrack;
  isOptional: boolean;
  isBehavioral?: boolean;
  estimatedMinutes: number;
  moduleId?: string;
  moduleTitle?: string;
  moduleOrder?: number;
  subtopicOrder?: number;
  summary: string;
  studyNotes?: ConceptStudyNotes;
  diagramSvg?: string;
  architectureFlow: string[];
  tradeOffs: TradeOffComparison[];
  scaleBenchmarks: ScaleBenchmark[];
  youtubeLinks?: ConceptYouTubeLink[];
  rapidQA: ConceptQA[];
  practicePrompt: string;
}

export interface SystemDesignConceptDefinition extends ConceptDefinition {
  domain: 'system-design';
  track: 'system-design';
  moduleId: string;
  moduleTitle: string;
  moduleOrder: number;
  subtopicOrder: number;
  studyNotes: ConceptStudyNotes;
  diagramSvg: string;
  youtubeLinks: ConceptYouTubeLink[];
}

export interface ConceptWithProgress extends ConceptDefinition {
  completed: boolean;
  confidence: ConceptConfidence | null;
  updatedAt: string | null;
}

export interface ConceptWorkspaceSummary {
  totalConcepts: number;
  completedConcepts: number;
  progressPercent: number;
  coreTotal: number;
  coreCompleted: number;
  coreProgressPercent: number;
  optionalTotal: number;
  optionalCompleted: number;
  optionalProgressPercent: number;
  behavioralTotal?: number;
  behavioralCompleted?: number;
  behavioralProgressPercent?: number;
  gotItCount: number;
  reviseAgainCount: number;
  lastUpdatedAt: string | null;
}

export interface ConceptWorkspaceResponse {
  domain: ConceptDomain;
  summary: ConceptWorkspaceSummary;
  concepts: ConceptWithProgress[];
}
