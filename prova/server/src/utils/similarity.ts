const STOPWORDS = new Set([
  "a", "an", "the", "and", "or", "but", "if", "then", "else", "for", "to", "of",
  "in", "on", "at", "by", "with", "from", "as", "is", "are", "was", "were",
  "be", "been", "being", "it", "its", "this", "that", "these", "those", "you",
  "your", "we", "our", "they", "their", "he", "she", "his", "her", "i", "me",
  "my", "do", "does", "did", "not", "no", "yes", "will", "would", "can",
  "could", "should", "shall", "may", "might", "must", "given", "input",
  "output", "print", "write", "read", "return", "each", "every", "all",
  "any", "some", "one", "two", "first", "second", "line", "lines", "integer",
  "integers", "number", "numbers", "string", "strings", "array", "list",
  "element", "elements", "value", "values", "where", "when", "what", "how",
]);

export function tokenize(text: string): Set<string> {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
  return new Set(tokens);
}

export function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 0;
  let intersection = 0;
  for (const t of a) if (b.has(t)) intersection++;
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function maxSimilarity(
  statement: string,
  candidates: Array<{ id: string; statement: string }>
): { score: number; matchId: string | null } {
  const mine = tokenize(statement);
  let best = 0;
  let matchId: string | null = null;
  for (const c of candidates) {
    const s = jaccard(mine, tokenize(c.statement));
    if (s > best) {
      best = s;
      matchId = c.id;
    }
  }
  return { score: Math.round(best * 100) / 100, matchId };
}
