/**
 * Code Quest: an original set of JavaScript practice problems (easy / medium / hard).
 *
 * Each problem has a function signature, starter code, two visible examples, at least six hidden
 * tests and a hint. Arguments and expected outputs are plain JSON values, so they travel to the
 * browser sandbox unchanged. Answers are compared with deep equality (key order ignored).
 *
 * Expected outputs are checked against independent reference solutions in
 * __tests__/career/codingReferences.ts (kept out of the API bundle), so an edit here that breaks an
 * answer fails the test suite.
 */

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const PROBLEM_TAGS = ["arrays", "strings", "hashing", "two-pointers", "stack", "recursion", "dp", "sorting", "binary-search"] as const;
export type ProblemTag = (typeof PROBLEM_TAGS)[number];

export type CodeTest = { args: unknown[]; expected: unknown };
export type CodeExample = CodeTest & { explanation?: string };

export type CodingProblem = {
  id: number;
  slug: string;
  title: string;
  difficulty: Difficulty;
  tags: ProblemTag[];
  /** The global function the user's code must define. */
  functionName: string;
  /** Display-only, TypeScript-style: "twoSum(nums: number[], target: number): number[]". */
  signature: string;
  /** Markdown-lite: paragraphs, `code`, **bold** and "- " lists. */
  statement: string;
  starterCode: string;
  hint: string;
  /** Shown to the user and used by Run. */
  examples: CodeExample[];
  /** Hidden tests, only sent by GET /problems/:slug/tests (Submit). */
  tests: CodeTest[];
};

