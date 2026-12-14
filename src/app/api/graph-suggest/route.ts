import { NextRequest, NextResponse } from 'next/server';

interface CandidatePayload {
  name: string;
  path: string;
  tags: string[];
  excerpt: string;
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ suggestions: [] }, { status: 200 });
    }

    const body = (await req.json()) as {
      anchor: CandidatePayload;
      candidates: CandidatePayload[];
    };

    if (!body?.anchor || !Array.isArray(body?.candidates) || body.candidates.length === 0) {
      return NextResponse.json({ suggestions: [] }, { status: 200 });
    }

    const prompt = [
      'Pilih maksimal 3 catatan terbaik untuk dipelajari SETELAH catatan anchor.',
      'Balas HANYA JSON valid: {"suggestions":[{"targetPath":"...","targetName":"...","score":0.85,"reason":"alasan singkat"}]}',
      `ANCHOR: ${JSON.stringify(body.anchor)}`,
      `CANDIDATES: ${JSON.stringify(body.candidates)}`,
    ].join('\n');

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: 'Kamu adalah asisten knowledge graph yang ringkas dan akurat.' },
          { role: 'user', content: prompt },
        ],
      }),
    });

    if (!response.ok) {
      return NextResponse.json({ suggestions: [] }, { status: 200 });
    }

    const json = await response.json();
    const rawContent = json?.choices?.[0]?.message?.content ?? '{}';
    const parsed = JSON.parse(rawContent) as {
      suggestions?: { targetPath: string; targetName: string; score: number; reason: string }[];
    };

    const suggestions = (parsed.suggestions ?? []).slice(0, 3).map((s) => ({
      targetPath: s.targetPath,
      targetName: s.targetName,
      score: Math.max(0, Math.min(1, Number(s.score) || 0.5)),
      reason: String(s.reason || 'rekomendasi AI'),
      source: 'ai' as const,
    }));

    return NextResponse.json({ suggestions }, { status: 200 });
  } catch {
    return NextResponse.json({ suggestions: [] }, { status: 200 });
  }
}