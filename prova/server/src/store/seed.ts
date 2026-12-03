import type { Difficulty, Topic } from "../schemas.js";

export interface SeedSpec {
  title: string;
  topic: Topic;
  difficulty: Difficulty;
  statement: string;
  input_format: string;
  output_format: string;
  constraints: string[];
  examples: Array<{ input: string; output: string }>;
  reference_solution: string;
  tests: Array<{ input: string; edge_case: boolean }>;
}

export const SEED_SPECS: SeedSpec[] = [
  {
    title: "Sum Above Threshold",
    topic: "Arrays",
    difficulty: "Easy",
    statement:
      "You are given an array of integers and a threshold value. Compute the sum of all elements that are strictly greater than the threshold.\n\nIf no element exceeds the threshold, the answer is 0.",
    input_format:
      "Line 1: integer n (array length). Line 2: n space-separated integers. Line 3: the threshold t.",
    output_format: "A single integer: the sum of elements greater than t.",
    constraints: [
      "1 <= n <= 100000",
      "-10^9 <= each element <= 10^9",
      "-10^9 <= t <= 10^9",
    ],
    examples: [
      { input: "5\n3 7 1 9 4\n5", output: "16" },
      { input: "3\n2 2 2\n10", output: "0" },
    ],
    reference_solution: `import sys

def main():
    data = sys.stdin.read().split()
    n = int(data[0])
    arr = list(map(int, data[1:1 + n]))
    t = int(data[1 + n])
    total = 0
    for x in arr:
        if x > t:
            total += x
    print(total)

main()
`,
    tests: [
      { input: "5\n3 7 1 9 4\n5", edge_case: false },
      { input: "3\n2 2 2\n10", edge_case: true },
      { input: "1\n5\n4", edge_case: true },
      { input: "4\n-5 -3 -1 -2\n-10", edge_case: true },
      { input: "6\n10 20 30 40 50 60\n35", edge_case: false },
      { input: "7\n1 2 3 4 5 6 7\n0", edge_case: false },
      { input: "5\n100 200 300 400 500\n250", edge_case: false },
      { input: "4\n5 5 5 5\n5", edge_case: true },
      { input: "8\n3 -2 8 1 -9 4 7 0\n2", edge_case: false },
      { input: "2\n-1000000000 1000000000\n0", edge_case: false },
    ],
  },
  {
    title: "Second Largest Distinct",
    topic: "Arrays",
    difficulty: "Medium",
    statement:
      "Given an array of integers, find the second largest value among the distinct elements. Duplicates count only once.\n\nIf the array contains fewer than two distinct values, print -1.",
    input_format: "Line 1: integer n. Line 2: n space-separated integers.",
    output_format: "A single integer: the second largest distinct value, or -1 if it does not exist.",
    constraints: [
      "2 <= n <= 100000",
      "-10^9 <= each element <= 10^9",
      "The answer may be negative",
    ],
    examples: [
      { input: "5\n12 35 1 35 23", output: "23" },
      { input: "4\n7 7 7 7", output: "-1" },
    ],
    reference_solution: `import sys

def main():
    data = sys.stdin.read().split()
    n = int(data[0])
    arr = set(map(int, data[1:1 + n]))
    if len(arr) < 2:
        print(-1)
        return
    largest = max(arr)
    arr.discard(largest)
    print(max(arr))

main()
`,
    tests: [
      { input: "5\n12 35 1 35 23", edge_case: false },
      { input: "4\n7 7 7 7", edge_case: true },
      { input: "2\n5 5", edge_case: true },
      { input: "3\n-5 -10 -1", edge_case: true },
      { input: "6\n9 8 7 6 5 4", edge_case: false },
      { input: "5\n1 1 2 2 3", edge_case: false },
      { input: "4\n100 200 150 300", edge_case: false },
      { input: "7\n0 -1 0 -1 0 -1 5", edge_case: false },
      { input: "3\n2147483647 2147483646 10", edge_case: false },
      { input: "2\n-2147483648 -2147483647", edge_case: false },
    ],
  },
  {
    title: "Vowel and Consonant Counter",
    topic: "Strings",
    difficulty: "Easy",
    statement:
      "Given a single word consisting of lowercase English letters, count the number of vowels (a, e, i, o, u) and the number of consonants.\n\nPrint the two counts separated by a single space, vowels first.",
    input_format: "One line containing a single lowercase word.",
    output_format: "Two integers separated by a space: vowel count then consonant count.",
    constraints: [
      "1 <= word length <= 100000",
      "The word contains only lowercase letters a-z",
      "y is treated as a consonant",
    ],
    examples: [
      { input: "hello", output: "2 3" },
      { input: "aeiou", output: "5 0" },
    ],
    reference_solution: `import sys

def main():
    word = sys.stdin.readline().strip()
    vowels = set("aeiou")
    v = 0
    c = 0
    for ch in word:
        if ch in vowels:
            v += 1
        else:
            c += 1
    print(v, c)

main()
`,
    tests: [
      { input: "hello", edge_case: false },
      { input: "aeiou", edge_case: true },
      { input: "a", edge_case: true },
      { input: "bcdfg", edge_case: true },
      { input: "rhythm", edge_case: false },
      { input: "queueing", edge_case: false },
      { input: "strengths", edge_case: false },
      { input: "zzzzzzzzzz", edge_case: true },
      { input: "programming", edge_case: false },
      { input: "y", edge_case: false },
    ],
  },
  {
    title: "First Non-Repeating Character",
    topic: "Strings",
    difficulty: "Medium",
    statement:
      "Given a string, find the first character that occurs exactly once. Scan from left to right and return the earliest such character.\n\nIf every character repeats or the string is empty, print -1.",
    input_format: "One line containing a string of lowercase letters (may be empty line for empty string case represented as a single space-separated token 'EMPTY').",
    output_format: "A single character, or -1 if no non-repeating character exists.",
    constraints: [
      "0 <= string length <= 100000",
      "Characters are lowercase a-z",
      "Return the leftmost qualifying character",
    ],
    examples: [
      { input: "swiss", output: "w" },
      { input: "aabbcc", output: "-1" },
    ],
    reference_solution: `import sys
from collections import Counter

def main():
    s = sys.stdin.readline().strip()
    if s == "EMPTY":
        s = ""
    counts = Counter(s)
    for ch in s:
        if counts[ch] == 1:
            print(ch)
            return
    print(-1)

main()
`,
    tests: [
      { input: "swiss", edge_case: false },
      { input: "aabbcc", edge_case: true },
      { input: "EMPTY", edge_case: true },
      { input: "a", edge_case: true },
      { input: "leetcode", edge_case: false },
      { input: "loveleetcode", edge_case: false },
      { input: "aab", edge_case: false },
      { input: "zxywvutsrqponmlkjihgfedcba", edge_case: false },
      { input: "mississippi", edge_case: false },
      { input: "abacabad", edge_case: false },
    ],
  },
  {
    title: "Two Sum Indices",
    topic: "Hashing",
    difficulty: "Medium",
    statement:
      "Given an array of integers and a target value, find two distinct indices i and j (i < j) such that arr[i] + arr[j] equals the target.\n\nPrint the two indices separated by a space, smallest index first. If no such pair exists, print -1 -1. Using the same element twice is not allowed.",
    input_format:
      "Line 1: integer n. Line 2: n space-separated integers. Line 3: target t.",
    output_format: "Two integers separated by a space: the indices i and j, or '-1 -1'.",
    constraints: [
      "2 <= n <= 100000",
      "-10^9 <= each element and t <= 10^9",
      "An O(n) hash-map solution is expected",
    ],
    examples: [
      { input: "4\n2 7 11 15\n9", output: "0 1" },
      { input: "3\n3 3 3\n6", output: "0 1" },
    ],
    reference_solution: `import sys

def main():
    data = sys.stdin.read().split()
    n = int(data[0])
    arr = list(map(int, data[1:1 + n]))
    t = int(data[1 + n])
    seen = {}
    for i, x in enumerate(arr):
        need = t - x
        if need in seen:
            print(seen[need], i)
            return
        if x not in seen:
            seen[x] = i
    print("-1 -1")

main()
`,
    tests: [
      { input: "4\n2 7 11 15\n9", edge_case: false },
      { input: "3\n3 3 3\n6", edge_case: false },
      { input: "2\n1 2\n5", edge_case: true },
      { input: "5\n-1 -2 -3 -4 -5\n-8", edge_case: true },
      { input: "4\n0 4 3 0\n0", edge_case: true },
      { input: "6\n3 2 4 6 1 8\n10", edge_case: false },
      { input: "5\n1 5 3 7 9\n12", edge_case: false },
      { input: "2\n1000000000 -1000000000\n0", edge_case: false },
      { input: "7\n5 1 8 3 9 2 7\n15", edge_case: false },
      { input: "3\n-0 0 5\n5", edge_case: true },
    ],
  },
  {
    title: "Sort Words by Length Then Alphabetically",
    topic: "Sorting",
    difficulty: "Medium",
    statement:
      "Given a list of words, sort them first by length (shortest first) and, for equal lengths, alphabetically in ascending order.\n\nPrint each sorted word on its own line.",
    input_format: "Line 1: integer n. Next n lines: one word per line (lowercase letters only).",
    output_format: "n lines, each containing one sorted word.",
    constraints: [
      "1 <= n <= 10000",
      "1 <= word length <= 50",
      "Words may repeat; keep all occurrences",
    ],
    examples: [
      { input: "4\npear\nfig\napple\nkiwi", output: "fig\nkiwi\npear\napple" },
      { input: "3\ncat\nant\nbat", output: "ant\nbat\ncat" },
    ],
    reference_solution: `import sys

def main():
    data = sys.stdin.read().split("\\n")
    n = int(data[0])
    words = [data[i + 1].strip() for i in range(n)]
    words.sort(key=lambda w: (len(w), w))
    for w in words:
        print(w)

main()
`,
    tests: [
      { input: "4\npear\nfig\napple\nkiwi", edge_case: false },
      { input: "3\ncat\nant\nbat", edge_case: false },
      { input: "1\nsolo", edge_case: true },
      { input: "5\naa\nb\nccc\ndd\ne", edge_case: false },
      { input: "4\nzebra\nyak\nox\nemu", edge_case: false },
      { input: "6\nbanana\nband\nbandana\nban\ncan\ncap", edge_case: false },
      { input: "2\nqq\naa", edge_case: false },
      { input: "5\nm\nmm\nmmm\nmmmm\nmmmmm", edge_case: true },
      { input: "4\nDog\ndog\nDOG\ndOg", edge_case: false },
      { input: "3\nxylophone\nbee\nantidisestablishmentarianism", edge_case: false },
    ],
  },
  {
    title: "Factorial With Guard",
    topic: "Recursion",
    difficulty: "Easy",
    statement:
      "Compute the factorial of n using recursion. To keep computation bounded, if n is larger than 20, do not compute the full factorial; instead print the string 'TOO LARGE'.\n\nOtherwise print n! as a single integer.",
    input_format: "A single integer n.",
    output_format: "n! as an integer, or the text TOO LARGE when n > 20.",
    constraints: [
      "0 <= n <= 100",
      "Use recursion for the factorial computation",
      "n! for n = 20 fits in a 64-bit integer",
    ],
    examples: [
      { input: "5", output: "120" },
      { input: "21", output: "TOO LARGE" },
    ],
    reference_solution: `import sys
sys.setrecursionlimit(10000)

def fact(n):
    if n <= 1:
        return 1
    return n * fact(n - 1)

def main():
    n = int(sys.stdin.readline().strip())
    if n > 20:
        print("TOO LARGE")
    else:
        print(fact(n))

main()
`,
    tests: [
      { input: "0", edge_case: true },
      { input: "1", edge_case: true },
      { input: "5", edge_case: false },
      { input: "10", edge_case: false },
      { input: "20", edge_case: false },
      { input: "21", edge_case: true },
      { input: "50", edge_case: true },
      { input: "7", edge_case: false },
      { input: "3", edge_case: false },
      { input: "100", edge_case: true },
    ],
  },
  {
    title: "Subset Count and Listing",
    topic: "Recursion",
    difficulty: "Medium",
    statement:
      "Given an array of distinct integers, generate all subsets (the power set). First print the total number of subsets, then print each subset as a line of space-separated elements in sorted order.\n\nThe empty subset is represented by an empty line and counts toward the total.",
    input_format: "Line 1: integer n. Line 2: n distinct integers.",
    output_format:
      "Line 1: total number of subsets (2^n). Following lines: each subset sorted ascending, one per line; the empty subset is a blank line.",
    constraints: [
      "1 <= n <= 12",
      "Elements are distinct integers in [-1000, 1000]",
      "Output subsets in sorted order, shortest first",
    ],
    examples: [
      { input: "2\n1 2", output: "4\n\n1\n2\n1 2" },
      { input: "1\n5", output: "2\n\n5" },
    ],
    reference_solution: `import sys

def subsets(arr, idx, current, out):
    if idx == len(arr):
        out.append(sorted(current))
        return
    subsets(arr, idx + 1, current, out)
    current.append(arr[idx])
    subsets(arr, idx + 1, current, out)
    current.pop()

def main():
    data = sys.stdin.read().split()
    n = int(data[0])
    arr = list(map(int, data[1:1 + n]))
    out = []
    subsets(arr, 0, [], out)
    out.sort(key=lambda s: (len(s), s))
    print(len(out))
    for s in out:
        print(" ".join(map(str, s)))

main()
`,
    tests: [
      { input: "2\n1 2", edge_case: false },
      { input: "1\n5", edge_case: true },
      { input: "3\n3 1 2", edge_case: false },
      { input: "0", edge_case: true },
      { input: "4\n4 3 2 1", edge_case: false },
      { input: "2\n-1 -2", edge_case: true },
      { input: "3\n10 20 30", edge_case: false },
      { input: "1\n-7", edge_case: true },
      { input: "4\n1 2 3 4", edge_case: false },
      { input: "2\n100 -100", edge_case: true },
    ],
  },
  {
    title: "Longest Increasing Subsequence Length",
    topic: "Dynamic Programming",
    difficulty: "Hard",
    statement:
      "Given a sequence of integers, compute the length of the longest strictly increasing subsequence. A subsequence keeps the original order but may skip elements.\n\nPrint only the length.",
    input_format: "Line 1: integer n. Line 2: n space-separated integers.",
    output_format: "A single integer: the LIS length.",
    constraints: [
      "1 <= n <= 100000",
      "-10^9 <= each element <= 10^9",
      "An O(n log n) patience-sorting solution is expected",
    ],
    examples: [
      { input: "8\n10 9 2 5 3 7 101 18", output: "4" },
      { input: "3\n5 4 3", output: "1" },
    ],
    reference_solution: `import sys
from bisect import bisect_left

def main():
    data = sys.stdin.read().split()
    n = int(data[0])
    arr = list(map(int, data[1:1 + n]))
    tails = []
    for x in arr:
        pos = bisect_left(tails, x)
        if pos == len(tails):
            tails.append(x)
        else:
            tails[pos] = x
    print(len(tails))

main()
`,
    tests: [
      { input: "8\n10 9 2 5 3 7 101 18", edge_case: false },
      { input: "3\n5 4 3", edge_case: true },
      { input: "1\n42", edge_case: true },
      { input: "5\n1 2 3 4 5", edge_case: true },
      { input: "6\n3 1 2 1 8 5", edge_case: false },
      { input: "4\n-5 -4 -3 -2", edge_case: false },
      { input: "7\n2 2 2 2 2 2 2", edge_case: true },
      { input: "5\n10 -10 10 -10 10", edge_case: false },
      { input: "9\n4 10 4 3 8 9 1 2 5", edge_case: false },
      { input: "2\n1 1", edge_case: true },
    ],
  },
  {
    title: "Coin Change Minimum",
    topic: "Dynamic Programming",
    difficulty: "Medium",
    statement:
      "Given a set of coin denominations and a target amount, find the minimum number of coins needed to make exactly the target amount. Each denomination may be used unlimited times.\n\nIf the target cannot be formed, print -1.",
    input_format:
      "Line 1: integer k (number of denominations). Line 2: k space-separated coin values. Line 3: target amount T.",
    output_format: "A single integer: minimum coin count, or -1 if impossible.",
    constraints: [
      "1 <= k <= 20",
      "1 <= each coin <= 10000",
      "0 <= T <= 100000",
    ],
    examples: [
      { input: "3\n1 2 5\n11", output: "3" },
      { input: "2\n2 5\n3", output: "-1" },
    ],
    reference_solution: `import sys

def main():
    data = sys.stdin.read().split()
    k = int(data[0])
    coins = list(map(int, data[1:1 + k]))
    t = int(data[1 + k])
    dp = [float("inf")] * (t + 1)
    dp[0] = 0
    for amount in range(1, t + 1):
        for c in coins:
            if c <= amount and dp[amount - c] + 1 < dp[amount]:
                dp[amount] = dp[amount - c] + 1
    print(dp[t] if dp[t] != float("inf") else -1)

main()
`,
    tests: [
      { input: "3\n1 2 5\n11", edge_case: false },
      { input: "2\n2 5\n3", edge_case: true },
      { input: "1\n1\n0", edge_case: true },
      { input: "2\n1 3\n6", edge_case: false },
      { input: "3\n5 10 25\n40", edge_case: false },
      { input: "2\n7 3\n19", edge_case: false },
      { input: "1\n5\n12", edge_case: true },
      { input: "4\n1 4 5 10\n13", edge_case: false },
      { input: "2\n2 4\n7", edge_case: true },
      { input: "3\n6 10 15\n21", edge_case: false },
    ],
  },
  {
    title: "Count Connected Components",
    topic: "Graphs",
    difficulty: "Medium",
    statement:
      "You are given an undirected graph with n vertices (labelled 1 to n) and m edges. Count the number of connected components.\n\nIsolated vertices each count as their own component.",
    input_format:
      "Line 1: integers n and m. Next m lines: two integers u v representing an undirected edge.",
    output_format: "A single integer: the number of connected components.",
    constraints: [
      "1 <= n <= 100000",
      "0 <= m <= 200000",
      "Vertices are labelled 1 through n",
    ],
    examples: [
      { input: "4 3\n1 2\n2 3\n4 1", output: "1" },
      { input: "5 2\n1 2\n3 4", output: "3" },
    ],
    reference_solution: `import sys
sys.setrecursionlimit(300000)

def main():
    data = sys.stdin.buffer.read().split()
    it = iter(data)
    n = int(next(it))
    m = int(next(it))
    adj = [[] for _ in range(n + 1)]
    for _ in range(m):
        u = int(next(it))
        v = int(next(it))
        adj[u].append(v)
        adj[v].append(u)
    visited = [False] * (n + 1)
    count = 0
    for start in range(1, n + 1):
        if visited[start]:
            continue
        count += 1
        stack = [start]
        visited[start] = True
        while stack:
            u = stack.pop()
            for v in adj[u]:
                if not visited[v]:
                    visited[v] = True
                    stack.append(v)
    print(count)

main()
`,
    tests: [
      { input: "4 3\n1 2\n2 3\n4 1", edge_case: false },
      { input: "5 2\n1 2\n3 4", edge_case: false },
      { input: "1 0", edge_case: true },
      { input: "6 0", edge_case: true },
      { input: "3 2\n1 2\n2 3", edge_case: false },
      { input: "4 4\n1 2\n2 3\n3 4\n4 1", edge_case: false },
      { input: "5 4\n1 2\n1 3\n1 4\n1 5", edge_case: false },
      { input: "4 1\n2 4", edge_case: true },
      { input: "2 1\n1 2", edge_case: true },
      { input: "7 6\n1 2\n2 3\n3 1\n4 5\n5 6\n6 4", edge_case: false },
    ],
  },
  {
    title: "Prime Check and Divisor List",
    topic: "Math",
    difficulty: "Easy",
    statement:
      "Given a positive integer n, determine whether it is prime. If it is prime, print 'prime' followed by the list of its divisors (which is just 1 and n). If it is not prime, print 'composite' followed by all of its positive divisors in ascending order, separated by spaces.\n\nFor n = 1, treat it as composite with divisor list '1'.",
    input_format: "A single positive integer n.",
    output_format:
      "First token: 'prime' or 'composite'. Second part: space-separated divisors in ascending order on the same line, e.g. 'prime 1 7' or 'composite 1 2 3 6'.",
    constraints: [
      "1 <= n <= 10^7",
      "Trial division up to sqrt(n) is fast enough",
      "n = 1 is treated as composite",
    ],
    examples: [
      { input: "7", output: "prime 1 7" },
      { input: "12", output: "composite 1 2 3 4 6 12" },
    ],
    reference_solution: `import sys
import math

def main():
    n = int(sys.stdin.readline().strip())
    divisors = []
    i = 1
    while i * i <= n:
        if n % i == 0:
            divisors.append(i)
            if i != n // i:
                divisors.append(n // i)
        i += 1
    divisors.sort()
    is_prime = n > 1 and len(divisors) == 2
    label = "prime" if is_prime else "composite"
    print(label, " ".join(map(str, divisors)))

main()
`,
    tests: [
      { input: "7", edge_case: false },
      { input: "12", edge_case: false },
      { input: "1", edge_case: true },
      { input: "2", edge_case: true },
      { input: "97", edge_case: false },
      { input: "100", edge_case: false },
      { input: "999983", edge_case: true },
      { input: "36", edge_case: false },
      { input: "13", edge_case: false },
      { input: "1024", edge_case: false },
    ],
  },
];
