import type { CanonicalProblem } from './types.js';

const lc = (slug: string) => `https://leetcode.com/problems/${slug}/`;

const p = (
  id: string,
  title: string,
  difficulty: CanonicalProblem['difficulty'],
  leetcodeSlug: string,
  englishHint: string,
  patternIds: string[],
  level: CanonicalProblem['level'] = 4,
  isEssential = true
): CanonicalProblem => ({
  id,
  title,
  difficulty,
  leetcodeUrl: lc(leetcodeSlug),
  englishHint,
  isEssential,
  level,
  patternIds,
});

export const STAGE3_AND_4_PROBLEMS: CanonicalProblem[] = [
  // ── 13. Trees ──
  p(
    'binary-tree-inorder-traversal',
    'Binary Tree Inorder Traversal',
    'Easy',
    'binary-tree-inorder-traversal',
    'Visit left subtree, record root, then visit right subtree; iteratively, keep pushing left children onto a stack before popping and stepping right.',
    ['trees-traversals'],
    1
  ),
  p(
    'binary-tree-level-order-traversal',
    'Binary Tree Level Order Traversal',
    'Medium',
    'binary-tree-level-order-traversal',
    'Snapshot the current queue length at the start of each iteration so you process exactly one tree level per batch.',
    ['trees-traversals'],
    2
  ),
  p(
    'binary-tree-zigzag-level-order',
    'Binary Tree Zigzag Level Order Traversal',
    'Medium',
    'binary-tree-zigzag-level-order-traversal',
    'Run standard level-order BFS and simply place values from right-to-left (or reverse the level array) on odd-numbered levels.',
    ['trees-traversals'],
    2
  ),
  p(
    'binary-tree-right-side-view',
    'Binary Tree Right Side View',
    'Medium',
    'binary-tree-right-side-view',
    'In level-order BFS, the last node popped at each level is visible from the right; in DFS, visit right child before left and record the first node seen at each depth.',
    ['trees-views'],
    2
  ),
  p(
    'vertical-order-traversal',
    'Vertical Order Traversal of a Binary Tree',
    'Hard',
    'vertical-order-traversal-of-a-binary-tree',
    'Assign every node coordinates (row, col): going left gives (row+1, col-1) and right gives (row+1, col+1), then sort by col, row, and value.',
    ['trees-views'],
    4
  ),
  p(
    'maximum-depth-of-binary-tree',
    'Maximum Depth of Binary Tree',
    'Easy',
    'maximum-depth-of-binary-tree',
    'The depth of a subtree is 1 + max(depth(left), depth(right)), with 0 for a null node.',
    ['trees-fundamentals', 'trees-patterns-lca'],
    1
  ),
  p(
    'diameter-of-binary-tree',
    'Diameter of Binary Tree',
    'Easy',
    'diameter-of-binary-tree',
    'At each node, the longest path passing THROUGH it is leftHeight + rightHeight; update a global maximum while returning 1 + max(leftHeight, rightHeight) upward.',
    ['trees-patterns-lca'],
    2
  ),
  p(
    'balanced-binary-tree',
    'Balanced Binary Tree',
    'Easy',
    'balanced-binary-tree',
    'Return -1 from your height helper as soon as any subtree has |leftHeight - rightHeight| > 1 so unbalanced trees short-circuit in O(N).',
    ['trees-fundamentals', 'trees-patterns-lca'],
    2
  ),
  p(
    'binary-tree-maximum-path-sum',
    'Binary Tree Maximum Path Sum',
    'Hard',
    'binary-tree-maximum-path-sum',
    'Clamp negative child contributions to 0 using max(0, gain); update global max with leftGain + node.val + rightGain, but return only node.val + max(leftGain, rightGain) upward.',
    ['trees-patterns-lca'],
    4
  ),
  p(
    'lowest-common-ancestor',
    'Lowest Common Ancestor of a Binary Tree',
    'Medium',
    'lowest-common-ancestor-of-a-binary-tree',
    'If the current node is p or q (or null), return it; otherwise search left and right—if both sides return non-null, the current node is the LCA.',
    ['trees-patterns-lca'],
    3
  ),
  p(
    'construct-binary-tree-preorder-inorder',
    'Construct Binary Tree from Preorder and Inorder Traversal',
    'Medium',
    'construct-binary-tree-from-preorder-and-inorder-traversal',
    'The next element in Preorder is always the subtree root; locate that root in Inorder (via a HashMap) to know the exact size of its left subtree.',
    ['trees-patterns-lca'],
    3
  ),
  p(
    'serialize-and-deserialize-binary-tree',
    'Serialize and Deserialize Binary Tree',
    'Hard',
    'serialize-and-deserialize-binary-tree',
    'Encode null children explicitly with a marker like "#" in Preorder or BFS so the exact tree structure can be rebuilt unambiguously.',
    ['trees-patterns-lca'],
    4
  ),
  p(
    'all-nodes-distance-k',
    'All Nodes Distance K in Binary Tree',
    'Medium',
    'all-nodes-distance-k-in-binary-tree',
    'First record a parent pointer for every node using DFS/BFS, then run a standard undirected BFS starting from target up to distance K.',
    ['trees-patterns-lca', 'graphs-traversal'],
    4
  ),
  p(
    'validate-binary-search-tree',
    'Validate Binary Search Tree',
    'Medium',
    'validate-binary-search-tree',
    'Checking only immediate children is not enough—pass strict (minBound, maxBound) intervals down recursively so every descendant stays valid.',
    ['trees-bst'],
    3
  ),
  p(
    'kth-smallest-element-bst',
    'Kth Smallest Element in a BST',
    'Medium',
    'kth-smallest-element-in-a-bst',
    'An Inorder traversal visits BST nodes in strictly ascending sorted order; stop as soon as you visit the Kth node.',
    ['trees-bst', 'trees-traversals'],
    2
  ),

  // ── 14. Graphs ──
  p(
    'number-of-islands',
    'Number of Islands',
    'Medium',
    'number-of-islands',
    'Scan the grid; whenever you hit unvisited land ("1"), increment island count and flood-fill all connected land cells using DFS or BFS.',
    ['graphs-traversal'],
    1
  ),
  p(
    'clone-graph',
    'Clone Graph',
    'Medium',
    'clone-graph',
    'Use a HashMap from original node to cloned node so cycles do not cause infinite recursion and shared neighbors point to the same clone.',
    ['graphs-traversal'],
    2
  ),
  p(
    'rotting-oranges',
    'Rotting Oranges',
    'Medium',
    'rotting-oranges',
    'Push ALL initially rotten oranges into the queue at minute 0 for a multi-source BFS; each level represents one minute elapsed.',
    ['graphs-traversal'],
    2
  ),
  p(
    'pacific-atlantic-water-flow',
    'Pacific Atlantic Water Flow',
    'Medium',
    'pacific-atlantic-water-flow',
    'Instead of flowing from every cell to the oceans, start DFS/BFS inward from the Pacific borders and Atlantic borders climbing uphill (>= height), then intersect both reachable sets.',
    ['graphs-traversal'],
    3
  ),
  p(
    'surrounded-regions',
    'Surrounded Regions',
    'Medium',
    'surrounded-regions',
    'Any "O" connected to the grid border cannot be surrounded; mark border-connected "O"s as safe first, flip remaining "O"s to "X", then restore safe cells.',
    ['graphs-traversal'],
    3
  ),
  p(
    'course-schedule-ii',
    'Course Schedule II',
    'Medium',
    'course-schedule-ii',
    'Compute indegrees for all courses, enqueue indegree-0 courses (Kahn’s topological sort), and reduce neighbors’ indegrees as you pop.',
    ['graphs-properties-topo'],
    3
  ),
  p(
    'find-eventual-safe-states',
    'Find Eventual Safe States',
    'Medium',
    'find-eventual-safe-states',
    'Reverse the directed edges so terminal nodes (outdegree 0) become indegree-0 sources, then run Kahn’s topological sort.',
    ['graphs-properties-topo'],
    4
  ),
  p(
    'is-graph-bipartite',
    'Is Graph Bipartite?',
    'Medium',
    'is-graph-bipartite',
    '2-color every connected component using BFS/DFS; if an edge connects two nodes of the same color, the graph is not bipartite.',
    ['graphs-properties-topo'],
    3
  ),
  p(
    'word-ladder',
    'Word Ladder',
    'Hard',
    'word-ladder',
    'Run BFS from beginWord where each step tries changing one letter a–z and checks membership in a HashSet of unused words.',
    ['graphs-traversal', 'graphs-shortest-path'],
    4
  ),
  p(
    'network-delay-time',
    'Network Delay Time',
    'Medium',
    'network-delay-time',
    'Edge weights are non-negative, so run Dijkstra’s algorithm with a min-heap from source K and return the maximum shortest distance across all nodes.',
    ['graphs-shortest-path'],
    3
  ),
  p(
    'cheapest-flights-within-k-stops',
    'Cheapest Flights Within K Stops',
    'Medium',
    'cheapest-flights-within-k-stops',
    'Run Bellman-Ford for K + 1 iterations, relaxing edges against a snapshot copy of the previous round’s distances so paths do not exceed K stops in one round.',
    ['graphs-shortest-path'],
    4
  ),
  p(
    'path-with-minimum-effort',
    'Path With Minimum Effort',
    'Medium',
    'path-with-minimum-effort',
    'Treat each cell as a graph node where edge cost is |h1 - h2| and path cost is max edge along the path; Dijkstra’s min-heap finds the minimum bottleneck effort.',
    ['graphs-shortest-path'],
    4
  ),
  p(
    'min-cost-to-connect-all-points',
    'Min Cost to Connect All Points',
    'Medium',
    'min-cost-to-connect-all-points',
    'Build a Minimum Spanning Tree over all N points using Prim’s or Kruskal’s algorithm with Manhattan distance.',
    ['graphs-mst-dsu'],
    3
  ),
  p(
    'accounts-merge',
    'Accounts Merge',
    'Medium',
    'accounts-merge',
    'Map each email to the first account index that owns it, union accounts sharing any email via Disjoint Set Union, then group and sort emails per root.',
    ['graphs-mst-dsu'],
    4
  ),
  p(
    'redundant-connection',
    'Redundant Connection',
    'Medium',
    'redundant-connection',
    'Process edges one by one with Disjoint Set Union; the first edge whose endpoints already share the same root creates a cycle.',
    ['graphs-mst-dsu'],
    3
  ),
  p(
    'critical-connections-in-a-network',
    'Critical Connections in a Network',
    'Hard',
    'critical-connections-in-a-network',
    'Use Tarjan’s Bridge-Finding DFS tracking discovery time `tin[u]` and lowest reachable ancestor `low[u]`; an edge (u, v) is a bridge iff `low[v] > tin[u]`.',
    ['graphs-scc-bridges'],
    4
  ),
  p(
    'reconstruct-itinerary',
    'Reconstruct Itinerary',
    'Hard',
    'reconstruct-itinerary',
    'Sort outgoing destinations lexicographically and run Hierholzer’s Eulerian path DFS, appending each airport in postorder and reversing at the end.',
    ['graphs-scc-bridges', 'adv-graphs-flow-euler'],
    4
  ),

  // ── 15. Dynamic Programming ──
  p(
    'climbing-stairs',
    'Climbing Stairs',
    'Easy',
    'climbing-stairs',
    'The number of ways to reach step i equals ways(i - 1) + ways(i - 2), which compresses to just two rolling variables.',
    ['dp-foundations-1d'],
    1
  ),
  p(
    'house-robber',
    'House Robber',
    'Medium',
    'house-robber',
    'At each house i, choose max(skip it = dp[i-1], rob it = nums[i] + dp[i-2]).',
    ['dp-foundations-1d'],
    2
  ),
  p(
    'house-robber-ii',
    'House Robber II',
    'Medium',
    'house-robber-ii',
    'Since first and last houses are adjacent in a circle, run linear House Robber twice—once on nums[0..n-2] and once on nums[1..n-1]—and take the maximum.',
    ['dp-foundations-1d'],
    3
  ),
  p(
    'unique-paths',
    'Unique Paths',
    'Medium',
    'unique-paths',
    'Ways to reach cell (r, c) is ways(r - 1, c) + ways(r, c - 1), which compresses to a single 1D row array.',
    ['dp-2d-grid'],
    2
  ),
  p(
    'minimum-path-sum',
    'Minimum Path Sum',
    'Medium',
    'minimum-path-sum',
    'Each cell adds its own cost to min(topCell, leftCell); handle row 0 and col 0 boundary edges carefully.',
    ['dp-2d-grid'],
    2
  ),
  p(
    'triangle',
    'Triangle',
    'Medium',
    'triangle',
    'Work bottom-up from the second-to-last row to the top so dp[j] = triangle[r][j] + min(dp[j], dp[j + 1]) without extra edge checks.',
    ['dp-2d-grid'],
    3
  ),
  p(
    'coin-change',
    'Coin Change',
    'Medium',
    'coin-change',
    'Unbounded knapsack: dp[amount] = min(dp[amount], 1 + dp[amount - coin]) across every coin <= amount.',
    ['dp-knapsack'],
    3
  ),
  p(
    'partition-equal-subset-sum',
    'Partition Equal Subset Sum',
    'Medium',
    'partition-equal-subset-sum',
    'Check if total sum is even; if so, solve 0/1 Subset Sum for target = total / 2 iterating capacity backward so each element is used at most once.',
    ['dp-knapsack'],
    3
  ),
  p(
    'target-sum',
    'Target Sum',
    'Medium',
    'target-sum',
    'Split into positive subset P and negative subset N: P - N = target and P + N = total implies P = (total + target) / 2, reducing to Subset Sum Count.',
    ['dp-knapsack'],
    4
  ),
  p(
    'longest-increasing-subsequence',
    'Longest Increasing Subsequence',
    'Medium',
    'longest-increasing-subsequence',
    'O(N^2) DP compares every j < i; for O(N log N), maintain a `tails` array and binary search the first tail >= num to replace.',
    ['dp-subsequence'],
    3
  ),
  p(
    'longest-common-subsequence',
    'Longest Common Subsequence',
    'Medium',
    'longest-common-subsequence',
    'If s1[i] === s2[j], answer is 1 + dp[i-1][j-1]; otherwise take max(dp[i-1][j], dp[i][j-1]).',
    ['dp-string'],
    3
  ),
  p(
    'edit-distance',
    'Edit Distance',
    'Medium',
    'edit-distance',
    'If characters match, take diagonal dp[i-1][j-1]; otherwise take 1 + min(insert dp[i][j-1], delete dp[i-1][j], replace dp[i-1][j-1]).',
    ['dp-string'],
    4
  ),
  p(
    'distinct-subsequences',
    'Distinct Subsequences',
    'Hard',
    'distinct-subsequences',
    'You can always skip s[i] (dp[i-1][j]); when s[i] === t[j], you can ALSO match it (add dp[i-1][j-1]).',
    ['dp-string'],
    4
  ),
  p(
    'best-time-buy-sell-stock-cooldown',
    'Best Time to Buy and Sell Stock with Cooldown',
    'Medium',
    'best-time-to-buy-and-sell-stock-with-cooldown',
    'Model three states per day: holding stock, just sold (cooldown), or ready to buy; write transitions cleanly between these states.',
    ['dp-stock-state-machine'],
    3
  ),
  p(
    'burst-balloons',
    'Burst Balloons',
    'Hard',
    'burst-balloons',
    'Think in reverse: choose which balloon k in (left..right) is burst LAST so its adjacent neighbors are guaranteed to be left - 1 and right + 1.',
    ['dp-interval-partition'],
    4
  ),
  p(
    'minimum-cost-to-cut-a-stick',
    'Minimum Cost to Cut a Stick',
    'Hard',
    'minimum-cost-to-cut-a-stick',
    'Pad cuts with 0 and n, sort them, and run interval DP over cut range [i..j] trying each intermediate cut k as the first cut in that segment.',
    ['dp-interval-partition'],
    4
  ),
  p(
    'house-robber-iii',
    'House Robber III',
    'Medium',
    'house-robber-iii',
    'Postorder Tree DP returning a pair (robRoot, skipRoot) from each subtree so parent decisions combine child states in O(N).',
    ['dp-tree-dag-game'],
    4
  ),

  // ── Stage 4 — Advanced DSA ──
  p(
    'implement-trie',
    'Implement Trie (Prefix Tree)',
    'Medium',
    'implement-trie-prefix-tree',
    'Each node stores a 26-slot children map and an `isEnd` flag; walk character by character for insert, search, and startsWith in O(L).',
    ['tries-prefix-trees'],
    2
  ),
  p(
    'design-add-and-search-words',
    'Design Add and Search Words Data Structure',
    'Medium',
    'design-add-and-search-words-data-structure',
    'Walk the Trie normally for concrete letters, and branch recursively across all existing children whenever encountering the "." wildcard.',
    ['tries-prefix-trees'],
    3
  ),
  p(
    'word-search-ii',
    'Word Search II',
    'Hard',
    'word-search-ii',
    'Insert all dictionary words into a Trie first, then run one grid DFS from each cell following matching Trie children and pruning matched leaf branches.',
    ['tries-prefix-trees', 'backtracking-grid'],
    4
  ),
  p(
    'maximum-xor-of-two-numbers',
    'Maximum XOR of Two Numbers in an Array',
    'Medium',
    'maximum-xor-of-two-numbers-in-an-array',
    'Insert all 31-bit binary representations into a Binary Trie from MSB to LSB, then greedily walk the opposite bit (1 - b) at each level.',
    ['tries-binary-xor', 'bits-xor-properties'],
    4
  ),
  p(
    'range-sum-query-mutable',
    'Range Sum Query - Mutable',
    'Medium',
    'range-sum-query-mutable',
    'Maintain either a Fenwick Tree (BIT) or Segment Tree so both point updates and prefix/range sums run in O(log N).',
    ['segment-trees-core', 'fenwick-trees-core'],
    3
  ),
  p(
    'longest-happy-prefix',
    'Longest Happy Prefix',
    'Hard',
    'longest-happy-prefix',
    'Compute the KMP LPS (prefix) array for the string; the final entry lps[n - 1] directly gives the longest proper prefix that is also a suffix.',
    ['adv-strings-suffix-automata', 'strings-matching-kmp'],
    4
  ),
];
