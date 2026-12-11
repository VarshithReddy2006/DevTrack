import { afterEach, expect, it, vi } from 'vitest';
import { AIConversationService, type ConversationMessage } from '../ai/conversation/AIConversationService.js';
import { answerCopilot, routeCopilotQuestion } from './copilotGuidance.js';

afterEach(() => vi.restoreAllMocks());

it.each([
  ['Explain binary tree level-order traversal', 'learn'],
  ['Give me a hint for binary search', 'solve'],
  ['Show revision notes on TCP congestion control', 'notes'],
  ['What should I practice based on my DSA progress?', 'career'],
  ['Calculate (2 + 5) * 3', 'learn'],
])('routes %s from the same chat', (question, expected) => {
  expect(routeCopilotQuestion(question, [])).toBe(expected);
});

it('uses stored context for study follow-ups and can switch to career guidance', async () => {
  const timestamp = new Date();
  const history: ConversationMessage[] = [
    { role: 'user', content: 'Explain binary tree level-order traversal', timestamp },
    { role: 'assistant', content: 'Use a queue.', timestamp, intent: 'learn' },
  ];
  vi.spyOn(AIConversationService, 'getConversationHistory').mockResolvedValue(history);
  const save = vi.spyOn(AIConversationService, 'persistConversationTurn').mockResolvedValue();
  const career = vi.spyOn(AIConversationService, 'processQuestion').mockResolvedValue({ answer: 'Practice trees.' } as Awaited<ReturnType<typeof AIConversationService.processQuestion>>);
  const thread = { userId: 'copilot-test', threadId: 'career-copilot' };
  const study = await answerCopilot({ ...thread, question: 'What about its time complexity?' });
  expect(study.answer).toContain('O(N)');
  expect(study.sources[0]?.href).toContain('subject=dsa');
  expect(save).toHaveBeenCalledWith(thread.userId, thread.threadId, expect.any(String), study.answer,
    'copilot', undefined, undefined, undefined, { intent: 'learn', sources: study.sources });
  expect(career).not.toHaveBeenCalled();
  expect((await answerCopilot({ ...thread, question: 'Am I placement ready?' })).answer).toBe('Practice trees.');
  expect(career).toHaveBeenCalledWith(expect.objectContaining({ ...thread, conversationHistory: history }));
});
