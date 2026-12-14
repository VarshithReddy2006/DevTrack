import type { CopilotIntent } from '../../db/models/aiConversation.model.js';
import { AIConversationService, type ConversationInput, type ConversationMessage } from '../ai/conversation/AIConversationService.js';
import {
  isExplicitWalkthroughRequest,
  isQuestionInPlutoScope,
  isScopeRefusal,
  SCOPE_REFUSAL_MESSAGE,
} from './copilotScope.js';
import { findDsaCurriculumEvidence } from './education/dsaCurriculumEvidence.js';
import { answerEducationQuestion, isEducationFollowUp } from './education/educationTutor.js';

const notesRequest = /\b(?:revision notes|study notes|notes on|notes (?:for|about)|revise)\b/i;
const personalCareer = /\b(?:my\s+(?:(?:devtrack|ats|dsa|readiness|placement)\s+)?(?:resume|profile|career|skills|projects?|roadmap|progress|readiness|score|weaknesses|interviews?)|(?:improve|fix|optimize)\s+(?:my\s+)?(?:resume|bullet\s*points?|ats)|ats score|am i ready for|placement ready|what (?:should i (?:learn|study|practice|build|focus on|work on)|topics should i practice)|what role fits me|what project should i|(?:dsa|career|study|learning) (?:improvement |practice )?plan|what is blocking my)\b/i;
const problemRequest =
  /\b(?:hint|solve|solving|solution|debug|walk(?:through|\s+(?:me\s+)?through)|leetcode|trace|dry run|failing test|fix (?:this|my) code|no spoiler|without giving away|without full code)\b|\b(?:give|show|write|send|provide)\s+(?:me\s+)?(?:the\s+)?(?:full\s+)?(?:code|solution|answer|implementation|program)\b|\b(?:implement|code\s+(?:up|out)|write\s+(?:a|an|the)?\s*(?:[\w-]+\s+){0,4}(?:function|method|solution|program|code|algorithm))\b|\bhow\s+(?:to|do\s+i|can\s+i)\s+(?:do|solve|approach|code|implement)\b/i;
const conceptExplainPattern = /\bexplain\b.*\b(?:traversal|algorithm|search|sort|pattern|method|complexity)\b/i;
const notesSubjects: ReadonlyArray<readonly [RegExp, string]> = [
  [/\b(?:operating systems?|os)\b/i, 'operating-systems'],
  [/\b(?:dbms|databases?|sql)\b/i, 'dbms-sql'],
  [/\b(?:computer networks?|networking)\b/i, 'computer-networks'],
  [/\bsystem design\b/i, 'system-design'],
  [/\b(?:oops?|lld|low-level design)\b/i, 'oops-lld'],
  [/\b(?:dsa|data structures and algorithms)\b/i, 'dsa'],
];

export type CopilotChatMode = 'auto' | 'dsa' | 'career' | 'notes';

function isSpecificDsaProblemQuery(question: string, dsaMatches: Array<{ id: string }>): boolean {
  if (conceptExplainPattern.test(question)) return false;
  return dsaMatches.some((e) => e.id.startsWith('dsa-problem-') && e.id !== 'dsa-problem-binary-search');
}

function isSameStudyTopic(
  question: string,
  history: ConversationMessage[],
  lastAssistantIndex: number,
  currentDsaMatches: Array<{ id: string }>
): boolean {
  if (isEducationFollowUp(question)) return true;

  const lastAssistant = history[lastAssistantIndex];
  let priorUserQuestion = '';
  for (let i = lastAssistantIndex - 1; i >= 0; i -= 1) {
    const turn = history[i];
    if (turn?.role === 'user' && !isEducationFollowUp(turn.content)) {
      priorUserQuestion = turn.content;
      break;
    }
  }

  const priorSourceIds = new Set((lastAssistant?.sources ?? []).map((s) => s.id));
  const priorDsaIds = priorUserQuestion
    ? new Set(findDsaCurriculumEvidence(priorUserQuestion, true).map((e) => e.id))
    : new Set<string>();
  const currentIds = currentDsaMatches.map((e) => e.id);

  if (currentIds.length > 0) {
    return currentIds.some((id) => priorSourceIds.has(id) || priorDsaIds.has(id));
  }
  if (priorDsaIds.size > 0 || !priorUserQuestion) {
    return false;
  }

  const filler = new Set([
    'walk', 'through', 'walkthrough', 'approach', 'solution', 'full', 'step', 'steps',
    'show', 'give', 'explain', 'code', 'tried', 'the', 'for', 'me', 'how', 'to', 'do',
    'a', 'an', 'of', 'in', 'with', 'and', 'it', 'this', 'that',
  ]);
  const tokens = (text: string) =>
    (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => w.length >= 3 && !filler.has(w));
  const priorTokens = new Set(tokens(priorUserQuestion));
  const currentTokens = tokens(question);
  return currentTokens.length > 0 && currentTokens.some((t) => priorTokens.has(t));
}

