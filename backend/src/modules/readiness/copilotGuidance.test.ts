import { afterEach, expect, it, vi } from 'vitest';
import { AIConversationService, type ConversationMessage } from '../ai/conversation/AIConversationService.js';
import { answerCopilot, routeCopilotQuestion } from './copilotGuidance.js';

afterEach(() => vi.restoreAllMocks());

it.each([
  ['Explain binary tree level-order traversal', 'learn'],
  ['Give me a hint for binary search', 'solve'],
  ['Show revision notes on TCP congestion control', 'notes'],
  ['What should I practice based on my DSA progress?', 'career'],
  ['Based on my DevTrack progress, what should I work on next?', 'career'],
  ['Explain binary search and cite the handbook if you use it', 'learn'],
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
  expect(study.sources[0]?.href).toContain('ocw.mit.edu');
  expect(save).toHaveBeenCalledWith(thread.userId, thread.threadId, expect.any(String), study.answer,
    'copilot', undefined, undefined, undefined, { intent: 'learn', sources: study.sources });
  expect(career).not.toHaveBeenCalled();
  expect((await answerCopilot({ ...thread, question: 'Can you give me a small example?' })).sources[0]?.href)
    .toContain('ocw.mit.edu');
  expect((await answerCopilot({ ...thread, question: 'Am I placement ready?' })).answer).toBe('Practice trees.');
  expect(career).toHaveBeenCalledWith(expect.objectContaining({ ...thread, conversationHistory: history }));
});

it('grounds Explain in Chat DSA questions in the DSA V2 curriculum with non-spoiler hints', async () => {
  vi.spyOn(AIConversationService, 'getConversationHistory').mockResolvedValue([]);
  vi.spyOn(AIConversationService, 'persistConversationTurn').mockResolvedValue();

  const res = await answerCopilot({
    userId: 'dsa-user-1',
    threadId: 'career-copilot',
    mode: 'dsa',
    question: 'Explain the intuition and thinking approach (without giving away full code) for "Maximum Subarray" (Medium) using the Kadane\'s Algorithm pattern.',
  });

  expect(res.answer.length).toBeGreaterThan(20);
  expect(res.sources.some((s) => s.id === 'dsa-problem-maximum-subarray')).toBe(true);
});

it('routes resume/ATS questions to career in auto mode and ranks specific BST/Kadane DSA matches accurately', async () => {
  expect(routeCopilotQuestion('How can I improve my resume bullet points and ATS score?', [], 'auto')).toBe('career');

  vi.spyOn(AIConversationService, 'getConversationHistory').mockResolvedValue([]);
  vi.spyOn(AIConversationService, 'persistConversationTurn').mockResolvedValue();

  const bstRes = await answerCopilot({
    userId: 'dsa-user-1',
    threadId: 'career-copilot',
    mode: 'auto',
    question: 'How do you validate a Binary Search Tree using min/max bounds?',
  });
  expect(bstRes.sources[0]?.id).toBe('dsa-problem-validate-binary-search-tree');

  const kadaneRes = await answerCopilot({
    userId: 'dsa-user-1',
    threadId: 'career-copilot',
    mode: 'auto',
    question: "Explain Kadane's algorithm and when to use prefix sums vs sliding window",
  });
  expect(kadaneRes.sources[0]?.id).toContain('kadane');
});
