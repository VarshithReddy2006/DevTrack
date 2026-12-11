import { useEffect, useState } from 'react';
import { TOPIC_CATALOG } from './dsaTopicCatalog';
import type { DsaIntelligenceResponse } from './services/dsaIntelligenceService';

const alternatives: Record<string, [string, string]> = {
  arrays: ['Maximum Average Subarray I', 'Minimum Window Substring'],
  hashing: ['Valid Anagram', 'Subarray Sum Equals K'],
  strings: ['Valid Palindrome', 'Decode String'],
  linkedList: ['Reverse Linked List', 'Reverse Nodes in k-Group'],
  stack: ['Valid Parentheses', 'Largest Rectangle in Histogram'],
  queue: ['Number of Recent Calls', 'Sliding Window Maximum'],
  trees: ['Maximum Depth of Binary Tree', 'Binary Tree Maximum Path Sum'],
  graphs: ['Find if Path Exists in Graph', 'Number of Islands'],
  heaps: ['Last Stone Weight', 'Find Median from Data Stream'],
  dp: ['Climbing Stairs', 'Edit Distance'],
  greedy: ['Assign Cookies', 'Jump Game II'],
  binarySearch: ['Binary Search', 'Median of Two Sorted Arrays'],
  backtracking: ['Binary Watch', 'N-Queens'],
  recursion: ['Merge Two Sorted Lists', 'Sort List'],
};

const mediumAlternatives = new Set(['hashing', 'strings', 'graphs', 'greedy', 'recursion']);

export const practiceQuestions = Object.entries(TOPIC_CATALOG).flatMap(([topic, entry]) => {
  const [intro, challenge] = alternatives[topic];
  return [
    { ...entry.curatedProblem, id: 'leetcode:' + entry.curatedProblem.url.split('/')[4], topic },
    ...[intro, challenge].map((title, index) => {
      const slug = title.toLowerCase().replace(/ /g, '-');
      return {
        id: 'leetcode:' + slug,
        title,
        topic,
        url: 'https://leetcode.com/problems/' + slug + '/',
        difficulty: index === 0 ? 'Easy' : mediumAlternatives.has(topic) ? 'Medium' : 'Hard',
      };
    }),
  ];
});

type PracticeMemory = { active?: string; topic?: string; skipped: string[]; solved: string[] };
function readPractice(key: string): PracticeMemory {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (Array.isArray(saved?.skipped) && Array.isArray(saved?.solved)) return saved;
  } catch {
    // Practice remains available when browser storage is disabled.
  }
  return { skipped: [], solved: [] };
}

export function useDsaPractice(userId: string | undefined, data: DsaIntelligenceResponse) {
  const key = 'devtrack:dsa-practice-v1:' + userId;
  const [memory, setMemory] = useState(() => readPractice(key));
  const topics = [...data.weakTopics, ...data.strongTopics];
  const priority = [...new Set([...data.nextTopics, ...data.weakTopics.map(topic => topic.topic), ...Object.keys(TOPIC_CATALOG)])];
  const excluded = new Set([...(data.solvedProblemKeys ?? []), ...memory.skipped, ...memory.solved]);

  const isExperiencedSolver =
    (data.difficultyDistribution.medium ?? 0) + (data.difficultyDistribution.hard ?? 0) >= 40 ||
    (data.difficultyDistribution.total ?? 0) >= 100;

  const questions = priority.flatMap(topic => {
    const evidence = topics.find(row => row.topic === topic);
    const solved = evidence?.solved ?? 0;
    const order = (evidence?.difficulty?.medium ?? 0) >= 8
      ? ['Hard', 'Medium', 'Easy']
      : (solved >= 3 || isExperiencedSolver)
        ? ['Medium', 'Hard', 'Easy']
        : ['Easy', 'Medium', 'Hard'];
    return practiceQuestions.filter(question => question.topic === topic && !excluded.has(question.id))
      .sort((a, b) => order.indexOf(a.difficulty) - order.indexOf(b.difficulty));
  });
  const assigned = questions.find(question => question.id === memory.active) ?? questions.find(question => question.topic === memory.topic) ?? questions[0];

  useEffect(() => {
    if (assigned?.id && assigned.id !== memory.active) {
      setMemory(current => ({ ...current, active: assigned.id, topic: undefined }));
    }
  }, [assigned?.id, memory.active]);

  useEffect(() => {
    if (!userId) return;
    try {
      localStorage.setItem(key, JSON.stringify(memory));
    } catch {
      // In-memory assignments are still usable.
    }
  }, [key, memory, userId]);

  return {
    assigned,
    priority: priority.filter(topic => questions.some(question => question.topic === topic)),
    canSwap: questions.length > 1,
    select(topic: string) {
      const question = questions.find(item => item.topic === topic);
      if (question) setMemory(current => ({ ...current, active: question.id }));
    },
    dismiss(reason: 'skipped' | 'solved') {
      if (!assigned) return;
      setMemory(current => ({ ...current, active: undefined, topic: assigned.topic, [reason]: [...current[reason], assigned.id] }));
    },
  };
}