export const CODING_PROBLEMS: CodingProblem[] = [
  {
    id: 1,
    slug: "two-sum",
    title: "Pair With Target Sum",
    difficulty: "easy",
    tags: ["arrays","hashing"],
    functionName: "twoSum",
    signature: "twoSum(nums: number[], target: number): number[]",
    statement: `Given an array of integers \`nums\` and an integer \`target\`, return the indices \`[i, j]\` of the two numbers that add up to \`target\`, with \`i < j\`.

Every input has **exactly one** answer, and you may not use the same element twice.

Constraints:
- 2 ≤ nums.length ≤ 10⁴
- -10⁹ ≤ nums[i], target ≤ 10⁹`,
    starterCode: `/**
 * @param {number[]} nums
 * @param {number} target
 * @return {number[]}
 */
function twoSum(nums, target) {
  // Your code here
}
`,
    hint: "For each number x, the partner you need is target - x. A Map from value to index lets you check for it in O(1).",
    examples: [
      { args: [[3,8,11,5],13], expected: [1,3], explanation: "nums[1] + nums[3] = 8 + 5 = 13." },
      { args: [[4,4],8], expected: [0,1] },
    ],
    tests: [
      { args: [[1,2,3,4,5],9], expected: [3,4] },
      { args: [[-3,4,3,90],0], expected: [0,2] },
      { args: [[0,7,0],0], expected: [0,2] },
      { args: [[10,-2,6,1],4], expected: [1,2] },
      { args: [[5,75,25],100], expected: [1,2] },
      { args: [[2,7,11,15,1,8],3], expected: [0,4] },
      { args: [[-1,-2,-3,-4,-5],-8], expected: [2,4] },
    ],
  },
  {
    id: 2,
    slug: "reverse-words",
    title: "Reverse the Words",
    difficulty: "easy",
    tags: ["strings","two-pointers"],
    functionName: "reverseWords",
    signature: "reverseWords(s: string): string",
    statement: `Given a sentence \`s\`, return its words in reverse order, joined by single spaces.

Words are separated by one or more spaces. The result must have no leading, trailing or repeated spaces.`,
    starterCode: `/**
 * @param {string} s
 * @return {string}
 */
function reverseWords(s) {
  // Your code here
}
`,
    hint: "Split on runs of whitespace (/\\s+/), drop empty pieces, reverse, then join with \" \".",
    examples: [
      { args: ["code every day"], expected: "day every code", explanation: "The words are reversed: day, every, code." },
      { args: ["  hello   world  "], expected: "world hello" },
    ],
    tests: [
      { args: ["a"], expected: "a" },
      { args: ["one two"], expected: "two one" },
      { args: ["   spaced    out   words "], expected: "words out spaced" },
      { args: ["The quick brown fox"], expected: "fox brown quick The" },
      { args: ["x y z w"], expected: "w z y x" },
      { args: ["  single  "], expected: "single" },
      { args: ["keep CASE As Is"], expected: "Is As CASE keep" },
    ],
  },
  {
    id: 3,
    slug: "palindrome-phrase",
    title: "Palindrome Phrase",
    difficulty: "easy",
    tags: ["strings","two-pointers"],
    functionName: "isPalindrome",
    signature: "isPalindrome(s: string): boolean",
    statement: `A phrase is a palindrome if, after lowercasing it and removing every character that is not a letter (a–z) or a digit, it reads the same forwards and backwards.

Return \`true\` if \`s\` is a palindrome phrase, otherwise \`false\`. An empty phrase counts as a palindrome.`,
    starterCode: `/**
 * @param {string} s
 * @return {boolean}
 */
function isPalindrome(s) {
  // Your code here
}
`,
    hint: "Use two pointers from both ends. Skip characters that aren't letters or digits, and compare the rest in lower case.",
    examples: [
      { args: ["Was it a car or a cat I saw?"], expected: true, explanation: "Cleaned: \"wasitacaroracatisaw\", which reads the same both ways." },
      { args: ["Code review"], expected: false },
    ],
    tests: [
      { args: [""], expected: true },
      { args: ["  ,.!"], expected: true },
      { args: ["No lemon, no melon"], expected: true },
      { args: ["ab"], expected: false },
      { args: ["1a2"], expected: false },
      { args: ["12321"], expected: true },
      { args: ["Step on no pets"], expected: true },
      { args: ["0P"], expected: false },
    ],
  },
  {
    id: 4,
    slug: "balanced-brackets",
    title: "Balanced Brackets",
    difficulty: "easy",
    tags: ["stack","strings"],
    functionName: "isBalanced",
    signature: "isBalanced(s: string): boolean",
    statement: `Given a string \`s\` that may contain the brackets \`()[]{}\` and other characters, return \`true\` if every bracket is closed by the same type of bracket in the correct order.

Characters that are not brackets are ignored.`,
    starterCode: `/**
 * @param {string} s
 * @return {boolean}
 */
function isBalanced(s) {
  // Your code here
}
`,
    hint: "Push opening brackets onto a stack. On a closing bracket, the top of the stack must be its matching opener.",
    examples: [
      { args: ["fn(a[0], {b: 1})"], expected: true },
      { args: ["(]"], expected: false, explanation: "\"(\" is closed by \"]\", which doesn't match." },
    ],
    tests: [
      { args: [""], expected: true },
      { args: ["()[]{}"], expected: true },
      { args: ["([)]"], expected: false },
      { args: ["((("], expected: false },
      { args: ["{[]}"], expected: true },
      { args: [")("], expected: false },
      { args: ["if (x) { y[1] = (2); }"], expected: true },
      { args: ["]"], expected: false },
    ],
  },
  {
    id: 5,
    slug: "best-day-to-trade",
    title: "Best Day to Trade",
    difficulty: "easy",
    tags: ["arrays","dp"],
    functionName: "maxProfit",
    signature: "maxProfit(prices: number[]): number",
    statement: `\`prices[i]\` is the price of a stock on day \`i\`. You may buy once and sell once, on a later day.

Return the largest profit you can make, or \`0\` if no profit is possible.`,
    starterCode: `/**
 * @param {number[]} prices
 * @return {number}
 */
function maxProfit(prices) {
  // Your code here
}
`,
    hint: "Walk through the days once, remembering the lowest price so far. The best sale today is price - lowestSoFar.",
    examples: [
      { args: [[7,1,5,3,6,4]], expected: 5, explanation: "Buy at 1 (day 1), sell at 6 (day 4): profit 5." },
      { args: [[9,7,4,1]], expected: 0 },
    ],
    tests: [
      { args: [[1]], expected: 0 },
      { args: [[1,2]], expected: 1 },
      { args: [[2,1]], expected: 0 },
      { args: [[3,3,3]], expected: 0 },
      { args: [[2,4,1,7]], expected: 6 },
      { args: [[5,11,3,50,60,90]], expected: 87 },
      { args: [[10,1,10,1,10]], expected: 9 },
    ],
  },
  {
    id: 6,
    slug: "first-unique-character",
    title: "First Unique Character",
    difficulty: "easy",
    tags: ["strings","hashing"],
    functionName: "firstUniqueChar",
    signature: "firstUniqueChar(s: string): number",
    statement: `Return the index of the first character in \`s\` that appears exactly once. If there is none, return \`-1\`.`,
    starterCode: `/**
 * @param {string} s
 * @return {number}
 */
function firstUniqueChar(s) {
  // Your code here
}
`,
    hint: "Count every character in one pass, then find the first index whose count is 1 in a second pass.",
    examples: [
      { args: ["swiss"], expected: 1, explanation: "\"w\" at index 1 appears once." },
      { args: ["aabb"], expected: -1 },
    ],
    tests: [
      { args: ["a"], expected: 0 },
      { args: [""], expected: -1 },
      { args: ["leetcode"], expected: 0 },
      { args: ["loveleetcode"], expected: 2 },
      { args: ["abcabcd"], expected: 6 },
      { args: ["zzzzy"], expected: 4 },
      { args: ["AaBb"], expected: 0 },
    ],
  },
  {
    id: 7,
    slug: "merge-sorted-lists",
    title: "Merge Two Sorted Lists",
    difficulty: "easy",
    tags: ["arrays","two-pointers","sorting"],
    functionName: "mergeSorted",
    signature: "mergeSorted(a: number[], b: number[]): number[]",
    statement: `\`a\` and \`b\` are each sorted in ascending order. Return a new array with all their numbers, also sorted in ascending order.

Try to do it in O(a.length + b.length) without calling \`sort\`.`,
    starterCode: `/**
 * @param {number[]} a
 * @param {number[]} b
 * @return {number[]}
 */
function mergeSorted(a, b) {
  // Your code here
}
`,
    hint: "Keep one pointer in each array and always take the smaller current value.",
    examples: [
      { args: [[1,4,9],[2,3,10]], expected: [1,2,3,4,9,10] },
      { args: [[],[5]], expected: [5] },
    ],
    tests: [
      { args: [[],[]], expected: [] },
      { args: [[1],[]], expected: [1] },
      { args: [[1,1,1],[1,1]], expected: [1,1,1,1,1] },
      { args: [[-5,0,5],[-6,6]], expected: [-6,-5,0,5,6] },
      { args: [[1,2,3],[4,5,6]], expected: [1,2,3,4,5,6] },
      { args: [[4,5,6],[1,2,3]], expected: [1,2,3,4,5,6] },
      { args: [[2,2,8],[1,2,9,12]], expected: [1,2,2,2,8,9,12] },
    ],
  },
  {
    id: 8,
    slug: "binary-search",
    title: "Find It Fast",
    difficulty: "easy",
    tags: ["binary-search","arrays"],
    functionName: "search",
    signature: "search(nums: number[], target: number): number",
    statement: `\`nums\` is sorted in ascending order and has no duplicates. Return the index of \`target\`, or \`-1\` if it isn't there.

Your solution should run in O(log n).`,
    starterCode: `/**
 * @param {number[]} nums
 * @param {number} target
 * @return {number}
 */
function search(nums, target) {
  // Your code here
}
`,
    hint: "Keep a [lo, hi] range. Compare the middle element with the target and throw away the half that can't contain it.",
    examples: [
      { args: [[-4,0,3,7,12],7], expected: 3 },
      { args: [[1,3,5],2], expected: -1 },
    ],
    tests: [
      { args: [[5],5], expected: 0 },
      { args: [[5],1], expected: -1 },
      { args: [[],3], expected: -1 },
      { args: [[1,2,3,4,5,6,7,8],1], expected: 0 },
      { args: [[1,2,3,4,5,6,7,8],8], expected: 7 },
      { args: [[-10,-3,0,2],-3], expected: 1 },
      { args: [[2,4,6,8,10],11], expected: -1 },
    ],
  },
  {
    id: 9,
    slug: "missing-number",
    title: "The Missing Number",
    difficulty: "easy",
    tags: ["arrays","hashing"],
    functionName: "missingNumber",
    signature: "missingNumber(nums: number[]): number",
    statement: `\`nums\` contains \`n\` distinct numbers taken from the range \`0..n\` (inclusive). Exactly one number from that range is missing. Return it.`,
    starterCode: `/**
 * @param {number[]} nums
 * @return {number}
 */
function missingNumber(nums) {
  // Your code here
}
`,
    hint: "The numbers 0..n add up to n(n+1)/2. Subtract the actual sum.",
    examples: [
      { args: [[3,0,1]], expected: 2, explanation: "n = 3, so the range is 0..3 and 2 is missing." },
      { args: [[0,1]], expected: 2 },
    ],
    tests: [
      { args: [[0]], expected: 1 },
      { args: [[1]], expected: 0 },
      { args: [[9,6,4,2,3,5,7,0,1]], expected: 8 },
      { args: [[1,2,3,4]], expected: 0 },
      { args: [[0,2]], expected: 1 },
      { args: [[5,4,3,2,1,0]], expected: 6 },
      { args: [[2,0]], expected: 1 },
    ],
  },
  {
    id: 10,
    slug: "anagram-check",
    title: "Anagram Check",
    difficulty: "easy",
    tags: ["strings","hashing","sorting"],
    functionName: "isAnagram",
    signature: "isAnagram(s: string, t: string): boolean",
    statement: `Return \`true\` if \`t\` uses exactly the same characters as \`s\`, each the same number of times (case-sensitive).`,
    starterCode: `/**
 * @param {string} s
 * @param {string} t
 * @return {boolean}
 */
function isAnagram(s, t) {
  // Your code here
}
`,
    hint: "Count characters of s up and characters of t down; every count must end at zero. Or compare the sorted strings.",
    examples: [
      { args: ["listen","silent"], expected: true },
      { args: ["rat","car"], expected: false },
    ],
    tests: [
      { args: ["",""], expected: true },
      { args: ["a","a"], expected: true },
      { args: ["ab","a"], expected: false },
      { args: ["aab","abb"], expected: false },
      { args: ["Dusty","study"], expected: false },
      { args: ["anagram","nagaram"], expected: true },
      { args: ["abc","cbad"], expected: false },
    ],
  },
  {
    id: 11,
    slug: "climbing-stairs",
    title: "Climbing Stairs",
    difficulty: "easy",
    tags: ["dp","recursion"],
    functionName: "climbStairs",
    signature: "climbStairs(n: number): number",
    statement: `You're climbing a staircase with \`n\` steps. Each move climbs 1 or 2 steps. In how many different ways can you reach the top?

Constraints:
- 1 ≤ n ≤ 45`,
    starterCode: `/**
 * @param {number} n
 * @return {number}
 */
function climbStairs(n) {
  // Your code here
}
`,
    hint: "To stand on step n you came from step n-1 or n-2, so ways(n) = ways(n-1) + ways(n-2). Plain recursion is too slow for n = 45: keep two running values.",
    examples: [
      { args: [2], expected: 2, explanation: "1+1 or 2." },
      { args: [3], expected: 3 },
    ],
    tests: [
      { args: [1], expected: 1 },
      { args: [4], expected: 5 },
      { args: [5], expected: 8 },
      { args: [10], expected: 89 },
      { args: [20], expected: 10946 },
      { args: [35], expected: 14930352 },
      { args: [45], expected: 1836311903 },
    ],
  },
  {
    id: 12,
    slug: "longest-common-prefix",
    title: "Longest Common Prefix",
    difficulty: "easy",
    tags: ["strings"],
    functionName: "longestCommonPrefix",
    signature: "longestCommonPrefix(words: string[]): string",
    statement: `Return the longest string that every word in \`words\` starts with. Return \`""\` if there is none or the list is empty.`,
    starterCode: `/**
 * @param {string[]} words
 * @return {string}
 */
function longestCommonPrefix(words) {
  // Your code here
}
`,
    hint: "Start with the first word as the prefix and shorten it until every other word starts with it.",
    examples: [
      { args: [["interview","internet","interval"]], expected: "inter" },
      { args: [["dog","racecar"]], expected: "" },
    ],
    tests: [
      { args: [[]], expected: "" },
      { args: [["solo"]], expected: "solo" },
      { args: [["","a"]], expected: "" },
      { args: [["same","same"]], expected: "same" },
      { args: [["prefix","pre","prepare"]], expected: "pre" },
      { args: [["ab","abc","abcd"]], expected: "ab" },
      { args: [["Abc","abc"]], expected: "" },
    ],
  },
  {
    id: 13,
    slug: "group-anagrams",
    title: "Group the Anagrams",
    difficulty: "medium",
    tags: ["hashing","strings","sorting"],
    functionName: "groupAnagrams",
    signature: "groupAnagrams(words: string[]): string[][]",
    statement: `Group the words that are anagrams of each other.

Order matters so the answer can be checked:
- groups appear in the order their first word appears in \`words\`
- inside a group, words keep their original order`,
    starterCode: `/**
 * @param {string[]} words
 * @return {string[][]}
 */
function groupAnagrams(words) {
  // Your code here
}
`,
    hint: "Two words are anagrams when their sorted letters match. Use the sorted word as a Map key; a Map remembers insertion order.",
    examples: [
      { args: [["eat","tea","tan","ate","nat","bat"]], expected: [["eat","tea","ate"],["tan","nat"],["bat"]] },
      { args: [["a"]], expected: [["a"]] },
    ],
    tests: [
      { args: [[]], expected: [] },
      { args: [[""]], expected: [[""]] },
      { args: [["",""]], expected: [["",""]] },
      { args: [["abc","bca","xyz","cab","zyx"]], expected: [["abc","bca","cab"],["xyz","zyx"]] },
      { args: [["ab","ba","ab"]], expected: [["ab","ba","ab"]] },
      { args: [["one","two","three"]], expected: [["one"],["two"],["three"]] },
      { args: [["listen","google","silent","enlist","gogole"]], expected: [["listen","silent","enlist"],["google","gogole"]] },
    ],
  },
  {
    id: 14,
    slug: "longest-unique-substring",
    title: "Longest Run Without Repeats",
    difficulty: "medium",
    tags: ["strings","hashing","two-pointers"],
    functionName: "lengthOfLongestSubstring",
    signature: "lengthOfLongestSubstring(s: string): number",
    statement: `Return the length of the longest substring of \`s\` in which no character repeats.`,
    starterCode: `/**
 * @param {string} s
 * @return {number}
 */
function lengthOfLongestSubstring(s) {
  // Your code here
}
`,
    hint: "Slide a window: remember the last index of every character, and when you see a repeat inside the window, move the window's start just past it.",
    examples: [
      { args: ["abcabcbb"], expected: 3, explanation: "\"abc\" has length 3." },
      { args: ["bbbb"], expected: 1 },
    ],
    tests: [
      { args: [""], expected: 0 },
      { args: [" "], expected: 1 },
      { args: ["pwwkew"], expected: 3 },
      { args: ["dvdf"], expected: 3 },
      { args: ["abba"], expected: 2 },
      { args: ["abcdefg"], expected: 7 },
      { args: ["tmmzuxt"], expected: 5 },
    ],
  },
  {
    id: 15,
    slug: "product-except-self",
    title: "Product of Everything Else",
    difficulty: "medium",
    tags: ["arrays"],
    functionName: "productExceptSelf",
    signature: "productExceptSelf(nums: number[]): number[]",
    statement: `Return an array \`out\` where \`out[i]\` is the product of every element of \`nums\` except \`nums[i]\`.

Do it in O(n) **without** using division.`,
    starterCode: `/**
 * @param {number[]} nums
 * @return {number[]}
 */
function productExceptSelf(nums) {
  // Your code here
}
`,
    hint: "out[i] = (product of everything left of i) × (product of everything right of i). Two passes, one from each side.",
    examples: [
      { args: [[1,2,3,4]], expected: [24,12,8,6] },
      { args: [[-1,1,0,-3,3]], expected: [0,0,9,0,0] },
    ],
    tests: [
      { args: [[2,3]], expected: [3,2] },
      { args: [[0,0]], expected: [0,0] },
      { args: [[5,0,2]], expected: [0,10,0] },
      { args: [[1,1,1,1]], expected: [1,1,1,1] },
      { args: [[-2,-3,4]], expected: [-12,-8,6] },
      { args: [[10,3,5,6,2]], expected: [180,600,360,300,900] },
      { args: [[7,-1,0,2,0]], expected: [0,0,0,0,0] },
    ],
  },
  {
    id: 16,
    slug: "three-sum-zero",
    title: "Three That Cancel Out",
    difficulty: "medium",
    tags: ["arrays","two-pointers","sorting"],
    functionName: "threeSum",
    signature: "threeSum(nums: number[]): number[][]",
    statement: `Return every **unique** triplet of values from \`nums\` (using three different positions) that adds up to \`0\`.

So the answer can be checked:
- sort each triplet ascending
- sort the list of triplets ascending (by first, then second, then third value)`,
    starterCode: `/**
 * @param {number[]} nums
 * @return {number[][]}
 */
function threeSum(nums) {
  // Your code here
}
`,
    hint: "Sort the array, fix the first value, then use two pointers on the rest. Skip equal neighbours to avoid duplicate triplets.",
    examples: [
      { args: [[-1,0,1,2,-1,-4]], expected: [[-1,-1,2],[-1,0,1]] },
      { args: [[0,1,1]], expected: [] },
    ],
    tests: [
      { args: [[]], expected: [] },
      { args: [[0,0,0]], expected: [[0,0,0]] },
      { args: [[0,0,0,0]], expected: [[0,0,0]] },
      { args: [[-2,0,1,1,2]], expected: [[-2,0,2],[-2,1,1]] },
      { args: [[3,-2,1,0]], expected: [] },
      { args: [[-4,-1,-1,0,1,2]], expected: [[-1,-1,2],[-1,0,1]] },
      { args: [[1,2,-3,4,-1,-2,0]], expected: [[-3,-1,4],[-3,1,2],[-2,0,2],[-1,0,1]] },
    ],
  },
  {
    id: 17,
    slug: "warmer-days",
    title: "Wait for a Warmer Day",
    difficulty: "medium",
    tags: ["stack","arrays"],
    functionName: "dailyTemperatures",
    signature: "dailyTemperatures(temps: number[]): number[]",
    statement: `\`temps[i]\` is the temperature on day \`i\`. For each day, return how many days you have to wait for a **strictly** warmer day, or \`0\` if it never comes.`,
    starterCode: `/**
 * @param {number[]} temps
 * @return {number[]}
 */
function dailyTemperatures(temps) {
  // Your code here
}
`,
    hint: "Keep a stack of indices whose warmer day you haven't found yet. Each new day pops (and answers) every colder day on top of the stack.",
    examples: [
      { args: [[73,74,75,71,69,72,76,73]], expected: [1,1,4,2,1,1,0,0] },
      { args: [[30,60,90]], expected: [1,1,0] },
    ],
    tests: [
      { args: [[50]], expected: [0] },
      { args: [[90,80,70]], expected: [0,0,0] },
      { args: [[70,70,71]], expected: [2,1,0] },
      { args: [[30,40,50,60]], expected: [1,1,1,0] },
      { args: [[55,38,53,81,61,93,97,32,43,78]], expected: [3,1,1,2,1,1,0,1,1,0] },
      { args: [[1,3,2,4,1,5]], expected: [1,2,1,2,1,0] },
      { args: [[40,40,40]], expected: [0,0,0] },
    ],
  },
  {
    id: 18,
    slug: "coin-change",
    title: "Fewest Coins",
    difficulty: "medium",
    tags: ["dp"],
    functionName: "coinChange",
    signature: "coinChange(coins: number[], amount: number): number",
    statement: `You have an unlimited supply of each coin value in \`coins\`. Return the fewest coins that add up to \`amount\`, or \`-1\` if it can't be done. \`amount = 0\` needs \`0\` coins.

Constraints:
- 1 ≤ coins.length ≤ 12
- 0 ≤ amount ≤ 10⁴`,
    starterCode: `/**
 * @param {number[]} coins
 * @param {number} amount
 * @return {number}
 */
function coinChange(coins, amount) {
  // Your code here
}
`,
    hint: "Greedy fails (try coins [1, 3, 4] and amount 6). Build best[a] for every a from 0 to amount: best[a] = 1 + min(best[a - c]).",
    examples: [
      { args: [[1,2,5],11], expected: 3, explanation: "5 + 5 + 1." },
      { args: [[2],3], expected: -1 },
    ],
    tests: [
      { args: [[1],0], expected: 0 },
      { args: [[1,3,4],6], expected: 2 },
      { args: [[2,5,10,1],27], expected: 4 },
      { args: [[186,419,83,408],6249], expected: 20 },
      { args: [[3,7],5], expected: -1 },
      { args: [[7],49], expected: 7 },
      { args: [[5,9],23], expected: 3 },
    ],
  },
  {
    id: 19,
    slug: "street-robber",
    title: "Houses on a Quiet Street",
    difficulty: "medium",
    tags: ["dp","arrays"],
    functionName: "rob",
    signature: "rob(nums: number[]): number",
    statement: `A row of houses holds \`nums[i]\` coins each. You may collect from any houses as long as you never take from two **adjacent** houses. Return the most coins you can collect.`,
    starterCode: `/**
 * @param {number[]} nums
 * @return {number}
 */
function rob(nums) {
  // Your code here
}
`,
    hint: "At each house you either take it (plus the best up to two houses back) or skip it (best up to the previous house).",
    examples: [
      { args: [[2,7,9,3,1]], expected: 12, explanation: "2 + 9 + 1 = 12." },
      { args: [[1,2,3,1]], expected: 4 },
    ],
    tests: [
      { args: [[]], expected: 0 },
      { args: [[5]], expected: 5 },
      { args: [[2,1]], expected: 2 },
      { args: [[2,1,1,2]], expected: 4 },
      { args: [[10,1,1,10,1]], expected: 20 },
      { args: [[0,0,0]], expected: 0 },
      { args: [[6,7,1,30,8,2,4]], expected: 41 },
    ],
  },
  {
    id: 20,
    slug: "search-rotated-array",
    title: "Search a Rotated Array",
    difficulty: "medium",
    tags: ["binary-search","arrays"],
    functionName: "searchRotated",
    signature: "searchRotated(nums: number[], target: number): number",
    statement: `An ascending array of distinct numbers was rotated at an unknown point (for example \`[0,1,2,4,5,6,7]\` became \`[4,5,6,7,0,1,2]\`). Return the index of \`target\`, or \`-1\`.

Aim for O(log n).`,
    starterCode: `/**
 * @param {number[]} nums
 * @param {number} target
 * @return {number}
 */
function searchRotated(nums, target) {
  // Your code here
}
`,
    hint: "At every step one half of [lo, hi] is sorted. Check whether the target lies inside that sorted half to decide which half to keep.",
    examples: [
      { args: [[4,5,6,7,0,1,2],0], expected: 4 },
      { args: [[4,5,6,7,0,1,2],3], expected: -1 },
    ],
    tests: [
      { args: [[1],0], expected: -1 },
      { args: [[1],1], expected: 0 },
      { args: [[3,1],1], expected: 1 },
      { args: [[5,1,3],5], expected: 0 },
      { args: [[6,7,1,2,3,4,5],6], expected: 0 },
      { args: [[2,3,4,5,6,7,1],1], expected: 6 },
      { args: [[1,2,3,4,5],4], expected: 3 },
    ],
  },
  {
    id: 21,
    slug: "minimum-in-rotated-array",
    title: "Smallest in a Rotated Array",
    difficulty: "medium",
    tags: ["binary-search"],
    functionName: "findMin",
    signature: "findMin(nums: number[]): number",
    statement: `An ascending array of distinct numbers was rotated at an unknown point. Return its smallest element in O(log n).`,
    starterCode: `/**
 * @param {number[]} nums
 * @return {number}
 */
function findMin(nums) {
  // Your code here
}
`,
    hint: "Compare the middle element with the last one: if it's bigger, the minimum is to the right of mid; otherwise it's at mid or to the left.",
    examples: [
      { args: [[3,4,5,1,2]], expected: 1 },
      { args: [[11,13,15,17]], expected: 11 },
    ],
    tests: [
      { args: [[1]], expected: 1 },
      { args: [[2,1]], expected: 1 },
      { args: [[4,5,6,7,0,1,2]], expected: 0 },
      { args: [[5,6,7,8,9,1]], expected: 1 },
      { args: [[2,3,4,5,1]], expected: 1 },
      { args: [[-3,-2,-1]], expected: -3 },
      { args: [[10,-10,0,5]], expected: -10 },
    ],
  },
  {
    id: 22,
    slug: "all-permutations",
    title: "Every Arrangement",
    difficulty: "medium",
    tags: ["recursion","arrays"],
    functionName: "permutations",
    signature: "permutations(nums: number[]): number[][]",
    statement: `\`nums\` holds distinct integers. Return every possible ordering of them, sorted in **lexicographic** order (compare arrays element by element).`,
    starterCode: `/**
 * @param {number[]} nums
 * @return {number[][]}
 */
function permutations(nums) {
  // Your code here
}
`,
    hint: "Sort nums first, then build arrangements recursively, trying the remaining numbers from smallest to largest. They come out already in lexicographic order.",
    examples: [
      { args: [[1,2,3]], expected: [[1,2,3],[1,3,2],[2,1,3],[2,3,1],[3,1,2],[3,2,1]] },
      { args: [[0,1]], expected: [[0,1],[1,0]] },
    ],
    tests: [
      { args: [[1]], expected: [[1]] },
      { args: [[]], expected: [[]] },
      { args: [[2,1]], expected: [[1,2],[2,1]] },
      { args: [[3,1,2]], expected: [[1,2,3],[1,3,2],[2,1,3],[2,3,1],[3,1,2],[3,2,1]] },
      { args: [[-1,0,1]], expected: [[-1,0,1],[-1,1,0],[0,-1,1],[0,1,-1],[1,-1,0],[1,0,-1]] },
      { args: [[4,3,2,1]], expected: [[1,2,3,4],[1,2,4,3],[1,3,2,4],[1,3,4,2],[1,4,2,3],[1,4,3,2],[2,1,3,4],[2,1,4,3],[2,3,1,4],[2,3,4,1],[2,4,1,3],[2,4,3,1],[3,1,2,4],[3,1,4,2],[3,2,1,4],[3,2,4,1],[3,4,1,2],[3,4,2,1],[4,1,2,3],[4,1,3,2],[4,2,1,3],[4,2,3,1],[4,3,1,2],[4,3,2,1]] },
      { args: [[5,-5]], expected: [[-5,5],[5,-5]] },
    ],
  },
  {
    id: 23,
    slug: "balanced-parentheses",
    title: "All Balanced Parentheses",
    difficulty: "medium",
    tags: ["recursion","strings"],
    functionName: "generateParentheses",
    signature: "generateParentheses(n: number): string[]",
    statement: `Return every string of \`n\` pairs of balanced parentheses, sorted in ascending order (\`"("\` comes before \`")"\`).`,
    starterCode: `/**
 * @param {number} n
 * @return {string[]}
 */
function generateParentheses(n) {
  // Your code here
}
`,
    hint: "Build strings character by character: add \"(\" while you have some left, and \")\" only when it would close an open one.",
    examples: [
      { args: [2], expected: ["(())","()()"] },
      { args: [1], expected: ["()"] },
    ],
    tests: [
      { args: [0], expected: [""] },
      { args: [3], expected: ["((()))","(()())","(())()","()(())","()()()"] },
      { args: [4], expected: ["(((())))","((()()))","((())())","((()))()","(()(()))","(()()())","(()())()","(())(())","(())()()","()((()))","()(()())","()(())()","()()(())","()()()()"] },
      { args: [1], expected: ["()"] },
      { args: [2], expected: ["(())","()()"] },
      { args: [5], expected: ["((((()))))","(((()())))","(((())()))","(((()))())","(((())))()","((()(())))","((()()()))","((()())())","((()()))()","((())(()))","((())()())","((())())()","((()))(())","((()))()()","(()((())))","(()(()()))","(()(())())","(()(()))()","(()()(()))","(()()()())","(()()())()","(()())(())","(()())()()","(())((()))","(())(()())","(())(())()","(())()(())","(())()()()","()(((())))","()((()()))","()((())())","()((()))()","()(()(()))","()(()()())","()(()())()","()(())(())","()(())()()","()()((()))","()()(()())","()()(())()","()()()(())","()()()()()"] },
    ],
  },
  {
    id: 24,
    slug: "merge-intervals",
    title: "Merge Overlapping Meetings",
    difficulty: "medium",
    tags: ["sorting","arrays"],
    functionName: "mergeIntervals",
    signature: "mergeIntervals(intervals: number[][]): number[][]",
    statement: `Each interval is \`[start, end]\`. Merge every pair that overlaps (touching ends, like \`[1,4]\` and \`[4,5]\`, count as overlapping) and return the result sorted by start.`,
    starterCode: `/**
 * @param {number[][]} intervals
 * @return {number[][]}
 */
function mergeIntervals(intervals) {
  // Your code here
}
`,
    hint: "Sort by start. Then each interval either extends the last merged one (start ≤ its end) or starts a new one.",
    examples: [
      { args: [[[1,3],[2,6],[8,10],[15,18]]], expected: [[1,6],[8,10],[15,18]] },
      { args: [[[1,4],[4,5]]], expected: [[1,5]] },
    ],
    tests: [
      { args: [[]], expected: [] },
      { args: [[[5,7]]], expected: [[5,7]] },
      { args: [[[6,8],[1,9],[2,4]]], expected: [[1,9]] },
      { args: [[[1,2],[3,4]]], expected: [[1,2],[3,4]] },
      { args: [[[3,5],[1,2],[2,3]]], expected: [[1,5]] },
      { args: [[[1,10],[2,3],[4,5],[11,12]]], expected: [[1,10],[11,12]] },
      { args: [[[0,0],[0,0]]], expected: [[0,0]] },
    ],
  },
  {
    id: 25,
    slug: "kth-largest",
    title: "The K-th Largest",
    difficulty: "medium",
    tags: ["sorting","arrays"],
    functionName: "kthLargest",
    signature: "kthLargest(nums: number[], k: number): number",
    statement: `Return the \`k\`-th largest element of \`nums\` in sorted order (not the k-th distinct). \`1 ≤ k ≤ nums.length\`.`,
    starterCode: `/**
 * @param {number[]} nums
 * @param {number} k
 * @return {number}
 */
function kthLargest(nums, k) {
  // Your code here
}
`,
    hint: "Sorting descending works in O(n log n). For bonus points, keep a min-heap of size k, or use quickselect.",
    examples: [
      { args: [[3,2,1,5,6,4],2], expected: 5 },
      { args: [[3,2,3,1,2,4,5,5,6],4], expected: 4 },
    ],
    tests: [
      { args: [[1],1], expected: 1 },
      { args: [[2,1],2], expected: 1 },
      { args: [[7,7,7],2], expected: 7 },
      { args: [[-1,-5,3],1], expected: 3 },
      { args: [[9,3,2,8,1,10],3], expected: 8 },
      { args: [[5,4,3,2,1],5], expected: 1 },
      { args: [[100,20,3,20],2], expected: 20 },
    ],
  },
  {
    id: 26,
    slug: "reverse-polish",
    title: "Calculator Stack",
    difficulty: "medium",
    tags: ["stack"],
    functionName: "evalRPN",
    signature: "evalRPN(tokens: string[]): number",
    statement: `Evaluate an expression in Reverse Polish Notation. Tokens are integers or one of \`+ - * /\`. Division truncates toward zero (\`7 / -2\` is \`-3\`). The expression is always valid and never divides by zero.`,
    starterCode: `/**
 * @param {string[]} tokens
 * @return {number}
 */
function evalRPN(tokens) {
  // Your code here
}
`,
    hint: "Push numbers onto a stack. An operator pops two values (the second pop is the left operand), applies itself and pushes the result.",
    examples: [
      { args: [["2","1","+","3","*"]], expected: 9, explanation: "(2 + 1) × 3 = 9." },
      { args: [["4","13","5","/","+"]], expected: 6 },
    ],
    tests: [
      { args: [["42"]], expected: 42 },
      { args: [["7","-2","/"]], expected: -3 },
      { args: [["3","4","-"]], expected: -1 },
      { args: [["10","6","9","3","+","-11","*","/","*","17","+","5","+"]], expected: 22 },
      { args: [["-3","3","*"]], expected: -9 },
      { args: [["1","2","+","3","+","4","+"]], expected: 10 },
      { args: [["0","5","/"]], expected: 0 },
    ],
  },
  {
    id: 27,
    slug: "edit-distance",
    title: "Edit Distance",
    difficulty: "hard",
    tags: ["dp","strings"],
    functionName: "editDistance",
    signature: "editDistance(a: string, b: string): number",
    statement: `Return the minimum number of single-character edits (insert, delete or replace) that turn \`a\` into \`b\`.`,
    starterCode: `/**
 * @param {string} a
 * @param {string} b
 * @return {number}
 */
function editDistance(a, b) {
  // Your code here
}
`,
    hint: "dist[i][j] is the answer for the first i characters of a and the first j of b. If the characters match, it's dist[i-1][j-1]; otherwise 1 + the smallest of the three neighbours.",
    examples: [
      { args: ["horse","ros"], expected: 3, explanation: "horse → rorse → rose → ros." },
      { args: ["","abc"], expected: 3 },
    ],
    tests: [
      { args: ["",""], expected: 0 },
      { args: ["same","same"], expected: 0 },
      { args: ["intention","execution"], expected: 5 },
      { args: ["kitten","sitting"], expected: 3 },
      { args: ["abc",""], expected: 3 },
      { args: ["flaw","lawn"], expected: 2 },
      { args: ["a","b"], expected: 1 },
    ],
  },
  {
    id: 28,
    slug: "rain-water",
    title: "Rain Between the Bars",
    difficulty: "hard",
    tags: ["two-pointers","arrays","stack"],
    functionName: "trap",
    signature: "trap(heights: number[]): number",
    statement: `\`heights\` describes bars of width 1. After it rains, how many units of water are trapped between the bars?

Aim for O(n) time and O(1) extra space.`,
    starterCode: `/**
 * @param {number[]} heights
 * @return {number}
 */
function trap(heights) {
  // Your code here
}
`,
    hint: "Water above bar i is min(highest bar to its left, highest to its right) - heights[i]. Two pointers can track both maxima while moving inwards.",
    examples: [
      { args: [[0,1,0,2,1,0,1,3,2,1,2,1]], expected: 6 },
      { args: [[4,2,0,3,2,5]], expected: 9 },
    ],
    tests: [
      { args: [[]], expected: 0 },
      { args: [[1]], expected: 0 },
      { args: [[2,0,2]], expected: 2 },
      { args: [[3,0,0,2,0,4]], expected: 10 },
      { args: [[1,2,3,4]], expected: 0 },
      { args: [[5,4,1,2]], expected: 1 },
      { args: [[0,7,1,4,6]], expected: 7 },
    ],
  },
  {
    id: 29,
    slug: "largest-rectangle",
    title: "Largest Rectangle in a Skyline",
    difficulty: "hard",
    tags: ["stack","arrays"],
    functionName: "largestRectangle",
    signature: "largestRectangle(heights: number[]): number",
    statement: `\`heights\` describes adjacent bars of width 1. Return the area of the largest rectangle that fits entirely inside the bars.

Aim for O(n).`,
    starterCode: `/**
 * @param {number[]} heights
 * @return {number}
 */
function largestRectangle(heights) {
  // Your code here
}
`,
    hint: "Keep a stack of increasing heights. When a lower bar arrives, pop: each popped bar's rectangle stretches from the new stack top to the current index.",
    examples: [
      { args: [[2,1,5,6,2,3]], expected: 10, explanation: "Bars 5 and 6 make a 5 × 2 rectangle." },
      { args: [[2,4]], expected: 4 },
    ],
    tests: [
      { args: [[]], expected: 0 },
      { args: [[7]], expected: 7 },
      { args: [[1,1,1,1]], expected: 4 },
      { args: [[6,2,5,4,5,1,6]], expected: 12 },
      { args: [[0,0]], expected: 0 },
      { args: [[1,2,3,4,5]], expected: 9 },
      { args: [[5,4,3,2,1]], expected: 9 },
    ],
  },
  {
    id: 30,
    slug: "median-of-two-sorted",
    title: "Median of Two Sorted Arrays",
    difficulty: "hard",
    tags: ["binary-search","arrays"],
    functionName: "findMedianSortedArrays",
    signature: "findMedianSortedArrays(a: number[], b: number[]): number",
    statement: `\`a\` and \`b\` are sorted ascending and together hold at least one number. Return the median of all their numbers combined (the mean of the two middle values when the total count is even).

Aim for O(log(min(a.length, b.length))).`,
    starterCode: `/**
 * @param {number[]} a
 * @param {number[]} b
 * @return {number}
 */
function findMedianSortedArrays(a, b) {
  // Your code here
}
`,
    hint: "Binary-search how many elements of the shorter array go into the left half; the left half's max must be ≤ the right half's min.",
    examples: [
      { args: [[1,3],[2]], expected: 2 },
      { args: [[1,2],[3,4]], expected: 2.5 },
    ],
    tests: [
      { args: [[],[1]], expected: 1 },
      { args: [[2],[]], expected: 2 },
      { args: [[0,0],[0,0]], expected: 0 },
      { args: [[1,5,9],[2,3,4,10]], expected: 4 },
      { args: [[-5,-3],[-4]], expected: -4 },
      { args: [[1,2,3,4,5,6],[7]], expected: 4 },
      { args: [[100],[1,2,3]], expected: 2.5 },
    ],
  },
  {
    id: 31,
    slug: "n-queens-count",
    title: "Peaceful Queens",
    difficulty: "hard",
    tags: ["recursion"],
    functionName: "totalNQueens",
    signature: "totalNQueens(n: number): number",
    statement: `Count the ways to place \`n\` queens on an \`n × n\` chessboard so that no two attack each other (same row, column or diagonal).

Constraints:
- 1 ≤ n ≤ 9`,
    starterCode: `/**
 * @param {number} n
 * @return {number}
 */
function totalNQueens(n) {
  // Your code here
}
`,
    hint: "Place one queen per row with backtracking. Track used columns and both diagonals (row - col and row + col) in sets.",
    examples: [
      { args: [4], expected: 2 },
      { args: [1], expected: 1 },
    ],
    tests: [
      { args: [2], expected: 0 },
      { args: [3], expected: 0 },
      { args: [5], expected: 10 },
      { args: [6], expected: 4 },
      { args: [7], expected: 40 },
      { args: [8], expected: 92 },
      { args: [9], expected: 352 },
    ],
  },
  {
    id: 32,
    slug: "minimum-window",
    title: "Smallest Covering Window",
    difficulty: "hard",
    tags: ["strings","hashing","two-pointers"],
    functionName: "minWindow",
    signature: "minWindow(s: string, t: string): string",
    statement: `Return the shortest substring of \`s\` that contains every character of \`t\`, including repeats. If several have the same length, return the one that starts first. Return \`""\` if there is none.`,
    starterCode: `/**
 * @param {string} s
 * @param {string} t
 * @return {string}
 */
function minWindow(s, t) {
  // Your code here
}
`,
    hint: "Grow a window with the right pointer until it covers t, then shrink it from the left as far as it stays valid. Track how many required characters are still missing.",
    examples: [
      { args: ["ADOBECODEBANC","ABC"], expected: "BANC", explanation: "\"BANC\" contains A, B and C." },
      { args: ["a","aa"], expected: "" },
    ],
    tests: [
      { args: ["a","a"], expected: "a" },
      { args: ["ab","b"], expected: "b" },
      { args: ["abc","d"], expected: "" },
      { args: ["aaflslflsldkalskaaa","aaa"], expected: "aaa" },
      { args: ["cabwefgewcwaefgcf","cae"], expected: "cwae" },
      { args: ["xyzzyx","zx"], expected: "xyz" },
      { args: ["bba","ab"], expected: "ba" },
    ],
  },
];

const bySlug = new Map(CODING_PROBLEMS.map((p) => [p.slug, p]));
export const findProblem = (slug: string) => bySlug.get(slug);
