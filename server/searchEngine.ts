export function normalizeText(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function phoneticKey(input: string): string {
  const norm = normalizeText(input)
    .replace(/\b(singh|kaur|kumar|sharma|ji|official|music)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const base = norm || normalizeText(input);
  return base
    .replace(/ee/g, 'i')
    .replace(/ii/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/uu/g, 'u')
    .replace(/aa/g, 'a')
    .replace(/ph/g, 'f')
    .replace(/sh/g, 's')
    .replace(/kh/g, 'k')
    .replace(/gh/g, 'g')
    .replace(/th/g, 't')
    .replace(/dh/g, 'd')
    .replace(/bh/g, 'b')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/([a-z0-9])\1+/g, '$1')
    .replace(/\s+/g, '');
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  if (Math.abs(a.length - b.length) > 4) return 99;

  const dp: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[b.length];
}

export function splitArtistCredits(rawArtistName: string): {
  primary: string;
  all: string[];
} {
  const cleaned = rawArtistName
    .replace(/\s+(feat\.?|ft\.?|featuring|with|x)\s+/gi, ',')
    .replace(/\s*&\s*/g, ',')
    .replace(/\s*,\s*/g, ',');
  const parts = cleaned
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  const unique: string[] = [];
  for (const p of parts) {
    if (!unique.some((u) => normalizeText(u) === normalizeText(p))) {
      unique.push(p);
    }
  }
  return {
    primary: unique[0] || rawArtistName.trim(),
    all: unique.length > 0 ? unique : [rawArtistName.trim()],
  };
}

export function scoreArtistMatch(
  query: string,
  artistName: string,
  aliases: string[] = []
): number {
  const qNorm = normalizeText(query);
  const qPhon = phoneticKey(query);
  if (!qNorm) return 0;

  const candidates = [artistName, ...aliases];
  let best = 0;

  for (const cand of candidates) {
    const cNorm = normalizeText(cand);
    const cPhon = phoneticKey(cand);
    const isPrimaryName = cand === artistName;

    if (cNorm === qNorm) {
      best = Math.max(best, isPrimaryName ? 1000 : 920);
      continue;
    }
    if (qPhon.length >= 3 && cPhon === qPhon) {
      best = Math.max(best, 880);
      continue;
    }
    if (cNorm.startsWith(qNorm) || qNorm.startsWith(cNorm)) {
      best = Math.max(best, 800);
      continue;
    }
    if (qPhon.length >= 4 && (cPhon.includes(qPhon) || qPhon.includes(cPhon))) {
      best = Math.max(best, 750);
      continue;
    }

    // Typo tolerance via Levenshtein on normalized & phonetic keys
    const maxDist = qNorm.length <= 5 ? 1 : 2;
    const d1 = levenshtein(qNorm, cNorm);
    const d2 = qPhon.length >= 4 ? levenshtein(qPhon, cPhon) : 99;
    const minDist = Math.min(d1, d2);
    if (minDist <= maxDist) {
      best = Math.max(best, 720 - minDist * 40);
      continue;
    }

    // Multi-word token matching (e.g. "Talwinder Singh" vs "Talwiinder")
    const qTokens = qNorm.split(' ').filter((t) => t.length >= 3);
    const cTokens = cNorm.split(' ').filter((t) => t.length >= 3);
    for (const qt of qTokens) {
      const qtPhon = phoneticKey(qt);
      for (const ct of cTokens) {
        const ctPhon = phoneticKey(ct);
        if (qt === ct || (qtPhon.length >= 4 && qtPhon === ctPhon)) {
          best = Math.max(best, 650);
        } else if (qtPhon.length >= 5 && levenshtein(qtPhon, ctPhon) <= 1) {
          best = Math.max(best, 600);
        }
      }
    }
  }

  return best;
}

function isSubsequence(needle: string, haystack: string): boolean {
  if (!needle || needle.length > haystack.length) return false;
  let i = 0;
  for (let j = 0; j < haystack.length && i < needle.length; j++) {
    if (needle[i] === haystack[j]) i++;
  }
  return i === needle.length;
}

export function scoreTextMatch(query: string, text: string): number {
  const qNorm = normalizeText(query);
  const qPhon = phoneticKey(query);
  const tNorm = normalizeText(text);
  const tPhon = phoneticKey(text);
  if (!qNorm || !tNorm) return 0;

  if (tNorm === qNorm) return 500;
  if (tNorm.startsWith(qNorm)) return 450;
  if (tNorm.includes(qNorm)) return 400;
  if (qPhon.length >= 2 && tPhon.includes(qPhon)) return 360;

  // Token-level fuzzy & typo-tolerant matching
  const qTokens = qNorm.split(' ').filter(Boolean);
  const tTokens = tNorm.split(' ').filter(Boolean);
  let tokenHits = 0;
  let tokenScore = 0;

  for (const qt of qTokens) {
    const qtPhon = phoneticKey(qt);
    let bestForToken = 0;
    for (const tt of tTokens) {
      const ttPhon = phoneticKey(tt);
      if (tt.startsWith(qt)) {
        bestForToken = Math.max(bestForToken, 360);
      } else if (tt.includes(qt) || (qtPhon.length >= 2 && ttPhon.includes(qtPhon))) {
        bestForToken = Math.max(bestForToken, 330);
      } else if (qt.length >= 3) {
        const maxDist = qt.length <= 4 ? 1 : 2;
        const d = Math.min(
          levenshtein(qt, tt),
          qtPhon.length >= 3 && ttPhon.length >= 3 ? levenshtein(qtPhon, ttPhon) : 99
        );
        if (d <= maxDist) {
          bestForToken = Math.max(bestForToken, 310 - d * 25);
        }
      }
    }
    if (bestForToken > 0) {
      tokenHits++;
      tokenScore += bestForToken;
    }
  }

  if (tokenHits > 0) {
    return Math.round(tokenScore / qTokens.length);
  }

  // Whole-string Levenshtein or ordered character subsequence (e.g. "ksrya" -> "kesariya")
  const qCompact = qNorm.replace(/\s+/g, '');
  const tCompact = tNorm.replace(/\s+/g, '');
  if (qCompact.length >= 2 && tCompact.length <= qCompact.length * 3 && isSubsequence(qCompact, tCompact)) {
    return tCompact.startsWith(qCompact[0]) ? 280 : 240;
  }
  if (qCompact.length >= 4 && levenshtein(qCompact, tCompact.slice(0, qCompact.length + 2)) <= 2) {
    return 260;
  }

  return 0;
}
