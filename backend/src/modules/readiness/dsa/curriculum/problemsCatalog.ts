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
  isEssential = true,
  aliases: string[] = []
): CanonicalProblem => ({
  id,
  title,
  difficulty,
  leetcodeUrl: lc(leetcodeSlug),
  englishHint,
  isEssential,
  level,
  patternIds,
  aliases,
});

/**
 * Canonical problem registry. Each problem has one canonical record and can
 * belong to multiple patterns so progress is never double-counted.
 */
export const CANONICAL_PROBLEMS: CanonicalProblem[] = [
  // ── 01. Arrays & 03. Hashing ──
  p(
    'two-sum',
    'Two Sum',
    'Easy',
    'two-sum',
    'Instead of scanning every pair, ask what complement value would finish the target for the current element and check if you have already seen that complement in a map.',
    ['arrays-hashing', 'hashing-pair-lookup'],
    1
  ),
  p(
    '3sum',
    '3Sum',
    'Medium',
    '3sum',
    'Sort the array first, fix one element, and shrink the remaining problem into a sorted two-pointer search while skipping duplicate values at each step.',
    ['arrays-two-pointers-opposite', 'arrays-sorting'],
    4
  ),
  p(
    'maximum-subarray',
    'Maximum Subarray',
    'Medium',
    'maximum-subarray',
    'At each index, decide whether extending the previous running subarray helps you or hurts you compared to starting fresh at the current element.',
    ['arrays-kadane'],
    2
  ),
  p(
    'product-of-array-except-self',
    'Product of Array Except Self',
    'Medium',
    'product-of-array-except-self',
    'Think of every index as the product of everything strictly to its left multiplied by everything strictly to its right, computed in two clean passes without division.',
    ['arrays-prefix-suffix-products'],
    4
  ),
  p(
    'subarray-sum-equals-k',
    'Subarray Sum Equals K',
    'Medium',
    'subarray-sum-equals-k',
    'A subarray sums to K whenever the current prefix sum minus K has appeared earlier as a prefix sum; count how many times that earlier prefix occurred.',
    ['arrays-subarray-sum-hashing', 'hashing-prefix-sum'],
    4
  ),
  p(
    'trapping-rain-water',
    'Trapping Rain Water',
    'Hard',
    'trapping-rain-water',
    'Water above any bar is limited by the shorter of the tallest wall on its left and tallest wall on its right; two inward pointers can track whichever side is currently smaller.',
    ['arrays-two-pointers-opposite', 'arrays-prefix-sum'],
    4
  ),
  p(
    'container-with-most-water',
    'Container With Most Water',
    'Medium',
    'container-with-most-water',
    'Start with the widest pair of walls and move the shorter wall inward—moving the taller wall can only shrink width without ever raising the height bottleneck.',
    ['arrays-two-pointers-opposite'],
    3
  ),
  p(
    'first-missing-positive',
    'First Missing Positive',
    'Hard',
    'first-missing-positive',
    'Every positive integer k between 1 and N belongs at index k - 1; place numbers into their home slots via swaps, then scan for the first index that disagrees.',
    ['arrays-cyclic-sort'],
    4
  ),
  p(
    'merge-intervals',
    'Merge Intervals',
    'Medium',
    'merge-intervals',
    'Sort intervals by start time so any overlapping intervals must sit next to each other, then compare each interval start with the last merged end.',
    ['arrays-interval-merging', 'arrays-sweep-line'],
    3
  ),
  p(
    'set-matrix-zeroes',
    'Set Matrix Zeroes',
    'Medium',
    'set-matrix-zeroes',
    'Avoid extra space by using the first row and first column of the matrix itself as marker flags for which rows and columns must be zeroed.',
    ['arrays-matrix-traversal'],
    3
  ),
  p(
    'maximum-product-subarray',
    'Maximum Product Subarray',
    'Medium',
    'maximum-product-subarray',
    'A negative number can flip the smallest negative product into the largest positive product, so track both the running maximum and running minimum at every step.',
    ['arrays-kadane'],
    4
  ),
  p(
    'majority-element',
    'Majority Element',
    'Easy',
    'majority-element',
    'Pair off different elements so they cancel each other out; any element occurring more than half the time will survive as the final candidate.',
    ['arrays-boyer-moore'],
    2,
    false
  ),
  p(
    'corporate-flight-bookings',
    'Corporate Flight Bookings',
    'Medium',
    'corporate-flight-bookings',
    'Instead of updating every seat in a range, mark +seats at the start index and -seats right after the end index, then take a running prefix sum.',
    ['arrays-difference-arrays'],
    3,
    false
  ),
  p(
    'rotate-image',
    'Rotate Image',
    'Medium',
    'rotate-image',
    'A 90-degree clockwise rotation is equivalent to transposing the matrix across its main diagonal and then reversing each row.',
    ['arrays-matrix-rotation'],
    2,
    false
  ),

  // ── 02. Strings ──
  p(
    'valid-anagram',
    'Valid Anagram',
    'Easy',
    'valid-anagram',
    'Two strings are anagrams if and only if every character appears the exact same number of times; increment counts for one string and decrement for the other.',
    ['strings-frequency-anagrams'],
    1
  ),
  p(
    'group-anagrams',
    'Group Anagrams',
    'Medium',
    'group-anagrams',
    'Give every anagram family a shared canonical signature—either its sorted characters or a 26-letter frequency key—and group strings under that key in a map.',
    ['strings-frequency-anagrams', 'hashing-grouping'],
    3
  ),
  p(
    'longest-substring-without-repeating-characters',
    'Longest Substring Without Repeating Characters',
    'Medium',
    'longest-substring-without-repeating-characters',
    'Expand the right end of a sliding window and whenever a character repeats, jump the left boundary just past that character’s previous position.',
    ['strings-sliding-window', 'arrays-sliding-window-variable'],
    3
  ),
  p(
    'minimum-window-substring',
    'Minimum Window Substring',
    'Hard',
    'minimum-window-substring',
    'Grow the right pointer until all required character counts are satisfied, then shrink the left pointer as far as possible while keeping the window valid.',
    ['strings-sliding-window', 'arrays-sliding-window-variable'],
    4
  ),
  p(
    'longest-palindromic-substring',
    'Longest Palindromic Substring',
    'Medium',
    'longest-palindromic-substring',
    'Every palindrome mirrors around a center (either one character or the gap between two); expand outward from each of the 2N - 1 centers.',
    ['strings-palindrome-expand'],
    3
  ),
  p(
    'longest-repeating-character-replacement',
    'Longest Repeating Character Replacement',
    'Medium',
    'longest-repeating-character-replacement',
    'A window is valid if (window length - count of the most frequent character inside it) is at most K; shrink from the left whenever that exceeds K.',
    ['strings-sliding-window'],
    4
  ),
  p(
    'find-all-anagrams-in-a-string',
    'Find All Anagrams in a String',
    'Medium',
    'find-all-anagrams-in-a-string',
    'Slide a fixed-size window of length |P| across S and compare the window’s 26-character frequency signature against P’s signature.',
    ['strings-sliding-window', 'arrays-sliding-window-fixed'],
    3
  ),
  p(
    'valid-palindrome',
    'Valid Palindrome',
    'Easy',
    'valid-palindrome',
    'Use two pointers from both ends, skipping any non-alphanumeric characters and comparing lowercased characters until the pointers meet.',
    ['strings-two-pointers'],
    1
  ),
  p(
    'find-index-first-occurrence',
    'Find the Index of the First Occurrence in a String',
    'Easy',
    'find-the-index-of-the-first-occurrence-in-a-string',
    'Precompute the longest proper prefix that is also a suffix (LPS array) for the needle so mismatches jump smartly instead of restarting from scratch.',
    ['strings-matching-kmp'],
    4
  ),
  p(
    'encode-and-decode-strings',
    'Encode and Decode Strings',
    'Medium',
    'encode-and-decode-strings',
    'Prefix each string with its exact character length and a delimiter (like "4#code") so the decoder reads exact lengths and never gets confused by delimiter characters inside the text.',
    ['strings-encoding-segmentation'],
    3,
    false
  ),

  // ── 03. Hashing ──
  p(
    'longest-consecutive-sequence',
    'Longest Consecutive Sequence',
    'Medium',
    'longest-consecutive-sequence',
    'Put all numbers in a HashSet and only start counting upward from numbers whose predecessor (num - 1) is NOT in the set, ensuring each sequence is walked once.',
    ['hashing-consecutive-sequence'],
    4
  ),
  p(
    'isomorphic-strings',
    'Isomorphic Strings',
    'Easy',
    'isomorphic-strings',
    'Maintain a one-to-one mapping in both directions (s → t and t → s) so two different source characters can never map to the same target character.',
    ['hashing-frequency-mapping'],
    2
  ),
  p(
    'contiguous-array',
    'Contiguous Array',
    'Medium',
    'contiguous-array',
    'Treat every 0 as -1 and every 1 as +1; equal 0s and 1s means the subarray sum is 0, which happens whenever the same prefix sum repeats.',
    ['hashing-prefix-sum'],
    3
  ),
  p(
    'array-of-doubled-pairs',
    'Array of Doubled Pairs',
    'Medium',
    'array-of-doubled-pairs',
    'Sort numbers by absolute value from smallest to largest so each element has only one possible partner (2 * x) remaining in the frequency map.',
    ['hashing-frequency-mapping'],
    4
  ),

  // ── 04. Searching & Sorting ──
  p(
    'sort-colors',
    'Sort Colors',
    'Medium',
    'sort-colors',
    'Maintain three regions with low, mid, and high pointers: 0s go to the front, 2s go to the back, and 1s stay in the middle.',
    ['sorting-partitioning', 'arrays-dutch-national-flag'],
    2
  ),
  p(
    'sort-an-array',
    'Sort an Array',
    'Medium',
    'sort-an-array',
    'Split the array in half recursively until single elements remain, then merge the two sorted halves cleanly in linear time.',
    ['sorting-divide-conquer'],
    2
  ),
  p(
    'kth-largest-element',
    'Kth Largest Element in an Array',
    'Medium',
    'kth-largest-element-in-an-array',
    'Either maintain a min-heap of size K so the root holds the Kth largest, or partition around a pivot like Quickselect and recurse only into the side containing index N - K.',
    ['sorting-quickselect', 'heaps-top-k'],
    4
  ),
  p(
    'count-smaller-numbers-after-self',
    'Count of Smaller Numbers After Self',
    'Hard',
    'count-of-smaller-numbers-after-self',
    'During Merge Sort, whenever an element from the right half is placed before an element from the left half, count how many right-half elements have already jumped ahead.',
    ['sorting-inversion-counting'],
    4
  ),
  p(
    'reverse-pairs',
    'Reverse Pairs',
    'Hard',
    'reverse-pairs',
    'Before merging two sorted halves in Merge Sort, walk two pointers across the halves to count pairs where left[i] > 2 * right[j].',
    ['sorting-inversion-counting'],
    4
  ),
  p(
    'merge-sorted-array',
    'Merge Sorted Array',
    'Easy',
    'merge-sorted-array',
    'Fill nums1 from the back (largest elements first) so you never overwrite unmerged values at the front.',
    ['sorting-divide-conquer'],
    1
  ),

  // ── 05. Binary Search ──
  p(
    'binary-search',
    'Binary Search',
    'Easy',
    'binary-search',
    'Compare the middle element to target and discard the half that cannot contain it, tightening left or right around mid.',
    ['bs-classical'],
    1
  ),
  p(
    'find-first-and-last-position',
    'Find First and Last Position of Element in Sorted Array',
    'Medium',
    'find-first-and-last-position-of-element-in-sorted-array',
    'Run two biased binary searches: when nums[mid] == target, keep searching left to find the first occurrence, and keep searching right to find the last.',
    ['bs-bounds'],
    2
  ),
  p(
    'search-in-rotated-sorted-array',
    'Search in Rotated Sorted Array',
    'Medium',
    'search-in-rotated-sorted-array',
    'In a rotated sorted array, at least one half around mid is always strictly sorted; check whether target lies inside that sorted half to decide which side to keep.',
    ['bs-rotated'],
    3
  ),
  p(
    'find-minimum-in-rotated-sorted-array',
    'Find Minimum in Rotated Sorted Array',
    'Medium',
    'find-minimum-in-rotated-sorted-array',
    'Compare mid with the rightmost element: if nums[mid] > nums[right], the inflection minimum must lie strictly to the right of mid.',
    ['bs-rotated'],
    3
  ),
  p(
    'koko-eating-bananas',
    'Koko Eating Bananas',
    'Medium',
    'koko-eating-bananas',
    'The eating speed K is monotonic: if Koko finishes in H hours at speed K, any faster speed also works. Binary search the smallest feasible speed.',
    ['bs-on-answer'],
    3
  ),
  p(
    'capacity-to-ship-packages',
    'Capacity To Ship Packages Within D Days',
    'Medium',
    'capacity-to-ship-packages-within-d-days',
    'Search between max(weights) and sum(weights); for a candidate capacity, greedily pack days and check if total days <= D.',
    ['bs-on-answer'],
    4
  ),
  p(
    'split-array-largest-sum',
    'Split Array Largest Sum',
    'Hard',
    'split-array-largest-sum',
    'Guess a maximum allowed subarray sum and count how many subarrays are needed greedily; binary search the smallest cap that needs at most K subarrays.',
    ['bs-on-answer'],
    4
  ),
  p(
    'median-of-two-sorted-arrays',
    'Median of Two Sorted Arrays',
    'Hard',
    'median-of-two-sorted-arrays',
    'Binary search how many elements to take from the smaller array so the left partition has half the total elements and every left element <= every right element.',
    ['bs-classical'],
    4
  ),
  p(
    'find-peak-element',
    'Find Peak Element',
    'Medium',
    'find-peak-element',
    'If the slope at mid is rising (nums[mid] < nums[mid + 1]), a peak is guaranteed to exist on the right side; otherwise one exists on the left.',
    ['bs-matrix-peak'],
    3
  ),
  p(
    'aggressive-cows',
    'Aggressive Cows (Magnetic Force Between Two Balls)',
    'Medium',
    'magnetic-force-between-two-balls',
    'Sort stall positions and binary search the largest minimum distance D that still lets you place all cows greedily from left to right.',
    ['bs-on-answer'],
    4,
    true,
    ['Magnetic Force Between Two Balls']
  ),

  // ── 06. Mathematics & Bit Manipulation ──
  p(
    'single-number',
    'Single Number',
    'Easy',
    'single-number',
    'XORing a number with itself gives 0, and XOR is associative—XOR every element together and all pairs cancel out.',
    ['bits-xor-properties'],
    1
  ),
  p(
    'single-number-iii',
    'Single Number III',
    'Medium',
    'single-number-iii',
    'XOR all numbers to get a ^ b, find any set bit where a and b differ, and partition the array by that bit into two groups.',
    ['bits-xor-properties'],
    4
  ),
  p(
    'counting-bits',
    'Counting Bits',
    'Easy',
    'counting-bits',
    'The number of 1 bits in i equals the number of 1 bits in (i >> 1) plus the last bit (i & 1).',
    ['bits-masking'],
    2
  ),
  p(
    'number-of-1-bits',
    'Number of 1 Bits',
    'Easy',
    'number-of-1-bits',
    'Repeatedly clear the lowest set bit with n = n & (n - 1) until n becomes 0.',
    ['bits-masking'],
    1
  ),
  p(
    'missing-number',
    'Missing Number',
    'Easy',
    'missing-number',
    'XOR all indices 0..n with all values in the array; every present number cancels its matching index.',
    ['bits-xor-properties'],
    1
  ),
  p(
    'power-of-two',
    'Power of Two',
    'Easy',
    'power-of-two',
    'A positive power of two has exactly one set bit in binary, so n > 0 and (n & (n - 1)) === 0.',
    ['bits-masking'],
    1
  ),
  p(
    'sum-of-two-integers',
    'Sum of Two Integers',
    'Medium',
    'sum-of-two-integers',
    'XOR computes the sum without carries, and (a & b) << 1 computes the carries; repeat until carry becomes 0.',
    ['bits-masking'],
    3
  ),
  p(
    'count-primes',
    'Count Primes',
    'Medium',
    'count-primes',
    'Use the Sieve of Eratosthenes: when you encounter an unmarked prime p, mark multiples starting from p * p as composite.',
    ['math-number-theory'],
    2
  ),

  // ── 07. Linked Lists ──
  p(
    'reverse-linked-list',
    'Reverse Linked List',
    'Easy',
    'reverse-linked-list',
    'Track prev, curr, and nextTemp; point curr.next to prev, then advance prev and curr forward one step.',
    ['ll-reversal'],
    1
  ),
  p(
    'reverse-linked-list-ii',
    'Reverse Linked List II',
    'Medium',
    'reverse-linked-list-ii',
    'Use a dummy node before head, walk to the node just before left, and repeatedly move the next node to the front of the sublist.',
    ['ll-reversal'],
    3
  ),
  p(
    'reverse-nodes-in-k-group',
    'Reverse Nodes in k-Group',
    'Hard',
    'reverse-nodes-in-k-group',
    'Check if at least K nodes remain ahead; if so, reverse that K-node segment and connect the previous group tail to the new head.',
    ['ll-reversal'],
    4
  ),
  p(
    'linked-list-cycle-ii',
    'Linked List Cycle II',
    'Medium',
    'linked-list-cycle-ii',
    'First detect meeting point with slow (+1) and fast (+2); then reset one pointer to head and advance both by +1—they meet at the cycle entry.',
    ['ll-fast-slow'],
    3
  ),
  p(
    'merge-two-sorted-lists',
    'Merge Two Sorted Lists',
    'Easy',
    'merge-two-sorted-lists',
    'Attach a dummy head and repeatedly append whichever of list1 or list2 has the smaller front value.',
    ['ll-merge-partition'],
    1
  ),
  p(
    'merge-k-sorted-lists',
    'Merge k Sorted Lists',
    'Hard',
    'merge-k-sorted-lists',
    'Either keep the current head of each of the K lists inside a min-heap, or merge lists in pairs using divide-and-conquer.',
    ['ll-merge-partition', 'heaps-k-way-merge'],
    4
  ),
  p(
    'remove-nth-node-from-end',
    'Remove Nth Node From End of List',
    'Medium',
    'remove-nth-node-from-end-of-list',
    'Advance a fast pointer N steps ahead of slow from a dummy node; when fast hits the end, slow sits right before the node to delete.',
    ['ll-fast-slow'],
    2
  ),
  p(
    'copy-list-with-random-pointer',
    'Copy List with Random Pointer',
    'Medium',
    'copy-list-with-random-pointer',
    'Map each original node to its clone (or interleave clones right after originals), wire next and random pointers, then separate the lists.',
    ['ll-deep-copy'],
    3
  ),
  p(
    'intersection-of-two-linked-lists',
    'Intersection of Two Linked Lists',
    'Easy',
    'intersection-of-two-linked-lists',
    'Walk pointer A and pointer B; when either reaches null, redirect it to the other list’s head so both travel the exact same total distance.',
    ['ll-fast-slow'],
    2
  ),
  p(
    'reorder-list',
    'Reorder List',
    'Medium',
    'reorder-list',
    'Find the middle node, reverse the second half in-place, and interleave the first half with the reversed second half.',
    ['ll-fast-slow', 'll-reversal'],
    3
  ),
  p(
    'palindrome-linked-list',
    'Palindrome Linked List',
    'Easy',
    'palindrome-linked-list',
    'Use slow/fast pointers to locate the midpoint, reverse the second half, and compare both halves node by node.',
    ['ll-fast-slow', 'll-reversal'],
    2
  ),
  p(
    'sort-list',
    'Sort List',
    'Medium',
    'sort-list',
    'Split the linked list at its midpoint using slow/fast pointers, recursively sort both halves, and merge them.',
    ['ll-merge-partition', 'sorting-divide-conquer'],
    3
  ),
  p(
    'lru-cache',
    'LRU Cache',
    'Medium',
    'lru-cache',
    'Pair a HashMap (key → node) for O(1) lookup with a Doubly Linked List ordered by recency so moving to front and evicting the tail both run in O(1).',
    ['ll-cache-design', 'hashing-pair-lookup'],
    4
  ),
  p(
    'lfu-cache',
    'LFU Cache',
    'Hard',
    'lfu-cache',
    'Store key → node in one map and frequency → doubly linked list in another, tracking minFreq so ties in lowest frequency evict the least-recently-used node.',
    ['ll-cache-design'],
    4
  ),
  p(
    'flatten-multilevel-doubly-linked-list',
    'Flatten a Multilevel Doubly Linked List',
    'Medium',
    'flatten-a-multilevel-doubly-linked-list',
    'Whenever a node has a child, splice the flattened child list between the node and its next pointer, updating prev pointers carefully.',
    ['ll-deep-copy'],
    3
  ),

  // ── 08. Stacks ──
  p(
    'valid-parentheses',
    'Valid Parentheses',
    'Easy',
    'valid-parentheses',
    'Push opening brackets onto a stack; on each closing bracket, verify the stack top is its matching opener and pop it.',
    ['stacks-fundamentals'],
    1
  ),
  p(
    'min-stack',
    'Min Stack',
    'Medium',
    'min-stack',
    'Store alongside each pushed value the minimum seen up to that depth (or maintain a secondary min-only stack).',
    ['stacks-fundamentals'],
    2
  ),
  p(
    'daily-temperatures',
    'Daily Temperatures',
    'Medium',
    'daily-temperatures',
    'Keep a monotonically decreasing stack of unresolved day indices; whenever a warmer day arrives, pop colder days and record the index difference.',
    ['stacks-monotonic'],
    3
  ),
  p(
    'next-greater-element-ii',
    'Next Greater Element II',
    'Medium',
    'next-greater-element-ii',
    'Simulate circular wrap-around by iterating 2 * N times using index i % N with a monotonic decreasing stack.',
    ['stacks-monotonic'],
    3
  ),
  p(
    'online-stock-span',
    'Online Stock Span',
    'Medium',
    'online-stock-span',
    'Store (price, span) pairs on a monotonic decreasing stack; pop any previous days with price <= today and add their spans to today’s span.',
    ['stacks-monotonic'],
    3
  ),
  p(
    'largest-rectangle-in-histogram',
    'Largest Rectangle in Histogram',
    'Hard',
    'largest-rectangle-in-histogram',
    'Use a monotonic increasing stack of indices: when a shorter bar arrives, pop taller bars because their right boundary is now fixed.',
    ['stacks-monotonic-contribution'],
    4
  ),
  p(
    'maximal-rectangle',
    'Maximal Rectangle',
    'Hard',
    'maximal-rectangle',
    'Build a running histogram of consecutive 1s row by row, and apply Largest Rectangle in Histogram to each row.',
    ['stacks-monotonic-contribution'],
    4
  ),
  p(
    'sum-of-subarray-minimums',
    'Sum of Subarray Minimums',
    'Medium',
    'sum-of-subarray-minimums',
    'For each element, find distance to previous smaller (strict <) and next smaller (<=) using a monotonic stack to count how many subarrays it dominates.',
    ['stacks-monotonic-contribution'],
    4
  ),
  p(
    'remove-k-digits',
    'Remove K Digits',
    'Medium',
    'remove-k-digits',
    'Scan left to right keeping digits in monotonically non-decreasing order; pop a larger previous digit whenever K > 0 and a smaller digit appears.',
    ['stacks-monotonic'],
    3
  ),
  p(
    'decode-string',
    'Decode String',
    'Medium',
    'decode-string',
    'Push the current string and repeat count onto stacks when seeing "[", and pop/repeat when seeing "]".',
    ['stacks-expression-eval'],
    3
  ),
  p(
    'basic-calculator',
    'Basic Calculator',
    'Hard',
    'basic-calculator',
    'Maintain a running result and sign; on "(", push both result and sign onto a stack and reset for the inner sub-expression.',
    ['stacks-expression-eval'],
    4
  ),

  // ── 09. Queues & Deques ──
  p(
    'implement-queue-using-stacks',
    'Implement Queue using Stacks',
    'Easy',
    'implement-queue-using-stacks',
    'Use an input stack for push and an output stack for pop/peek; only pour input into output when output is empty for amortized O(1).',
    ['queues-fundamentals'],
    1
  ),
  p(
    'design-circular-queue',
    'Design Circular Queue',
    'Medium',
    'design-circular-queue',
    'Use a fixed-size array with head, size, and modulo arithmetic ((head + size) % capacity) to wrap around cleanly.',
    ['queues-fundamentals'],
    2
  ),
  p(
    'design-circular-deque',
    'Design Circular Deque',
    'Medium',
    'design-circular-deque',
    'Maintain front and rear indices on a circular buffer, adding capacity before modulo when stepping backward.',
    ['queues-fundamentals'],
    2
  ),
  p(
    'sliding-window-maximum',
    'Sliding Window Maximum',
    'Hard',
    'sliding-window-maximum',
    'Keep a monotonically decreasing deque of indices: drop out-of-window indices from the front and smaller values from the back so the front is always the window max.',
    ['queues-monotonic-deque', 'arrays-sliding-window-fixed'],
    4
  ),
  p(
    'shortest-subarray-sum-at-least-k',
    'Shortest Subarray with Sum at Least K',
    'Hard',
    'shortest-subarray-with-sum-at-least-k',
    'Because negative numbers exist, store prefix sums in a monotonic increasing deque: pop from front when diff >= K and pop larger tails from back.',
    ['queues-monotonic-deque'],
    4
  ),
  p(
    'number-of-recent-calls',
    'Number of Recent Calls',
    'Easy',
    'number-of-recent-calls',
    'Enqueue each timestamp and pop timestamps older than t - 3000 from the front of the queue.',
    ['queues-fundamentals'],
    1
  ),

  // ── 10. Heaps & Priority Queues ──
  p(
    'top-k-frequent-elements',
    'Top K Frequent Elements',
    'Medium',
    'top-k-frequent-elements',
    'Count frequencies with a HashMap, then either keep a min-heap of size K or bucket elements by frequency.',
    ['heaps-top-k', 'hashing-frequency-mapping'],
    3
  ),
  p(
    'find-median-from-data-stream',
    'Find Median from Data Stream',
    'Hard',
    'find-median-from-data-stream',
    'Split the stream into a max-heap for the smaller half and a min-heap for the larger half, rebalancing so their sizes differ by at most 1.',
    ['heaps-two-heaps'],
    4
  ),
  p(
    'k-closest-points-to-origin',
    'K Closest Points to Origin',
    'Medium',
    'k-closest-points-to-origin',
    'Maintain a max-heap of size K keyed by squared distance x^2 + y^2; whenever size exceeds K, pop the farthest point.',
    ['heaps-top-k'],
    2
  ),
  p(
    'task-scheduler',
    'Task Scheduler',
    'Medium',
    'task-scheduler',
    'Always schedule the remaining task with the highest frequency first using a max-heap and a cooldown queue.',
    ['heaps-scheduling-greedy', 'greedy-resource-allocation'],
    3
  ),
  p(
    'meeting-rooms-ii',
    'Meeting Rooms II',
    'Medium',
    'meeting-rooms-ii',
    'Sort meetings by start time and store end times in a min-heap; if the earliest ending room frees up before the next meeting starts, reuse it.',
    ['heaps-scheduling-greedy', 'arrays-interval-merging'],
    3
  ),
  p(
    'smallest-range-k-lists',
    'Smallest Range Covering Elements from K Lists',
    'Hard',
    'smallest-range-covering-elements-from-k-lists',
    'Keep one element from each of the K lists in a min-heap while tracking the current maximum; advance the minimum pointer to shrink the range.',
    ['heaps-k-way-merge'],
    4
  ),

  // ── 11. Recursion & Backtracking ──
  p(
    'subsets',
    'Subsets',
    'Medium',
    'subsets',
    'At each index you have two choices: include the element or skip it. Record the current path at every node of the recursion tree.',
    ['backtracking-subsets-combinations'],
    2
  ),
  p(
    'subsets-ii',
    'Subsets II',
    'Medium',
    'subsets-ii',
    'Sort the input first and skip a number if it equals the previous number at the same recursion depth (i > start && nums[i] === nums[i - 1]).',
    ['backtracking-subsets-combinations'],
    3
  ),
  p(
    'permutations',
    'Permutations',
    'Medium',
    'permutations',
    'Track which indices are currently used in the path; at each step try every unused element and unmark it when backtracking.',
    ['backtracking-permutations'],
    2
  ),
  p(
    'combination-sum',
    'Combination Sum',
    'Medium',
    'combination-sum',
    'Keep candidates sorted and pass the same index i when reusing an element; stop early (prune) once remaining target < 0.',
    ['backtracking-subsets-combinations'],
    3
  ),
  p(
    'generate-parentheses',
    'Generate Parentheses',
    'Medium',
    'generate-parentheses',
    'Add "(" whenever open < n, and add ")" only when close < open so the prefix is always valid.',
    ['backtracking-constraint-pruning'],
    3
  ),
  p(
    'word-search',
    'Word Search',
    'Medium',
    'word-search',
    'Start DFS from every matching first letter, temporarily mark the cell visited, explore 4 neighbors, and restore the cell on backtrack.',
    ['backtracking-grid'],
    3
  ),
  p(
    'n-queens',
    'N-Queens',
    'Hard',
    'n-queens',
    'Place one queen per row and track occupied columns, (row - col) diagonals, and (row + col) anti-diagonals in O(1) sets.',
    ['backtracking-constraint-pruning'],
    4
  ),
  p(
    'sudoku-solver',
    'Sudoku Solver',
    'Hard',
    'sudoku-solver',
    'Track used digits per row, column, and 3x3 box; fill the next empty cell with valid digits 1–9 and backtrack if a dead end is reached.',
    ['backtracking-constraint-pruning'],
    4
  ),
  p(
    'palindrome-partitioning',
    'Palindrome Partitioning',
    'Medium',
    'palindrome-partitioning',
    'At each start index, try every end index where s[start..end] is a palindrome and recurse on end + 1.',
    ['backtracking-subsets-combinations'],
    3
  ),

  // ── 12. Greedy Algorithms ──
  p(
    'jump-game',
    'Jump Game',
    'Medium',
    'jump-game',
    'Track the farthest index reachable so far; if your loop index ever exceeds maxReach, you are stuck.',
    ['greedy-jump-reachability'],
    2
  ),
  p(
    'jump-game-ii',
    'Jump Game II',
    'Medium',
    'jump-game-ii',
    'Think of each jump as a BFS level: scan within currentEnd to compute farthest, and increment jumps when i hits currentEnd.',
    ['greedy-jump-reachability'],
    3
  ),
  p(
    'gas-station',
    'Gas Station',
    'Medium',
    'gas-station',
    'If total gas >= total cost, a unique solution exists; whenever tank drops below 0, reset the candidate start to i + 1.',
    ['greedy-resource-allocation'],
    3
  ),
  p(
    'assign-cookies',
    'Assign Cookies',
    'Easy',
    'assign-cookies',
    'Sort both greed factors and cookie sizes, then greedily satisfy the least-greedy child with the smallest cookie that fits.',
    ['greedy-resource-allocation'],
    1
  ),
  p(
    'non-overlapping-intervals',
    'Non-overlapping Intervals',
    'Medium',
    'non-overlapping-intervals',
    'Sort intervals by end time and always keep the interval that finishes earliest so maximum room remains for future intervals.',
    ['greedy-interval-scheduling'],
    3
  ),
  p(
    'partition-labels',
    'Partition Labels',
    'Medium',
    'partition-labels',
    'Record the last occurrence of every character; extend the current partition’s end to max(end, last[ch]) until i === end.',
    ['greedy-interval-scheduling'],
    3
  ),
  p(
    'candy',
    'Candy',
    'Hard',
    'candy',
    'Satisfy left-neighbor constraints in a left-to-right pass, then satisfy right-neighbor constraints in a right-to-left pass taking max.',
    ['greedy-resource-allocation'],
    4
  ),
  p(
    'min-arrows-burst-balloons',
    'Minimum Number of Arrows to Burst Balloons',
    'Medium',
    'minimum-number-of-arrows-to-burst-balloons',
    'Sort balloons by end coordinate and shoot an arrow at the earliest end; skip all subsequent balloons whose start <= arrow position.',
    ['greedy-interval-scheduling'],
    3
  ),
  p(
    'hand-of-straights',
    'Hand of Straights',
    'Medium',
    'hand-of-straights',
    'Count card frequencies and always start forming a consecutive group from the smallest available card in the map.',
    ['greedy-resource-allocation', 'hashing-frequency-mapping'],
    3
  ),
];
