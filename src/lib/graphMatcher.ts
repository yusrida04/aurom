import { GraphSuggestion, IndexedNote } from '@/types/aurum';

const STOPWORDS = new Set([
  'dan', 'yang', 'di', 'ke', 'dari', 'untuk', 'pada', 'atau', 'dengan', 'ini', 'itu',
  'the', 'and', 'for', 'with', 'from', 'into', 'md', 'catatan', 'materi',
]);

function tokenize(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/\[\[[^\]]+\]\]/g, ' ')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
  return new Set(words);
}

export function rankNextNotesLocal(
  anchor: IndexedNote,
  candidates: IndexedNote[],
  limit = 3
): GraphSuggestion[] {
  const anchorTokens = tokenize(`${anchor.file.name} ${anchor.file.content}`);
  const anchorTags = new Set(anchor.file.props.tags.map((t) => t.toLowerCase()));
  const anchorFolder = anchor.path.slice(0, -1).join('/').toLowerCase();

  const scored = candidates
    .filter((c) => c.displayPath !== anchor.displayPath)
    .map((c) => {
      const reasons: string[] = [];
      let score = 0;

      const alreadyLinked = anchor.outgoingLinks.some(
        (l) => l.replace(/\.md$/i, '') === c.file.name.replace(/\.md$/i, '').toLowerCase()
      );
      if (alreadyLinked) {
        score += 0.45;
        reasons.push('sudah ditautkan [[...]]');
      }

      const sharedTags = c.file.props.tags.filter((t) => anchorTags.has(t.toLowerCase()));
      if (sharedTags.length > 0) {
        score += Math.min(0.3, sharedTags.length * 0.15);
        reasons.push(`tag sama (#${sharedTags.join(', #')})`);
      }

      const cFolder = c.path.slice(0, -1).join('/').toLowerCase();
      if (anchorFolder && anchorFolder === cFolder) {
        score += 0.15;
        reasons.push('satu folder');
      }

      const cTokens = tokenize(`${c.file.name} ${c.file.content}`);
      let overlap = 0;
      anchorTokens.forEach((tok) => {
        if (cTokens.has(tok)) overlap++;
      });
      if (overlap > 0) {
        score += Math.min(0.35, overlap * 0.08);
        reasons.push(`${overlap} irisan istilah`);
      }

      if (anchor.file.props.status === 'doing' && c.file.props.status === 'inbox') {
        score += 0.1;
        reasons.push('antrean berikutnya');
      }

      return {
        targetPath: c.displayPath,
        targetName: c.file.name,
        score: Math.min(0.99, Number(score.toFixed(2))),
        reason: reasons.length > 0 ? reasons.join(' • ') : 'catatan terkait di vault',
        source: 'local' as const,
      };
    });

  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}

export async function suggestNextNotes(
  anchor: IndexedNote,
  allNotes: IndexedNote[]
): Promise<GraphSuggestion[]> {
  const localFallback = rankNextNotesLocal(anchor, allNotes, 3);

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);

    const res = await fetch('/api/graph-suggest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        anchor: {
          name: anchor.file.name,
          path: anchor.displayPath,
          tags: anchor.file.props.tags,
          excerpt: anchor.file.content.slice(0, 500),
        },
        candidates: allNotes
          .filter((n) => n.displayPath !== anchor.displayPath)
          .slice(0, 20)
          .map((n) => ({
            name: n.file.name,
            path: n.displayPath,
            tags: n.file.props.tags,
            excerpt: n.file.content.slice(0, 220),
          })),
      }),
    });
    clearTimeout(timer);

    if (!res.ok) return localFallback;
    const data = (await res.json()) as { suggestions?: GraphSuggestion[] };
    if (!Array.isArray(data.suggestions) || data.suggestions.length === 0) {
      return localFallback;
    }
    return data.suggestions.slice(0, 3);
  } catch {
    return localFallback;
  }
}