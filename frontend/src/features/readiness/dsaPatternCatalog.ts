import type { RevisionSubjectEntry } from '../../services/readinessService';

export const STRIVER_A2Z_SHEET_URL =
  'https://takeuforward.org/strivers-a2z-dsa-course/strivers-a2z-dsa-course-sheet-2/';
export const STRIVER_SDE_SHEET_URL =
  'https://takeuforward.org/interviews/strivers-sde-sheet-top-coding-interview-problems/';

export interface StriverProblem {
  id: string;
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  pattern: string;
  optimalComplexity: string;
  sheet: 'Striver A2Z' | 'Striver SDE' | 'A2Z & SDE';
  sheetUrl: string;
}

export interface DsaSubtopicPattern {
  id: string;
  step: number;
  title: string;
  topicAliases: string[];
  triggers: string[];
  internals: string;
  timeComplexity: string;
  spaceComplexity: string;
  pitfalls: string[];
  codeTemplate: string;
  striverProblems: StriverProblem[];
}

export interface DsaParentModule {
  id: string;
  order: number;
  title: string;
  shortTitle: string;
  tagline: string;
  accentHex: string;
  stripeColor: string;
  estimatedMinutes: number;
  pdfPageRange: string;
  topicKeys: string[];
  youtubeUrl: string;
  youtubeLabel: string;
  searchUrl: string;
  searchLabel: string;
  subtopics: DsaSubtopicPattern[];
}

export const DSA_FALLBACK_REVISION_ENTRY: RevisionSubjectEntry = {
  slug: 'dsa',
  title: 'Data Structures & Algorithms',
  subtitle:
    'Arrays & Sliding Window · Binary Search · Strings & LL · Stacks/Heaps · Trees/Tries · Graphs, Greedy & DP',
  summary:
    'Systematic Parent -> Subtopic algorithmic handbook covering rotations, two pointers, sliding windows, prefix sums, monotonic binary search on answer, KMP & LRU Cache, monotonic stacks & two-heaps median, Morris & bitwise XOR tries, Kahn/DSU/Dijkstra graphs, greedy proofs & Striver A2Z/SDE DP templates.',
  accentHex: '#4F46E5',
  gradientFrom: '#EEF2FF',
  gradientTo: '#E0E7FF',
  level: 'Foundational -> Advanced',
  estimatedMinutes: 350,
  pageCount: 25,
  moduleCount: 6,
  diagramCount: 12,
  qaCount: 36,
  downloadFilename: 'DevTrack-DSA-Revision-Notes.pdf',
  workspaceRoute: '/readiness/dsa?tab=patterns',
  modules: [],
  curatedLinks: [
    {
      title: 'takeUforward — Striver A2Z DSA & SDE Sheet Video Playlists',
      channelOrSource: 'takeUforward (@takeUforward)',
      url: 'https://www.youtube.com/@takeUforward',
      kind: 'verified',
      moduleFocus: 'Modules 1–6: Complete A2Z & SDE Playlists',
      description: 'Official Striver channel matching takeuforward.org A2Z & SDE Sheets.',
    },
    {
      title: 'NeetCode — Visual DSA Pattern Walkthroughs',
      channelOrSource: 'NeetCode (@NeetCode)',
      url: 'https://www.youtube.com/@NeetCode',
      kind: 'verified',
      moduleFocus: 'Modules 1–6: Sliding Window, Graphs, Backtracking & DP',
      description: 'Concise whiteboard intuition and optimal coding templates.',
    },
    {
      title: 'Abdul Bari — Algorithms, Divide & Conquer and KMP',
      channelOrSource: 'Abdul Bari (@abdul_bari)',
      url: 'https://www.youtube.com/@abdul_bari',
      kind: 'verified',
      moduleFocus: 'Modules 2, 3 & 6',
      description: 'Deep algorithmic proofs spanning MergeSort, KMP & Greedy/DP.',
    },
    {
      title: 'William Fiset — Binary Heaps, DSU & Graph Shortest Paths',
      channelOrSource: 'William Fiset (@WilliamFiset-videos)',
      url: 'https://www.youtube.com/@WilliamFiset-videos',
      kind: 'verified',
      moduleFocus: 'Modules 4 & 6',
      description: 'Step-by-step graph, heap, and Union-Find animations.',
    },
  ],
};

