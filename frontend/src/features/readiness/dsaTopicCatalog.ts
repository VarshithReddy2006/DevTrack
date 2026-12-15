export interface CuratedProblemRecommendation {
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  url: string;
}

export interface TopicCatalogEntry {
  label: string;
  curatedProblem: CuratedProblemRecommendation;
}

export const TOPIC_CATALOG: Record<string, TopicCatalogEntry> = {
  arrays: {
    label: 'Arrays & Sliding Window',
    curatedProblem: {
      title: 'Longest Substring Without Repeating Characters',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/longest-substring-without-repeating-characters/',
    },
  },
  hashing: {
    label: 'Hashing & Maps',
    curatedProblem: {
      title: 'Group Anagrams',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/group-anagrams/',
    },
  },
  strings: {
    label: 'Strings',
    curatedProblem: {
      title: 'Longest Palindromic Substring',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/longest-palindromic-substring/',
    },
  },
  linkedList: {
    label: 'Linked Lists',
    curatedProblem: {
      title: 'LRU Cache',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/lru-cache/',
    },
  },
  stack: {
    label: 'Stacks',
    curatedProblem: {
      title: 'Daily Temperatures',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/daily-temperatures/',
    },
  },
  queue: {
    label: 'Queues',
    curatedProblem: {
      title: 'Design Circular Queue',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/design-circular-queue/',
    },
  },
  trees: {
    label: 'Trees & Tries',
    curatedProblem: {
      title: 'Binary Tree Level Order Traversal',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/binary-tree-level-order-traversal/',
    },
  },
  graphs: {
    label: 'Graphs & Traversal',
    curatedProblem: {
      title: 'Course Schedule',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/course-schedule/',
    },
  },
  heaps: {
    label: 'Heaps & Priority Queues',
    curatedProblem: {
      title: 'Top K Frequent Elements',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/top-k-frequent-elements/',
    },
  },
  dp: {
    label: 'Dynamic Programming',
    curatedProblem: {
      title: 'Coin Change',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/coin-change/',
    },
  },
  greedy: {
    label: 'Greedy Algorithms',
    curatedProblem: {
      title: 'Jump Game',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/jump-game/',
    },
  },
  binarySearch: {
    label: 'Binary Search',
    curatedProblem: {
      title: 'Search in Rotated Sorted Array',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/search-in-rotated-sorted-array/',
    },
  },
  backtracking: {
    label: 'Backtracking',
    curatedProblem: {
      title: 'Combination Sum',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/combination-sum/',
    },
  },
  recursion: {
    label: 'Recursion & Divide-and-Conquer',
    curatedProblem: {
      title: 'K-th Symbol in Grammar',
      difficulty: 'Medium',
      url: 'https://leetcode.com/problems/k-th-symbol-in-grammar/',
    },
  },
};

export function formatTopicLabel(topic: string): string {
  return TOPIC_CATALOG[topic]?.label ?? topic;
}
