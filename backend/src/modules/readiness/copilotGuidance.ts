import type { CopilotIntent } from '../../db/models/aiConversation.model.js';
import { AIConversationService, type ConversationInput, type ConversationMessage } from '../ai/conversation/AIConversationService.js';
import { answerEducationQuestion, isEducationFollowUp } from './education/educationTutor.js';

const notesRequest = /\b(?:revision notes|study notes|notes on|notes (?:for|about)|revise)\b/i;
const personalCareer = /\b(?:my\s+(?:(?:devtrack|ats|dsa|readiness|placement)\s+)?(?:resume|profile|career|skills|projects?|roadmap|progress|readiness|score|weaknesses|interviews?)|(?:improve|fix|optimize)\s+(?:my\s+)?(?:resume|bullet\s*points?|ats)|ats score|am i ready for|placement ready|what (?:should i (?:learn|study|practice|build|focus on|work on)|topics should i practice)|what role fits me|what project should i|(?:dsa|career|study|learning) (?:improvement |practice )?plan|what is blocking my)\b/i;
const problemRequest = /\b(?:hint|solve|debug|walk(?:through|\s+(?:me\s+)?through)|leetcode|trace|dry run|failing test|fix (?:this|my) code)\b/i;
const notesSubjects: ReadonlyArray<readonly [RegExp, string]> = [
  [/\b(?:operating systems?|os)\b/i, 'operating-systems'],
  [/\b(?:dbms|databases?|sql)\b/i, 'dbms-sql'],
  [/\b(?:computer networks?|networking)\b/i, 'computer-networks'],
  [/\bsystem design\b/i, 'system-design'],
  [/\b(?:oops?|lld|low-level design)\b/i, 'oops-lld'],
  [/\b(?:dsa|data structures and algorithms)\b/i, 'dsa'],
];

export type CopilotChatMode = 'auto' | 'dsa' | 'career' | 'notes';

export function routeCopilotQuestion(
  question: string,
  history: ConversationMessage[],
  mode: CopilotChatMode = 'auto'
): CopilotIntent {
  if (mode === 'career') return 'career';
  if (mode === 'notes') return 'notes';
  if (mode === 'dsa') return problemRequest.test(question) || /\bhint\b|\bwithout giving away\b/i.test(question) ? 'solve' : 'learn';
  if (notesRequest.test(question)) return 'notes';
  if (personalCareer.test(question)) return 'career';
  const previous = history.at(-1);
  if (isEducationFollowUp(question) && previous?.role === 'assistant') {
    const intent = previous.intent ?? 'career';
    return intent !== 'career' && problemRequest.test(question) ? 'solve' : intent;
  }
  return problemRequest.test(question) ? 'solve' : 'learn';
}

export async function answerCopilot(input: ConversationInput & { threadId: string; mode?: CopilotChatMode }) {
  const { userId, question, threadId, contextType = 'copilot', mode = 'auto' } = input;
  const history = await AIConversationService.getConversationHistory(userId, threadId);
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
  const wantsHint = /\bhint\b|\bwithout giving away\b|\bno spoiler\b/i.test(question);
  const reply = await answerEducationQuestion(userId, {
    mode: intent,
    question,
    previousQuestion,
    subject,
    detail: wantsHint ? 'hint' : 'walkthrough',
  }, { searchOfficial: true });
  const sources = reply.sources.map(({ id, title, handbook, href }) => ({ id, title, handbook, href }));
  await AIConversationService.persistConversationTurn(
    userId, threadId, question, reply.message, contextType, input.targetRole, undefined, undefined, { intent, sources },
  );
  return { answer: reply.message, threadId, confidence: undefined, model: undefined, sources };
}