export const DSA_PATTERN_MODULES: ReadonlyArray<DsaParentModule> = [
  {
    id: 'arrays-hashing',
    order: 1,
    title: 'Arrays & Hashing',
    shortTitle: 'Arrays & Hashing',
    tagline:
      'Basics & Rotations -> Two Pointers -> Sliding Window -> Prefix Sum & Difference -> Kadane & Intervals',
    accentHex: '#4F46E5',
    stripeColor: '#6366F1',
    estimatedMinutes: 55,
    pdfPageRange: 'pp. 2–5',
    topicKeys: ['arrays', 'hashing', 'sliding-window', 'two-pointers', 'prefix-sum', 'intervals', 'matrix'],
    youtubeUrl: 'https://www.youtube.com/@takeUforward',
    youtubeLabel: 'takeUforward (@takeUforward)',
    searchUrl:
      'https://www.youtube.com/results?search_query=prefix+sum+hashmap+sliding+window+striver',
    searchLabel: 'YouTube Search: Sliding Window & Prefix Sum',
    subtopics: [
      {
        id: 'arrays-basics-rotations',
        step: 1,
        title: 'Basics, Cyclic Rotations & In-Place Partitioning',
        topicAliases: ['arrays', 'array', 'matrix', 'hashing'],
        triggers: ['Rotate array by k steps in O(1)', 'Sort 0/1/2 DNF', 'Majority vote > N/2'],
        internals:
          'Triple slice reverse swaps blocks without auxiliary buffers (`rev(0,n-1) -> rev(0,k-1) -> rev(k,n-1)`). Dutch National Flag partitions three zones with `lo/mid/hi` pointers.',
        timeComplexity: 'O(N)',
        spaceComplexity: 'O(1)',
        pitfalls: [
          'Do not advance `mid` after swapping `a[mid]` with `a[hi]` in DNF — re-inspect the incoming value.',
          'Normalize `k %= n` before array rotation.',
        ],
        codeTemplate: `void rotateRight(vector<int>& a, int k) {
    int n = (int)a.size();
    k = ((k % n) + n) % n;
    reverse(a.begin(), a.end());
    reverse(a.begin(), a.begin() + k);
    reverse(a.begin() + k, a.end());
}`,
        striverProblems: [
          {
            id: 'striver-sort-colors',
            title: 'Sort Colors (0, 1, 2 Dutch National Flag)',
            difficulty: 'Medium',
            pattern: '3-Way Partition',
            optimalComplexity: 'O(N) · O(1)',
            sheet: 'Striver SDE',
            sheetUrl: STRIVER_SDE_SHEET_URL,
          },
          {
            id: 'striver-rotate-matrix',
            title: 'Rotate Image 90 Deg Clockwise',
            difficulty: 'Medium',
            pattern: 'Transpose + Reverse Rows',
            optimalComplexity: 'O(N^2) · O(1)',
            sheet: 'A2Z & SDE',
            sheetUrl: STRIVER_A2Z_SHEET_URL,
          },
        ],
      },
      {
        id: 'arrays-two-pointers',
        step: 2,
        title: 'Two Pointers (Converging & Write-Index)',
        topicAliases: ['two-pointers', 'two-pointer'],
        triggers: ['Sorted pair / triplet target sums', 'Container With Most Water', 'In-place deduplication'],
        internals:
          'Sorted arrays guarantee monotonic directional pruning: increment `l` if `sum < target` or decrement `r` if `sum > target`, eliminating `O(N)` combinations per step.',
        timeComplexity: 'O(N) or O(N log N) sorted',
        spaceComplexity: 'O(1)',
        pitfalls: [
          'Skip consecutive duplicate elements carefully in 3Sum/4Sum after sorting to prevent duplicate tuples.',
        ],
        codeTemplate: `// Two-Sum on sorted slice after sorting indices
while (l < r) {
    long sum = 1L * a[l] + a[r];
    if (sum == target) { ans.push_back({a[l], a[r]}); break; }
    if (sum < target) l++;
    else r--;
}`,
        striverProblems: [
          {
            id: 'striver-two-sum',
            title: 'Two Sum & 3Sum Closest / Triplets',
            difficulty: 'Medium',
            pattern: 'Sort + Converging Pointers',
            optimalComplexity: 'O(N^2) · O(1)',
            sheet: 'A2Z & SDE',
            sheetUrl: STRIVER_SDE_SHEET_URL,
          },
        ],
      },
      {
        id: 'arrays-sliding-window',
        step: 3,
        title: 'Sliding Window (Fixed & Variable)',
        topicAliases: ['sliding-window', 'slidingwindow'],
        triggers: ['Contiguous subarray / substring max length', 'Non-negative sum <= K', 'Longest unique substring'],
        internals:
          'Expand `r` monotonically each step; contract `l` whenever the window invariant breaks (or optimize using last-seen map jump). Total steps <= 2N.',
        timeComplexity: 'O(N)',
        spaceComplexity: 'O(min(N, Sigma))',
        pitfalls: [
          'Variable sliding window breaks when negative values exist in sum-equality constraints — switch to Prefix Sum + HashMap.',
        ],
        codeTemplate: `int lengthOfLongestSubstring(string s) {
    int last[256]; fill(begin(last), end(last), -1);
    int l = 0, best = 0;
    for (int r = 0; r < (int)s.size(); r++) {
        l = max(l, last[(unsigned char)s[r]] + 1);
        last[(unsigned char)s[r]] = r;
        best = max(best, r - l + 1);
    }
    return best;
}`,
        striverProblems: [
          {
            id: 'striver-longest-unique-substr',
            title: 'Longest Substring Without Repeating Characters',
            difficulty: 'Medium',
            pattern: 'Variable Sliding Window',
            optimalComplexity: 'O(N) · O(1)',
            sheet: 'Striver SDE',
            sheetUrl: STRIVER_SDE_SHEET_URL,
          },
        ],
      },
      {
        id: 'arrays-prefix-diff',
        step: 4,
        title: 'Prefix Sum, HashMap & Difference Arrays',
        topicAliases: ['prefix-sum', 'hashing'],
        triggers: ['Subarray sum == K with negative integers', 'Range increment updates [L, R] += V', 'Subarray XOR == K'],
        internals:
          'Seed `{0: 1}` (or `{0: -1}` for max length) before scanning. Difference array performs `diff[L] += V, diff[R+1] -= V` and rebuilds values in a single final sweep.',
        timeComplexity: 'O(N + Q)',
        spaceComplexity: 'O(N)',
        pitfalls: [
          'Forgetting `{0: 1}` misses every matching prefix starting at index 0.',
          'Accumulate prefixes in 64-bit ints to prevent overflow.',
        ],
        codeTemplate: `int subarraySum(vector<int>& nums, int k) {
    unordered_map<long long, int> freq = {{0, 1}};
    long long sum = 0; int ans = 0;
    for (int x : nums) {
        sum += x;
        if (freq.count(sum - k)) ans += freq[sum - k];
        freq[sum]++;
    }
    return ans;
}`,
        striverProblems: [
          {
            id: 'striver-subarray-sum-k',
            title: 'Subarray Sum Equals K / Longest Subarray Zero Sum',
            difficulty: 'Medium',
            pattern: 'Prefix Sum + HashMap',
            optimalComplexity: 'O(N) · O(N)',
            sheet: 'A2Z & SDE',
            sheetUrl: STRIVER_A2Z_SHEET_URL,
          },
        ],
      },
      {
        id: 'arrays-kadane-intervals',
        step: 5,
        title: 'Kadane\'s Algorithm & Merge Intervals',
        topicAliases: ['kadane', 'intervals'],
        triggers: ['Maximum Subarray sum', 'Merge / Insert overlapping intervals'],
        internals:
          'Kadane drops negative running sums (`cur = max(x, cur + x)`). Merging intervals sorts by start and extends `out.back()[1]` greedily while overlapping.',
        timeComplexity: 'O(N) Kadane / O(N log N) Intervals',
        spaceComplexity: 'O(1) Kadane / O(N) output',
        pitfalls: [
          'Initialize Kadane `best = nums[0]` (NOT `0`) so all-negative inputs return the largest negative item.',
        ],
        codeTemplate: `vector<vector<int>> mergeIntervals(vector<vector<int>>& iv) {
    sort(iv.begin(), iv.end());
    vector<vector<int>> out;
    for (auto& cur : iv) {
        if (out.empty() || out.back()[1] < cur[0]) out.push_back(cur);
        else out.back()[1] = max(out.back()[1], cur[1]);
    }
    return out;
}`,
        striverProblems: [
          {
            id: 'striver-kadane-max',
            title: 'Kadane\'s Algorithm — Maximum Subarray',
            difficulty: 'Medium',
            pattern: 'Prefix Reset / DP',
            optimalComplexity: 'O(N) · O(1)',
            sheet: 'Striver SDE',
            sheetUrl: STRIVER_SDE_SHEET_URL,
          },
          {
            id: 'striver-merge-intervals',
            title: 'Merge Overlapping Subintervals',
            difficulty: 'Medium',
            pattern: 'Sort + End Extend',
            optimalComplexity: 'O(N log N)',
            sheet: 'Striver SDE',
            sheetUrl: STRIVER_SDE_SHEET_URL,
          },
        ],
      },
    ],
  },
  {
    id: 'binary-search-sorting',
    order: 2,
    title: 'Binary Search & Divide-and-Conquer Sorting',
    shortTitle: 'Binary Search & Sorting',
    tagline:
      'Bounds -> Rotated & Peak -> 2D Matrix -> Binary Search on Answer (F,F,T,T) -> MergeSort Inversions & QuickSort',
    accentHex: '#2563EB',
    stripeColor: '#3B82F6',
    estimatedMinutes: 55,
    pdfPageRange: 'pp. 6–9',
    topicKeys: ['binarySearch', 'binary-search', 'sorting', 'divide-and-conquer'],
    youtubeUrl: 'https://www.youtube.com/@takeUforward',
    youtubeLabel: 'takeUforward (@takeUforward)',
    searchUrl:
      'https://www.youtube.com/results?search_query=binary+search+on+answers+aggressive+cows+striver',
    searchLabel: 'YouTube Search: Binary Search on Answers',
    subtopics: [
      {
        id: 'bs-bounds',
        step: 1,
        title: 'Classic Search, Lower Bound & Upper Bound',
        topicAliases: ['binarySearch', 'binary-search', 'lower-bound'],
        triggers: ['First / last occurrence', 'Insert position', 'Floor & Ceil'],
        internals:
          '`lower_bound` returns first index with `a[idx] >= x`; track `ans = n`, shrink `hi = mid - 1` whenever condition holds.',
        timeComplexity: 'O(log N)',
        spaceComplexity: 'O(1)',
        pitfalls: ['Always compute `mid = lo + ((hi - lo) >> 1)` to avoid signed int overflow.'],
        codeTemplate: `int lowerBound(const vector<int>& a, int x) {
    int lo = 0, hi = (int)a.size() - 1, ans = a.size();
    while (lo <= hi) {
        int mid = lo + ((hi - lo) >> 1);
        if (a[mid] >= x) { ans = mid; hi = mid - 1; }
        else lo = mid + 1;
    }
    return ans;
}`,
        striverProblems: [
          {
            id: 'striver-lower-upper-bound',
            title: 'Binary Search + Lower/Upper Bound + Peak Element',
            difficulty: 'Easy',
            pattern: 'Bound Shrink',
            optimalComplexity: 'O(log N) · O(1)',
            sheet: 'Striver A2Z',
            sheetUrl: STRIVER_A2Z_SHEET_URL,
          },
        ],
      },
      {
        id: 'bs-rotated-matrix',
        step: 2,
        title: 'Rotated Sorted Arrays & 2D Matrix Partition',
        topicAliases: ['rotated-array', '2d-matrix'],
        triggers: ['Search rotated array with/without dups', 'Sorted rows/cols matrix search'],
        internals:
          'At least one half adjacent to `mid` stays sorted! If duplicates mask order (`a[lo]==a[mid]==a[hi]`), shrink `lo++, hi--` cleanly before repeating.',
        timeComplexity: 'O(log N) avg / O(log(M*N))',
        spaceComplexity: 'O(1)',
        pitfalls: [
          'Omitting the duplicate guard `a[lo] == a[mid] && a[mid] == a[hi]` breaks cases like `[1,0,1,1,1]`.',
        ],
        codeTemplate: `int searchRotated(vector<int>& a, int t) {
    int lo = 0, hi = (int)a.size() - 1;
    while (lo <= hi) {
        int mid = lo + ((hi - lo) >> 1);
        if (a[mid] == t) return mid;
        if (a[lo] <= a[mid]) {
            if (a[lo] <= t && t < a[mid]) hi = mid - 1;
            else lo = mid + 1;
        } else {
            if (a[mid] < t && t <= a[hi]) lo = mid + 1;
            else hi = mid - 1;
        }
    }
    return -1;
}`,
        striverProblems: [
          {
            id: 'striver-rotated-search',
            title: 'Search in Rotated Sorted Array (I & II)',
            difficulty: 'Medium',
            pattern: 'Sorted-Half Elimination',
            optimalComplexity: 'O(log N) · O(1)',
            sheet: 'A2Z & SDE',
            sheetUrl: STRIVER_SDE_SHEET_URL,
          },
        ],
      },
      {
        id: 'bs-answer-space',
        step: 3,
        title: 'Binary Search on Answer Space (Monotonic F,F,T,T)',
        topicAliases: ['bs-answer'],
        triggers: ['Minimize the maximum load / time', 'Maximize the minimum spacing', 'Koko / Cows / Allocate Books'],
        internals:
          'Define feasibility predicate `can(mid)` over `[lo, hi]`. Tighten `hi = mid - 1` on `True` for `min(True)`, or `lo = mid + 1` on `True` for `max(True)`.',
        timeComplexity: 'O(N log Range)',
        spaceComplexity: 'O(1)',
        pitfalls: [
          'For Allocate Books, initialize `lo = max(pages)`, NOT `0`, so no student holds fewer pages than the largest single book.',
        ],
        codeTemplate: `int minCapacity(vector<int>& wt, int days) {
    int lo = *max_element(wt.begin(), wt.end());
    int hi = accumulate(wt.begin(), wt.end(), 0), ans = hi;
    while (lo <= hi) {
        int mid = lo + ((hi - lo) >> 1), d = 1, cur = 0;
        for (int w : wt) {
            if (cur + w > mid) { d++; cur = 0; }
            cur += w;
        }
        if (d <= days) { ans = mid; hi = mid - 1; } else lo = mid + 1;
    }
    return ans;
}`,
        striverProblems: [
          {
            id: 'striver-aggressive-cows',
            title: 'Aggressive Cows & Allocate Minimum Pages',
            difficulty: 'Hard',
            pattern: 'Answer Space Binary Search',
            optimalComplexity: 'O(N log Range)',
            sheet: 'A2Z & SDE',
            sheetUrl: STRIVER_SDE_SHEET_URL,
          },
          {
            id: 'striver-median-sorted',
            title: 'Median of Two Sorted Arrays',
            difficulty: 'Hard',
            pattern: 'Smaller-Array Cut Partition',
            optimalComplexity: 'O(log min(N, M))',
            sheet: 'Striver SDE',
            sheetUrl: STRIVER_SDE_SHEET_URL,
          },
        ],
      },
      {
        id: 'bs-mergesort-quicksort',
        step: 4,
        title: 'MergeSort Inversion Counting & QuickSort Partition',
        topicAliases: ['sorting', 'mergesort', 'quicksort', 'divide-and-conquer'],
        triggers: ['Count inversions `i < j && a[i] > a[j]`', 'Reverse pairs', 'Kth largest via QuickSelect'],
        internals:
          'When `L[i] > R[j]` during merge, all remaining `[i..mid]` items exceed `R[j]`, counting `(mid - i + 1)` inversions in `O(1)`!',
        timeComplexity: 'O(N log N)',
        spaceComplexity: 'O(N) MergeSort / O(log N) stack',
        pitfalls: [
          'For Reverse Pairs (`a[i] > 2 * a[j]`), run a separate two-pointer sweep BEFORE standard ascending merge.',
        ],
        codeTemplate: `// Inside MergeSort merge step for [lo..mid] and [mid+1..hi]
while (i <= mid && j <= hi) {
    if (a[i] <= a[j]) tmp.push_back(a[i++]);
    else {
        inv += (mid - i + 1); // batch count all remaining left items!
        tmp.push_back(a[j++]);
    }
}`,
        striverProblems: [
          {
            id: 'striver-count-inversions',
            title: 'Count Inversions & Reverse Pairs',
            difficulty: 'Hard',
            pattern: 'MergeSort Divide & Conquer',
            optimalComplexity: 'O(N log N) · O(N)',
            sheet: 'Striver SDE',
            sheetUrl: STRIVER_SDE_SHEET_URL,
          },
        ],
      },
    ],
  },
  {
    id: 'strings-linked-lists',
    order: 3,
    title: 'Strings & Linked Lists',
    shortTitle: 'Strings & Linked Lists',
    tagline:
      'Sliding Strings & Palindromes -> KMP LPS & Rabin-Karp -> Floyd Cycle Entry -> K-Group & Random Clone -> LRU Cache',
    accentHex: '#059669',
    stripeColor: '#10B981',
    estimatedMinutes: 55,
    pdfPageRange: 'pp. 10–13',
    topicKeys: ['strings', 'linkedList', 'linked-list', 'kmp', 'lru'],
    youtubeUrl: 'https://www.youtube.com/@takeUforward',
    youtubeLabel: 'takeUforward (@takeUforward)',
    searchUrl:
      'https://www.youtube.com/results?search_query=KMP+LPS+algorithm+LRU+cache+floyd+cycle+entry',
    searchLabel: 'YouTube Search: KMP LPS & LRU Cache',
    subtopics: [
      {
        id: 'strings-kmp-anagrams',
        step: 1,
        title: 'String Windows, Palindromes & KMP Prefix Function (LPS)',
        topicAliases: ['strings', 'string', 'kmp'],
        triggers: ['Exact O(N+M) pattern search', 'Anagram window match', 'Longest palindromic substring'],
        internals:
          'KMP precomputes `lps[i]` (longest proper prefix == suffix). On mismatch at `j > 0`, jump `j = lps[j - 1]` so text index `i` never backtracks.',
        timeComplexity: 'O(N + M)',
        spaceComplexity: 'O(M)',
        pitfalls: [
          'Must loop/fall back `j = lps[j - 1]` using `else if`, NOT advancing `i` until `j == 0` or match succeeds.',
        ],
        codeTemplate: `vector<int> buildLPS(const string& p) {
    vector<int> lps(p.size(), 0);
    for (int i = 1, j = 0; i < (int)p.size(); ) {
        if (p[i] == p[j]) lps[i++] = ++j;
        else if (j > 0) j = lps[j - 1];
        else lps[i++] = 0;
    }
    return lps;
}`,
        striverProblems: [
          {
            id: 'striver-kmp-pattern',
            title: 'Find Index of First Occurrence (KMP / Z-Algo)',
            difficulty: 'Medium',
            pattern: 'Prefix Fallback LPS',
            optimalComplexity: 'O(N + M) · O(M)',
            sheet: 'Striver SDE',
            sheetUrl: STRIVER_SDE_SHEET_URL,
          },
          {
            id: 'striver-longest-palin',
            title: 'Longest Palindromic Substring',
            difficulty: 'Medium',
            pattern: 'Expand Around Center',
            optimalComplexity: 'O(N^2) · O(1)',
            sheet: 'Striver A2Z',
            sheetUrl: STRIVER_A2Z_SHEET_URL,
          },
        ],
      },
      {
        id: 'll-floyd-reversal',
        step: 2,
        title: 'Singly Linked List, Floyd Cycle Entry & K-Group Reversal',
        topicAliases: ['linkedList', 'linked-list'],
        triggers: ['Cycle entry node', 'Reverse every k nodes', 'Clone with random pointer', 'Merge / intersection'],
        internals:
          'Fast moves `2x`, slow `1x`. At intersection, `L = kC - x`, so resetting `slow = head` and moving both `1x` converges precisely at cycle entry!',
        timeComplexity: 'O(N)',
        spaceComplexity: 'O(1)',
        pitfalls: [
          'Guard `while (fast && fast->next)` before touching `fast->next->next`.',
          'For `k`-group reversal, verify `k` remaining nodes exist before reversing tail groups.',
        ],
        codeTemplate: `ListNode* detectCycle(ListNode* head) {
    ListNode *slow = head, *fast = head;
    while (fast && fast->next) {
        slow = slow->next; fast = fast->next->next;
        if (slow == fast) {
            slow = head;
            while (slow != fast) { slow = slow->next; fast = fast->next; }
            return slow;
        }
    }
    return nullptr;
}`,
        striverProblems: [
          {
            id: 'striver-cycle-entry',
            title: 'Linked List Cycle II & Reverse in k-Group',
            difficulty: 'Hard',
            pattern: 'Floyd Proof / Group Relink',
            optimalComplexity: 'O(N) · O(1)',
            sheet: 'Striver SDE',
            sheetUrl: STRIVER_SDE_SHEET_URL,
          },
          {
            id: 'striver-copy-random',
            title: 'Copy List with Random Pointer',
            difficulty: 'Medium',
            pattern: 'Interleaved A->A\' Unweave',
            optimalComplexity: 'O(N) · O(1)',
            sheet: 'Striver SDE',
            sheetUrl: STRIVER_SDE_SHEET_URL,
          },
        ],
      },
      {
        id: 'll-lru-cache',
        step: 3,
        title: 'LRU Cache (HashMap + Sentinel Doubly Linked List)',
        topicAliases: ['lru', 'cache'],
        triggers: ['O(1) get(k) and put(k, v) with LRU eviction', 'LRU / LFU cache eviction'],
        internals:
          'Map points directly to DLL node (`O(1)` access). Unlink + reinsert right after dummy `HEAD`; on capacity overflow, remove `TAIL->prev` cleanly.',
        timeComplexity: 'O(1) per op',
        spaceComplexity: 'O(Capacity)',
        pitfalls: [
          'Do NOT evict `TAIL->prev` if `put(key, val)` updates an ALREADY existing key at full capacity!',
        ],
        codeTemplate: `void unlink(Node* n) {
    n->prev->next = n->next; n->next->prev = n->prev;
}
void addFront(Node* head, Node* n) {
    n->next = head->next; n->prev = head;
    head->next->prev = n; head->next = n;
}`,
        striverProblems: [
          {
            id: 'striver-lru-cache',
            title: 'Design & Implement LRU Cache',
            difficulty: 'Medium',
            pattern: 'HashMap + Sentinel DLL',
            optimalComplexity: 'O(1) · O(Cap)',
            sheet: 'Striver SDE',
            sheetUrl: STRIVER_SDE_SHEET_URL,
          },
        ],
      },
    ],
  },
  {
    id: 'stacks-queues-heaps',
    order: 4,
    title: 'Stacks, Queues & Heaps',
    shortTitle: 'Stacks, Queues & Heaps',
    tagline:
      'Min Stack -> Monotonic Stack NGE/Histogram -> Monotonic Deque -> Build Heap O(N) -> Top-K & Two Heaps Median',
    accentHex: '#7C3AED',
    stripeColor: '#8B5CF6',
    estimatedMinutes: 55,
    pdfPageRange: 'pp. 14–17',
    topicKeys: ['stack', 'queue', 'heaps', 'heap', 'monotonic-stack', 'priority-queue'],
    youtubeUrl: 'https://www.youtube.com/@WilliamFiset-videos',
    youtubeLabel: 'William Fiset (@WilliamFiset-videos)',
    searchUrl:
      'https://www.youtube.com/results?search_query=monotonic+stack+largest+rectangle+histogram+sliding+window+max',
    searchLabel: 'YouTube Search: Histogram & Monotonic Deque',
    subtopics: [
      {
        id: 'stack-monotonic-histogram',
        step: 1,
        title: 'Monotonic Stack (Next Greater & Largest Histogram)',
        topicAliases: ['stack', 'monotonic-stack'],
        triggers: ['Next Greater/Smaller Element', 'Stock Span', 'Largest Rectangle in Histogram'],
        internals:
          'Store INDICES in increasing order; popping on smaller `h[i]` yields exact right boundary `i` and left boundary `st.top()`. Push sentinel `0` at `i == n` to flush.',
        timeComplexity: 'O(N)',
        spaceComplexity: 'O(N)',
        pitfalls: ['Store indices (not raw bar heights) on the stack so width math works cleanly.'],
        codeTemplate: `int largestRectangleArea(vector<int>& h) {
    stack<int> st; int n = h.size(), best = 0;
    for (int i = 0; i <= n; i++) {
        int cur = (i == n ? 0 : h[i]);
        while (!st.empty() && h[st.top()] >= cur) {
            int ht = h[st.top()]; st.pop();
            int w = st.empty() ? i : i - st.top() - 1;
            best = max(best, ht * w);
        }
        st.push(i);
    }
    return best;
}`,
        striverProblems: [
          {
            id: 'striver-next-greater',
            title: 'Next Greater Element I/II & Valid Parentheses',
            difficulty: 'Medium',
            pattern: 'Monotonic Stack',
            optimalComplexity: 'O(N) · O(N)',
            sheet: 'A2Z & SDE',
            sheetUrl: STRIVER_A2Z_SHEET_URL,
          },
          {
            id: 'striver-histogram',
            title: 'Largest Rectangle in Histogram',
            difficulty: 'Hard',
            pattern: 'Increasing Stack + Sentinel',
            optimalComplexity: 'O(N) · O(N)',
            sheet: 'Striver SDE',
            sheetUrl: STRIVER_SDE_SHEET_URL,
          },
        ],
      },
      {
        id: 'queue-monotonic-deque',
        step: 2,
        title: 'Circular Queue & Monotonic Deque (Sliding Window Max)',
        topicAliases: ['queue', 'deque', 'sliding-window-max'],
        triggers: ['Fixed k-window max/min in O(N)', 'Circular ring buffer', 'Task scheduler queue'],
        internals:
          'Evict out-of-window `dq.front() <= i - k`, then pop smaller tail indices `a[dq.back()] <= a[i]` so `dq.front()` stays exact window max in `O(1)`.',
        timeComplexity: 'O(N)',
        spaceComplexity: 'O(K)',
        pitfalls: ['Record answers only once `i >= k - 1`.'],
        codeTemplate: `vector<int> maxSlidingWindow(vector<int>& a, int k) {
    deque<int> dq; vector<int> out;
    for (int i = 0; i < (int)a.size(); i++) {
        if (!dq.empty() && dq.front() <= i - k) dq.pop_front();
        while (!dq.empty() && a[dq.back()] <= a[i]) dq.pop_back();
        dq.push_back(i);
        if (i >= k - 1) out.push_back(a[dq.front()]);
    }
    return out;
}`,
        striverProblems: [
          {
            id: 'striver-sliding-max',
            title: 'Sliding Window Maximum',
            difficulty: 'Hard',
            pattern: 'Monotonic Decreasing Deque',
            optimalComplexity: 'O(N) · O(K)',
            sheet: 'Striver SDE',
            sheetUrl: STRIVER_SDE_SHEET_URL,
          },
        ],
      },
      {
        id: 'heaps-topk-median',
        step: 3,
        title: 'Heapify O(N), Top-K Filtering, K-Way Merge & Two Heaps Median',
        topicAliases: ['heaps', 'heap', 'priority-queue'],
        triggers: ['Kth Largest / Top-K Frequent', 'Merge K Sorted Lists', 'Running Data Stream Median'],
        internals:
          'Keep Min-Heap size `K` for Top-K Largest (`O(N log K)`). Balance Left Max-Heap & Right Min-Heap (`size diff <= 1`) for exact `O(1)` median lookups.',
        timeComplexity: 'O(N log K) / O(log N) addNum',
        spaceComplexity: 'O(K) or O(N)',
        pitfalls: [
          'Always push new number through `left` then transfer `left.top()` to `right` before rebalancing sizes in Two Heaps.',
        ],
        codeTemplate: `// Streaming Median push invariant:
left.push(num);
right.push(left.top()); left.pop();
if (right.size() > left.size()) {
    left.push(right.top()); right.pop();
}`,
        striverProblems: [
          {
            id: 'striver-merge-k-lists',
            title: 'Merge K Sorted Arrays / Lists & Top-K Frequent',
            difficulty: 'Medium',
            pattern: 'Min-Heap Size K',
            optimalComplexity: 'O(N log K)',
            sheet: 'Striver SDE',
            sheetUrl: STRIVER_SDE_SHEET_URL,
          },
          {
            id: 'striver-stream-median',
            title: 'Find Median from Data Stream',
            difficulty: 'Hard',
            pattern: 'MaxHeap + MinHeap',
            optimalComplexity: 'O(log N) / O(1)',
            sheet: 'Striver SDE',
            sheetUrl: STRIVER_SDE_SHEET_URL,
          },
        ],
      },
    ],
  },
  {
    id: 'recursion-trees-tries',
    order: 5,
    title: 'Recursion, Backtracking, Trees, BSTs & Tries',
    shortTitle: 'Trees, BSTs & Tries',
    tagline:
      'Pruning Backtracking -> Tree DFS/BFS/Morris -> Diameter/LCA -> BST Validate/Recover -> Prefix & XOR Tries',
    accentHex: '#D97706',
    stripeColor: '#F59E0B',
    estimatedMinutes: 60,
    pdfPageRange: 'pp. 18–21',
    topicKeys: ['recursion', 'backtracking', 'trees', 'tree', 'bst', 'trie', 'tries'],
    youtubeUrl: 'https://www.youtube.com/@takeUforward',
    youtubeLabel: 'takeUforward (@takeUforward)',
    searchUrl:
      'https://www.youtube.com/results?search_query=morris+traversal+striver+maximum+xor+trie+lca',
    searchLabel: 'YouTube Search: Morris Traversal & XOR Trie',
    subtopics: [
      {
        id: 'backtracking-pruning',
        step: 1,
        title: 'Recursion Trees & Duplicate-Pruning Backtracking',
        topicAliases: ['recursion', 'backtracking'],
        triggers: ['Subsets / Combination Sum I & II', 'Permutations', 'N-Queens / Sudoku'],
        internals:
          'Choose -> recurse -> undo state symmetrically. Sort inputs and guard `if (i > idx && a[i] == a[i-1]) continue` to skip duplicate branches cleanly.',
        timeComplexity: 'O(2^N) to O(N!)',
        spaceComplexity: 'O(N) recursion stack',
        pitfalls: ['Never drop `i > idx` check on duplicate skip — otherwise valid same-depth reuse gets lost.'],
        codeTemplate: `void dfsComb(int idx, int rem, vector<int>& a, vector<int>& cur) {
    if (rem == 0) { ans.push_back(cur); return; }
    for (int i = idx; i < (int)a.size(); i++) {
        if (i > idx && a[i] == a[i - 1]) continue;
        if (a[i] > rem) break;
        cur.push_back(a[i]);
        dfsComb(i + 1, rem - a[i], a, cur);
        cur.pop_back();
    }
}`,
        striverProblems: [
          {
            id: 'striver-comb-sum-nqueens',
            title: 'Combination Sum II & N-Queens Backtracking',
            difficulty: 'Hard',
            pattern: 'Pick/Skip Pruning',
            optimalComplexity: 'O(2^N) / O(N!)',
            sheet: 'Striver SDE',
            sheetUrl: STRIVER_SDE_SHEET_URL,
          },
        ],
      },
      {
        id: 'trees-morris-diameter-lca',
        step: 2,
        title: 'Tree Traversals (BFS / Morris O(1)), Diameter, Max Path Sum & LCA',
        topicAliases: ['trees', 'tree', 'morris', 'lca'],
        triggers: ['O(1) space tree traversal', 'Diameter / Max Path Sum fork', 'Lowest Common Ancestor'],
        internals:
          'Morris temporarily links `pre->right = cur` (`O(1)` space). Fork DP returns single side `val + max(L, R)` while updating `globalMax = max(globalMax, val + L + R)`.',
        timeComplexity: 'O(N)',
        spaceComplexity: 'O(1) Morris / O(H) DFS',
        pitfalls: ['Clamp negative child gains `max(0, dfs(left))` inside Binary Tree Max Path Sum!'],
        codeTemplate: `int maxGain(TreeNode* root, int& best) {
    if (!root) return 0;
    int L = max(0, maxGain(root->left, best));
    int R = max(0, maxGain(root->right, best));
    best = max(best, root->val + L + R);
    return root->val + max(L, R);
}`,
        striverProblems: [
          {
            id: 'striver-tree-max-path-lca',
            title: 'Binary Tree Maximum Path Sum, Diameter & LCA',
            difficulty: 'Hard',
            pattern: 'Bottom-Up Fork Return',
            optimalComplexity: 'O(N) · O(H)',
            sheet: 'A2Z & SDE',
            sheetUrl: STRIVER_SDE_SHEET_URL,
          },
          {
            id: 'striver-morris-inorder',
            title: 'Morris Inorder Traversal & Zigzag BFS',
            difficulty: 'Medium',
            pattern: 'Threaded O(1) Walk',
            optimalComplexity: 'O(N) · O(1)',
            sheet: 'Striver SDE',
            sheetUrl: STRIVER_SDE_SHEET_URL,
          },
        ],
      },
      {
        id: 'bst-validate-recover',
        step: 3,
        title: 'BST Range Validation, Kth Smallest & Recover 2-Swapped Nodes',
        topicAliases: ['bst'],
        triggers: ['Validate Binary Search Tree', 'Recover swapped nodes in O(1)', 'Kth smallest element'],
        internals:
          'Enforce subtree range `[lo, hi]` strictly top-down. Inorder traversal of a corrupted BST exposes 1 or 2 inversions (`first`, `second`), swapped back cleanly.',
        timeComplexity: 'O(N)',
        spaceComplexity: 'O(H) or O(1) Morris',
        pitfalls: ['Checking only direct children `left < root < right` fails `[5, 4, 6, null, null, 3, 7]`.'],
        codeTemplate: `bool isValidBST(TreeNode* r, long lo = LONG_MIN, long hi = LONG_MAX) {
    if (!r) return true;
    if (r->val <= lo || r->val >= hi) return false;
    return isValidBST(r->left, lo, r->val)
        && isValidBST(r->right, r->val, hi);
}`,
        striverProblems: [
          {
            id: 'striver-bst-validate-recover',
            title: 'Validate BST, Kth Smallest & Recover Swapped BST',
            difficulty: 'Medium',
            pattern: 'Range Bounds & Inorder',
            optimalComplexity: 'O(N) · O(H)',
            sheet: 'Striver A2Z',
            sheetUrl: STRIVER_A2Z_SHEET_URL,
          },
        ],
      },
      {
        id: 'tries-prefix-xor',
        step: 4,
        title: 'Prefix Trie & Bitwise 31-Bit XOR Maximization Trie',
        topicAliases: ['trie', 'tries', 'bitwise-trie'],
        triggers: ['Prefix search / Autocomplete', 'Word Search II pruning', 'Maximum XOR of two numbers'],
        internals:
          'Bitwise Trie inserts MSB bit `30 -> 0`; querying `x` greedily picks `1 - bit` when non-null to maximize XOR sum in `O(32 * N)`.',
        timeComplexity: 'O(L) / O(32 * N)',
        spaceComplexity: 'O(Nodes * Alphabet)',
        pitfalls: ['Always iterate bits from MSB 30 down to LSB 0 — lower bits cannot beat a single set MSB!'],
        codeTemplate: `int maxXorQuery(TrieNode* root, int x) {
    int ans = 0;
    for (int b = 30; b >= 0; b--) {
        int bit = (x >> b) & 1, want = 1 - bit;
        if (root->child[want]) {
            ans |= (1 << b);
            root = root->child[want];
        } else {
            root = root->child[bit];
        }
    }
    return ans;
}`,
        striverProblems: [
          {
            id: 'striver-trie-max-xor',
            title: 'Implement Trie & Maximum XOR of Two Numbers',
            difficulty: 'Medium',
            pattern: 'Prefix & MSB Bit Trie',
            optimalComplexity: 'O(32 * N)',
            sheet: 'A2Z & SDE',
            sheetUrl: STRIVER_SDE_SHEET_URL,
          },
        ],
      },
    ],
  },
  {
    id: 'graphs-greedy-dp',
    order: 6,
    title: 'Graphs, Greedy & Dynamic Programming',
    shortTitle: 'Graphs, Greedy & DP',
    tagline:
      'Topo Kahn\'s & DSU -> Dijkstra/Bellman-Ford/MST -> Interval Greedy -> 1D/Knapsack, Grids, LCS/Edit, Stocks & LIS O(N log N)',
    accentHex: '#E11D48',
    stripeColor: '#F43F5E',
    estimatedMinutes: 70,
    pdfPageRange: 'pp. 22–25',
    topicKeys: ['graphs', 'graph', 'greedy', 'dp', 'dynamic-programming', 'dsu', 'shortest-path'],
    youtubeUrl: 'https://www.youtube.com/@takeUforward',
    youtubeLabel: 'takeUforward (@takeUforward)',
    searchUrl:
      'https://www.youtube.com/results?search_query=striver+graph+dijkstra+kahn+DP+longest+increasing+subsequence',
    searchLabel: 'YouTube Search: Graphs, Kahn, Dijkstra & DP',
    subtopics: [
      {
        id: 'graphs-kahn-dsu',
        step: 1,
        title: 'Grid BFS/DFS, Kahn\'s Topological Sort & Disjoint Set Union',
        topicAliases: ['graphs', 'graph', 'dsu', 'topo'],
        triggers: ['Course prerequisites cycle/order', 'Connected islands / Rotting oranges', 'Dynamic union-find & Kruskal MST'],
        internals:
          'Kahn pushes zero-indegree nodes (`processed < V => cycle`). DSU combines path compression + union by rank/size for near-constant `O(alpha(N))` connectivity.',
        timeComplexity: 'O(V + E)',
        spaceComplexity: 'O(V + E)',
        pitfalls: [
          'Distinguish undirected parent checks (`nei != parent`) from directed DFS recursion stack (`onPath[u]`) during cycle detection!',
        ],
        codeTemplate: `int findParent(int u, vector<int>& p) {
    return p[u] == u ? u : p[u] = findParent(p[u], p);
}`,
        striverProblems: [
          {
            id: 'striver-course-schedule-kahn',
            title: 'Course Schedule I & II (Kahn\'s Topological Sort)',
            difficulty: 'Medium',
            pattern: 'Indegree BFS DAG',
            optimalComplexity: 'O(V + E)',
            sheet: 'A2Z & SDE',
            sheetUrl: STRIVER_A2Z_SHEET_URL,
          },
        ],
      },
      {
        id: 'graphs-shortest-paths',
        step: 2,
        title: 'Shortest Paths: Dijkstra PQ, 0-1 BFS & Bellman-Ford / MST',
        topicAliases: ['shortest-path', 'dijkstra', 'bellman-ford'],
        triggers: ['Weighted single-source min path', 'Grid 0/1 edge cost', 'Negative edge cycle check'],
        internals:
          '0/1 edge weights use Deque `O(V+E)`. Non-negative weights use Min-PQ Dijkstra checking `if (d > dist[u]) continue`. Negative weights require Bellman-Ford.',
        timeComplexity: 'O((V + E) log V)',
        spaceComplexity: 'O(V + E)',
        pitfalls: [
          'Never run Dijkstra when negative edge weights exist; finalized popped vertices stay stale.',
        ],
        codeTemplate: `while (!pq.empty()) {
    auto [d, u] = pq.top(); pq.pop();
    if (d > dist[u]) continue; // skip stale pair
    for (auto [v, w] : g[u])
        if (d + w < dist[v]) pq.push({dist[v] = d + w, v});
}`,
        striverProblems: [
          {
            id: 'striver-dijkstra-mst',
            title: 'Dijkstra Network Delay & Kruskal\'s MST',
            difficulty: 'Medium',
            pattern: 'Min-PQ / Sorted Edges + DSU',
            optimalComplexity: 'O((V + E) log V)',
            sheet: 'Striver SDE',
            sheetUrl: STRIVER_SDE_SHEET_URL,
          },
        ],
      },
      {
        id: 'greedy-intervals-jump',
        step: 3,
        title: 'Greedy Interval Scheduling, Jump Reach & Exchange Proofs',
        topicAliases: ['greedy'],
        triggers: ['N Meetings max non-overlapping', 'Minimum platforms', 'Jump Game I / II', 'Job Sequencing'],
        internals:
          'Always sort activity selection / non-overlapping intervals by END time to maximize remaining window. Verify greedy exchange property before rejecting DP.',
        timeComplexity: 'O(N log N)',
        spaceComplexity: 'O(1) to O(N)',
        pitfalls: ['Arbitrary Coin Change `{1, 3, 4}` for `6` fails Greedy — prove exchange argument first!'],
        codeTemplate: `bool canJump(vector<int>& nums) {
    int reach = 0;
    for (int i = 0; i < (int)nums.size(); i++) {
        if (i > reach) return false;
        reach = max(reach, i + nums[i]);
    }
    return true;
}`,
        striverProblems: [
          {
            id: 'striver-meetings-jobs',
            title: 'N Meetings in One Room & Job Sequencing',
            difficulty: 'Medium',
            pattern: 'Sort End / Deadline DSU',
            optimalComplexity: 'O(N log N)',
            sheet: 'Striver SDE',
            sheetUrl: STRIVER_SDE_SHEET_URL,
          },
        ],
      },
      {
        id: 'dp-knapsack-strings-lis',
        step: 4,
        title: 'DP: 0/1 & Unbounded Knapsack, Grids, LCS/Edit & LIS O(N log N)',
        topicAliases: ['dp', 'dynamic-programming', 'lis', 'knapsack'],
        triggers: ['Subset sum / Coin change', 'Longest Common Subsequence / Edit Distance', 'Longest Increasing Subsequence', 'Stock Buy/Sell'],
        internals:
          'Compress 2D Knapsack `dp[i][w]` to 1D row: loop capacity `w` BACKWARD for 0/1 Knapsack vs FORWARD for Unbounded! Patience sorting builds LIS `tails` with `lower_bound`.',
        timeComplexity: 'O(N * W) / O(N log N) LIS',
        spaceComplexity: 'O(W) / O(N)',
        pitfalls: [
          '`tails` inside O(N log N) LIS gives exact length cleanly, NOT necessarily valid elements of the final subsequence itself.',
        ],
        codeTemplate: `int lengthOfLIS(vector<int>& a) {
    vector<int> tails;
    for (int x : a) {
        auto it = lower_bound(tails.begin(), tails.end(), x);
        if (it == tails.end()) tails.push_back(x);
        else *it = x;
    }
    return (int)tails.size();
}`,
        striverProblems: [
          {
            id: 'striver-knapsack-coin-edit',
            title: '0/1 Knapsack, Coin Change & Edit Distance',
            difficulty: 'Medium',
            pattern: '1D Rolling & 2-String DP',
            optimalComplexity: 'O(N * M) · O(M)',
            sheet: 'A2Z & SDE',
            sheetUrl: STRIVER_SDE_SHEET_URL,
          },
          {
            id: 'striver-lis-nlogn',
            title: 'Longest Increasing Subsequence (O(N log N))',
            difficulty: 'Medium',
            pattern: 'Patience lower_bound',
            optimalComplexity: 'O(N log N) · O(N)',
            sheet: 'A2Z & SDE',
            sheetUrl: STRIVER_A2Z_SHEET_URL,
          },
        ],
      },
    ],
  },
];

export function resolvePatternTarget(rawTopicSlug?: string | null): {
  module: DsaParentModule;
  subtopic: DsaSubtopicPattern;
} {
  const normalized = (rawTopicSlug ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  if (normalized) {
    // 1) Try exact/alias match at subtopic level
    for (const mod of DSA_PATTERN_MODULES) {
      for (const sub of mod.subtopics) {
        const matchesSub = sub.topicAliases.some(
          (alias) =>
            alias
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-|-$/g, '') === normalized
        );
        if (matchesSub) {
          return { module: mod, subtopic: sub };
        }
      }
    }

    // 2) Try parent module topicKeys / substring match
    for (const mod of DSA_PATTERN_MODULES) {
      const matchesMod = mod.topicKeys.some((k) => {
        const normKey = k
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
        return normKey === normalized || normalized.includes(normKey) || normKey.includes(normalized);
      });
      if (matchesMod) {
        return { module: mod, subtopic: mod.subtopics[0]! };
      }
    }
  }

  return {
    module: DSA_PATTERN_MODULES[0]!,
    subtopic: DSA_PATTERN_MODULES[0]!.subtopics[0]!,
  };
}