export function routeCopilotQuestion(
  question: string,
  history: ConversationMessage[],
  mode: CopilotChatMode = 'auto'
): CopilotIntent {
  if (mode === 'career') return 'career';
  if (mode === 'notes') return 'notes';
  const dsaMatches = findDsaCurriculumEvidence(question, true);
  const specificProblem = isSpecificDsaProblemQuery(question, dsaMatches);
  if (mode === 'dsa') {
    return problemRequest.test(question) || specificProblem || /\bhint\b|\bwithout giving away\b/i.test(question)
      ? 'solve'
      : 'learn';
  }
  if (notesRequest.test(question)) return 'notes';
  if (personalCareer.test(question)) return 'career';
  const previous = history.at(-1);
  if (isEducationFollowUp(question) && previous?.role === 'assistant' && !isScopeRefusal(previous.content)) {
    const intent = previous.intent ?? 'career';
    return intent !== 'career' && problemRequest.test(question) ? 'solve' : intent;
  }
  return problemRequest.test(question) || specificProblem ? 'solve' : 'learn';
}

export async function answerCopilot(input: ConversationInput & { threadId: string; mode?: CopilotChatMode }) {
  const { userId, question, threadId, contextType = 'copilot', mode = 'auto' } = input;
  const history = await AIConversationService.getConversationHistory(userId, threadId);

  const dsaMatches = findDsaCurriculumEvidence(question, true);
  const hasDsaMatch = dsaMatches.length > 0;
  if (!isQuestionInPlutoScope(question, history, { hasCatalogMatch: hasDsaMatch })) {
    await AIConversationService.persistConversationTurn(
      userId,
      threadId,
      question,
      SCOPE_REFUSAL_MESSAGE,
      contextType,
      input.targetRole,
      undefined,
      undefined,
      { intent: 'learn', sources: [] },
    );
    return { answer: SCOPE_REFUSAL_MESSAGE, threadId, confidence: undefined, model: undefined, sources: [] };
  }

  const intent = contextType === 'copilot' ? routeCopilotQuestion(question, history, mode) : 'career';
  if (intent === 'career') {
    return { ...await AIConversationService.processQuestion({ ...input, conversationHistory: history }), sources: [] };
  }

  const previousQuestion = isEducationFollowUp(question)
    ? [...history].reverse().find(turn => turn.role === 'user' && !isEducationFollowUp(turn.content))?.content
    : undefined;
  const subject = intent === 'notes'
    ? notesSubjects.find(([pattern]) => pattern.test(previousQuestion ?? question))?.[1]
    : undefined;

  let lastNonRefusalAssistantIdx = -1;
  for (let i = history.length - 1; i >= 0; i -= 1) {
    const turn = history[i];
    if (turn?.role === 'assistant' && !isScopeRefusal(turn.content)) {
      lastNonRefusalAssistantIdx = i;
      break;
    }
  }
  const lastAssistant = lastNonRefusalAssistantIdx >= 0 ? history[lastNonRefusalAssistantIdx] : undefined;
  const hasImmediatePriorStudyTurn = Boolean(
    lastAssistant && (lastAssistant.intent === 'solve' || lastAssistant.intent === 'learn')
  );
  const unlockWalkthrough =
    intent === 'solve'
      ? hasImmediatePriorStudyTurn &&
        isExplicitWalkthroughRequest(question) &&
        isSameStudyTopic(question, history, lastNonRefusalAssistantIdx, dsaMatches)
      : true;
  const detail: 'hint' | 'walkthrough' = unlockWalkthrough ? 'walkthrough' : 'hint';

  const reply = await answerEducationQuestion(userId, {
    mode: intent,
    question,
    previousQuestion,
    subject,
    detail,
  }, { searchOfficial: true });
  const sources = reply.sources.map(({ id, title, handbook, href }) => ({ id, title, handbook, href }));
  await AIConversationService.persistConversationTurn(
    userId, threadId, question, reply.message, contextType, input.targetRole, undefined, undefined, { intent, sources },
  );
  return { answer: reply.message, threadId, confidence: undefined, model: undefined, sources };
}
