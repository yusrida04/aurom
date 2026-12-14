'use client';

import React from 'react';

const INLINE_TOKEN_RE = /(\*\*[^*]+\*\*|==[^=]+==|\+\+[^+]+\+\+|\*[^*]+\*|_[^_]+_)/g;

export function renderInlineFormatting(text: string): React.ReactNode[] {
  return text.split(INLINE_TOKEN_RE).map((part, i) => {
    if (/^\*\*[^*]+\*\*$/.test(part)) {
      return (
        <strong key={i} className="font-bold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (/^==[^=]+==$/.test(part)) {
      return (
        <mark key={i} className="rounded bg-amber-300 px-1 text-black">
          {part.slice(2, -2)}
        </mark>
      );
    }
    if (/^\+\+[^+]+\+\+$/.test(part)) {
      return (
        <u key={i} className="underline decoration-amber-400 underline-offset-4">
          {part.slice(2, -2)}
        </u>
      );
    }
    if (/^(\*[^*]+\*|_[^_]+_)$/.test(part)) {
      return (
        <em key={i} className="italic text-zinc-200">
          {part.slice(1, -1)}
        </em>
      );
    }
    return part;
  });
}