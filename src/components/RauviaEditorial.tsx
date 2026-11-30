import React, { useMemo } from 'react';
import { normalizeEditorialHtml } from '../lib/editorial';
export { normalizeEditorialHtml, sanitizeTitleHtml } from '../lib/editorial';
import './RauviaEditorial.css';

// preparedHtml: HTML ya normalizado (por ejemplo, con las anclas del índice); si falta, se normaliza aquí.
interface RauviaEditorialProps { htmlContent: string; articleTitle?: string; preparedHtml?: string; }

export default function RauviaEditorial({ htmlContent, articleTitle, preparedHtml }: RauviaEditorialProps) {
  const normalized = useMemo(
    () => preparedHtml === undefined ? normalizeEditorialHtml(htmlContent, articleTitle) : '',
    [htmlContent, articleTitle, preparedHtml],
  );
  const html = preparedHtml ?? normalized;
  return <div className="rauvia-editorial-v2" dangerouslySetInnerHTML={{ __html: html }} />;
}
