import React, { useMemo } from 'react';
import { sanitizeAiHtml } from '../../utils/sanitizeHtml';

interface AiProseProps {
  html: string;
  className?: string;
}

export const AiProse: React.FC<AiProseProps> = ({ html, className = '' }) => {
  const safeHtml = useMemo(() => sanitizeAiHtml(html), [html]);

  return (
    <div
      className={`ai-prose ${className}`.trim()}
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
};
