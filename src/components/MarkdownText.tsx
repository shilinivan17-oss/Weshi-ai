import React from 'react';

interface MarkdownTextProps {
  content: string;
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|__[^_]+__|\*[^*\n]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const tokenKey = `${keyPrefix}-${idx++}`;

    if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={tokenKey}
          className="rounded bg-[#EEF2F6] px-1.5 py-0.5 font-mono text-[0.88em] text-[#111827]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (
      (token.startsWith('**') && token.endsWith('**')) ||
      (token.startsWith('__') && token.endsWith('__'))
    ) {
      parts.push(
        <strong key={tokenKey} className="font-semibold text-[#111827]">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={tokenKey} className="italic">
          {token.slice(1, -1)}
        </em>,
      );
    } else {
      parts.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

export const MarkdownText: React.FC<MarkdownTextProps> = ({content}) => {
  const blocks: React.ReactNode[] = [];
  const segments = content.split(/```/);

  segments.forEach((segment, segIdx) => {
    if (segIdx % 2 === 1) {
      const newlineIdx = segment.indexOf('\n');
      const codeBody = newlineIdx === -1 ? segment : segment.slice(newlineIdx + 1);
      blocks.push(
        <pre
          key={`code-${segIdx}`}
          className="my-3 overflow-x-auto rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3.5 font-mono text-[13px] leading-relaxed text-[#1F2937]"
        >
          <code>{codeBody.replace(/\n$/, '')}</code>
        </pre>,
      );
      return;
    }

    const lines = segment.split('\n');
    let i = 0;

    while (i < lines.length) {
      const rawLine = lines[i];
      const trimmed = rawLine.trim();

      if (!trimmed) {
        i += 1;
        continue;
      }

      if (/^#{1,3}\s+/.test(trimmed)) {
        const level = trimmed.match(/^#+/)?.[0].length ?? 3;
        const headingText = trimmed.replace(/^#{1,3}\s+/, '');
        const headingClass =
          level === 1
            ? 'font-display text-[19px] font-semibold tracking-tight text-[#111827] mt-4 mb-2 first:mt-0'
            : level === 2
              ? 'font-display text-[17px] font-semibold tracking-tight text-[#111827] mt-4 mb-1.5 first:mt-0'
              : 'font-display text-[15.5px] font-semibold text-[#111827] mt-3.5 mb-1 first:mt-0';
        blocks.push(
          <h3 key={`h-${segIdx}-${i}`} className={headingClass}>
            {renderInline(headingText, `h-${segIdx}-${i}`)}
          </h3>,
        );
        i += 1;
        continue;
      }

      if (/^[-*•]\s+/.test(trimmed)) {
        const items: string[] = [];
        const startIdx = i;
        while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
          i += 1;
        }
        blocks.push(
          <ul
            key={`ul-${segIdx}-${startIdx}`}
            className="my-2.5 space-y-1.5 pl-5 text-[15px] leading-[1.65] text-[#1F2937] list-disc marker:text-[#9CA3AF]"
          >
            {items.map((item, idx) => (
              <li key={`li-${idx}`} className="pl-1">
                {renderInline(item, `ul-${segIdx}-${startIdx}-${idx}`)}
              </li>
            ))}
          </ul>,
        );
        continue;
      }

      if (/^\d+[.)]\s+/.test(trimmed)) {
        const items: string[] = [];
        const startIdx = i;
        while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ''));
          i += 1;
        }
        blocks.push(
          <ol
            key={`ol-${segIdx}-${startIdx}`}
            className="my-2.5 space-y-1.5 pl-5 text-[15px] leading-[1.65] text-[#1F2937] list-decimal marker:font-mono marker:text-[13px] marker:text-[#6B7280]"
          >
            {items.map((item, idx) => (
              <li key={`oli-${idx}`} className="pl-1">
                {renderInline(item, `ol-${segIdx}-${startIdx}-${idx}`)}
              </li>
            ))}
          </ol>,
        );
        continue;
      }

      if (/^---+$/.test(trimmed)) {
        blocks.push(
          <hr key={`hr-${segIdx}-${i}`} className="my-4 border-t border-[#E5E7EB]" />,
        );
        i += 1;
        continue;
      }

      const paragraphLines: string[] = [];
      const startIdx = i;
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^#{1,3}\s+/.test(lines[i].trim()) &&
        !/^[-*•]\s+/.test(lines[i].trim()) &&
        !/^\d+[.)]\s+/.test(lines[i].trim()) &&
        !/^---+$/.test(lines[i].trim())
      ) {
        paragraphLines.push(lines[i].trim());
        i += 1;
      }

      blocks.push(
        <p
          key={`p-${segIdx}-${startIdx}`}
          className="my-2.5 first:mt-0 last:mb-0 text-[15px] leading-[1.68] text-[#1F2937]"
        >
          {paragraphLines.map((line, lineIdx) => (
            <React.Fragment key={`pl-${lineIdx}`}>
              {lineIdx > 0 && <br />}
              {renderInline(line, `p-${segIdx}-${startIdx}-${lineIdx}`)}
            </React.Fragment>
          ))}
        </p>,
      );
    }
  });

  return <div className="break-words">{blocks}</div>;
};
