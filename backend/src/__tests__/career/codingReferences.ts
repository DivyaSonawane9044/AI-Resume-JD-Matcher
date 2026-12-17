/**
 * Reference solutions for every Code Quest problem, keyed by slug. The problem-set test runs each
 * problem's examples and hidden tests through these, so a typo in an expected output fails CI.
 * Kept out of src/data so solutions never ship with the API.
 */
type Ref = (...args: any[]) => unknown;

export const REFERENCE_SOLUTIONS: Record<string, Ref> = {
  "two-sum": (nums: number[], target: number) => {
    const seen = new Map<number, number>();
    for (let i = 0; i < nums.length; i++) {
      const j = seen.get(target - nums[i]!);
      if (j !== undefined) return [j, i];
      seen.set(nums[i]!, i);
    }
    return [];
  },
  "reverse-words": (s: string) => s.trim().split(/\s+/).filter(Boolean).reverse().join(" "),
  "palindrome-phrase": (s: string) => {
    const clean = s.toLowerCase().replace(/[^a-z0-9]/g, "");
    return clean === [...clean].reverse().join("");
  },
  "balanced-brackets": (s: string) => {
    const pairs: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
    const stack: string[] = [];
    for (const ch of s) {
      if ("([{".includes(ch)) stack.push(ch);
      else if (ch in pairs) {
        if (stack.pop() !== pairs[ch]) return false;
      }
    }
    return stack.length === 0;
  },
  "best-day-to-trade": (prices: number[]) => {
    let min = Infinity;
    let best = 0;
    for (const p of prices) {
      min = Math.min(min, p);
      best = Math.max(best, p - min);
    }
    return best;
  },
  "first-unique-character": (s: string) => {
    const count = new Map<string, number>();
    for (const ch of s) count.set(ch, (count.get(ch) ?? 0) + 1);
    for (let i = 0; i < s.length; i++) if (count.get(s[i]!) === 1) return i;
    return -1;
  },
  "merge-sorted-lists": (a: number[], b: number[]) => [...a, ...b].sort((x, y) => x - y),
  "binary-search": (nums: number[], target: number) => nums.indexOf(target),
  "missing-number": (nums: number[]) => {
    const n = nums.length;
    return (n * (n + 1)) / 2 - nums.reduce((s, x) => s + x, 0);
  },
  "anagram-check": (s: string, t: string) => [...s].sort().join("") === [...t].sort().join(""),
  "climbing-stairs": (n: number) => {
    let a = 1;
    let b = 1;
    for (let i = 2; i <= n; i++) [a, b] = [b, a + b];
    return b;
  },
  "longest-common-prefix": (words: string[]) => {
    if (!words.length) return "";
    let prefix = words[0]!;
    for (const w of words) while (!w.startsWith(prefix)) prefix = prefix.slice(0, -1);
    return prefix;
  },
  "group-anagrams": (words: string[]) => {
    const groups = new Map<string, string[]>();
    for (const w of words) {
      const key = [...w].sort().join("");
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(w);
    }
    return [...groups.values()];
  },
  "longest-unique-substring": (s: string) => {
    const last = new Map<string, number>();
    let start = 0;
    let best = 0;
    for (let i = 0; i < s.length; i++) {
      const prev = last.get(s[i]!);
      if (prev !== undefined && prev >= start) start = prev + 1;
      last.set(s[i]!, i);
      best = Math.max(best, i - start + 1);
    }
    return best;
  },
  "product-except-self": (nums: number[]) =>
    nums.map((_, i) => nums.reduce((p, x, j) => (j === i ? p : p * x), 1) + 0),
  "three-sum-zero": (nums: number[]) => {
    const seen = new Set<string>();
    const out: number[][] = [];
    for (let i = 0; i < nums.length; i++)
      for (let j = i + 1; j < nums.length; j++)
        for (let k = j + 1; k < nums.length; k++)
          if (nums[i]! + nums[j]! + nums[k]! === 0) {
            const t = [nums[i]!, nums[j]!, nums[k]!].sort((x, y) => x - y);
            const key = t.join(",");
            if (!seen.has(key)) {
              seen.add(key);
              out.push(t);
            }
          }
    return out.sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]! || a[2]! - b[2]!);
  },
  "warmer-days": (temps: number[]) =>
    temps.map((t, i) => {
      for (let j = i + 1; j < temps.length; j++) if (temps[j]! > t) return j - i;
      return 0;
    }),
  "coin-change": (coins: number[], amount: number) => {
    const dp = new Array<number>(amount + 1).fill(Infinity);
    dp[0] = 0;
    for (let a = 1; a <= amount; a++) for (const c of coins) if (c <= a) dp[a] = Math.min(dp[a]!, dp[a - c]! + 1);
    return dp[amount] === Infinity ? -1 : dp[amount];
  },
  "street-robber": (nums: number[]) => {
    let take = 0;
    let skip = 0;
    for (const x of nums) [take, skip] = [skip + x, Math.max(take, skip)];
    return Math.max(take, skip);
  },
  "search-rotated-array": (nums: number[], target: number) => nums.indexOf(target),
  "minimum-in-rotated-array": (nums: number[]) => Math.min(...nums),
  "all-permutations": (nums: number[]) => {
    const sorted = [...nums].sort((a, b) => a - b);
    const out: number[][] = [];
    const walk = (path: number[], rest: number[]) => {
      if (!rest.length) return void out.push(path);
      rest.forEach((x, i) => walk([...path, x], [...rest.slice(0, i), ...rest.slice(i + 1)]));
    };
    walk([], sorted);
    return out;
  },
  "balanced-parentheses": (n: number) => {
    const out: string[] = [];
    const walk = (s: string, open: number, close: number) => {
      if (s.length === 2 * n) return void out.push(s);
      if (open < n) walk(s + "(", open + 1, close);
      if (close < open) walk(s + ")", open, close + 1);
    };
    walk("", 0, 0);
    return out.sort();
  },
  "merge-intervals": (intervals: [number, number][]) => {
    const sorted = intervals.map((x) => [...x] as [number, number]).sort((a, b) => a[0] - b[0]);
    const out: [number, number][] = [];
    for (const [s, e] of sorted) {
      const last = out[out.length - 1];
      if (last && s <= last[1]) last[1] = Math.max(last[1], e);
      else out.push([s, e]);
    }
    return out;
  },
  "kth-largest": (nums: number[], k: number) => [...nums].sort((a, b) => b - a)[k - 1],
  "reverse-polish": (tokens: string[]) => {
    const st: number[] = [];
    for (const t of tokens) {
      if (["+", "-", "*", "/"].includes(t)) {
        const b = st.pop()!;
        const a = st.pop()!;
        st.push(t === "+" ? a + b : t === "-" ? a - b : t === "*" ? a * b : Math.trunc(a / b));
      } else st.push(Number(t));
    }
    return st[0]! + 0;
  },
  "edit-distance": (a: string, b: string) => {
    const dp = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
    for (let i = 1; i <= a.length; i++)
      for (let j = 1; j <= b.length; j++)
        dp[i]![j] = a[i - 1] === b[j - 1] ? dp[i - 1]![j - 1]! : 1 + Math.min(dp[i - 1]![j]!, dp[i]![j - 1]!, dp[i - 1]![j - 1]!);
    return dp[a.length]![b.length];
  },
  "rain-water": (h: number[]) => {
    let water = 0;
    for (let i = 0; i < h.length; i++) {
      const left = Math.max(...h.slice(0, i + 1));
      const right = Math.max(...h.slice(i));
      water += Math.min(left, right) - h[i]!;
    }
    return water;
  },
  "largest-rectangle": (h: number[]) => {
    let best = 0;
    for (let i = 0; i < h.length; i++) {
      let min = Infinity;
      for (let j = i; j < h.length; j++) {
        min = Math.min(min, h[j]!);
        best = Math.max(best, min * (j - i + 1));
      }
    }
    return best;
  },
  "median-of-two-sorted": (a: number[], b: number[]) => {
    const all = [...a, ...b].sort((x, y) => x - y);
    const m = Math.floor(all.length / 2);
    return all.length % 2 ? all[m] : (all[m - 1]! + all[m]!) / 2;
  },
  "n-queens-count": (n: number) => {
    let count = 0;
    const cols = new Set<number>();
    const d1 = new Set<number>();
    const d2 = new Set<number>();
    const place = (r: number) => {
      if (r === n) return void count++;
      for (let c = 0; c < n; c++) {
        if (cols.has(c) || d1.has(r - c) || d2.has(r + c)) continue;
        cols.add(c), d1.add(r - c), d2.add(r + c);
        place(r + 1);
        cols.delete(c), d1.delete(r - c), d2.delete(r + c);
      }
    };
    place(0);
    return count;
  },
  "minimum-window": (s: string, t: string) => {
    // Brute force on purpose: an independent check of the sliding-window answer.
    const need = new Map<string, number>();
    for (const ch of t) need.set(ch, (need.get(ch) ?? 0) + 1);
    const covers = (w: string) => {
      const have = new Map<string, number>();
      for (const ch of w) have.set(ch, (have.get(ch) ?? 0) + 1);
      return [...need].every(([ch, n]) => (have.get(ch) ?? 0) >= n);
    };
    if (!t) return "";
    for (let len = t.length; len <= s.length; len++)
      for (let i = 0; i + len <= s.length; i++) if (covers(s.slice(i, i + len))) return s.slice(i, i + len);
    return "";
  },
};
