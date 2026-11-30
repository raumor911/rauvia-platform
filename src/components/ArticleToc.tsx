import React, {useEffect, useRef, useState} from 'react';
import type {TocItem} from '../lib/editorialToc';
import './ArticleToc.css';

const SIDE_QUERY = '(min-width: 1280px)';

// Índice del artículo. Un solo <nav> por página con <details> nativo: plegado en pantallas angostas
// (o siempre, en posts que ya traen su propia columna lateral) y abierto como columna derecha desde 1280 px.
// Los enlaces son fragmentos reales (#id): funcionan sin JavaScript. La sección activa se marca con
// aria-current="location" sin mover el foco ni crear entradas de historial al desplazarse.
export default function ArticleToc({items, mode}: {items: TocItem[]; mode: 'side' | 'top'}) {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const [active, setActive] = useState<string | null>(null);
  const [isSide, setIsSide] = useState(false);

  // En modo lateral y pantalla ancha, el índice está siempre abierto.
  useEffect(() => {
    if (mode !== 'side' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia(SIDE_QUERY);
    const apply = () => {
      setIsSide(query.matches);
      if (detailsRef.current) detailsRef.current.open = query.matches;
    };
    apply();
    query.addEventListener?.('change', apply);
    return () => query.removeEventListener?.('change', apply);
  }, [mode]);

  // Sección activa: último encabezado que ya pasó bajo el header fijo. IntersectionObserver dispara el
  // recálculo; sin él, un listener pasivo de scroll. Al final del artículo se marca el último visible.
  useEffect(() => {
    const headings = items.map(item => document.getElementById(item.id)).filter((el): el is HTMLElement => !!el);
    if (!headings.length) return;
    const offset = (parseFloat(getComputedStyle(headings[0]).scrollMarginTop) || 0) + 8;
    let frame = 0;
    const compute = () => {
      frame = 0;
      let current: string | null = null;
      for (const heading of headings) if (heading.getBoundingClientRect().top <= offset) current = heading.id;
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      if (atEnd) for (const heading of headings) if (heading.getBoundingClientRect().top < window.innerHeight) current = heading.id;
      setActive(prev => (prev === current ? prev : current));
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(compute); };
    compute();
    let observer: IntersectionObserver | undefined;
    if (typeof IntersectionObserver === 'function') {
      observer = new IntersectionObserver(schedule, {rootMargin: `-${Math.round(offset)}px 0px 0px 0px`, threshold: [0, 1]});
      headings.forEach(h => observer!.observe(h));
    }
    // El final de página no cruza ningún encabezado: se atiende con scroll pasivo y sin trabajo extra.
    window.addEventListener('scroll', schedule, {passive: true});
    window.addEventListener('resize', schedule);
    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [items]);

  // Plegable: se cierra antes de saltar, para que el destino no se desplace al encoger el índice.
  function onLinkClick(event: React.MouseEvent<HTMLAnchorElement>, id: string) {
    const details = detailsRef.current;
    if (!details || isSide || !details.open || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    details.open = false;
    requestAnimationFrame(() => {
      if (window.location.hash === `#${id}`) document.getElementById(id)?.scrollIntoView();
      else window.location.hash = id;
    });
  }

  const h2Count = items.filter(item => item.level === 2).length;
  return (
    <nav className={`rv-toc rv-toc--${mode}`} aria-label="Contenido del artículo" data-rv-toc="" data-mode={mode}>
      <div className="rv-toc__inner">
        <details ref={detailsRef} className="rv-toc__details">
          {/* En la columna lateral el índice no se pliega: el título sale del orden de tabulación. */}
          <summary className="rv-toc__summary" tabIndex={isSide ? -1 : undefined} onClick={event => { if (isSide) event.preventDefault(); }}>
            <span className="rv-toc__title">En esta entrada</span>
            <span className="rv-toc__count">{h2Count} secciones</span>
          </summary>
          <ol className="rv-toc__list">
            {items.map(item => (
              <li key={item.id} className={`rv-toc__item rv-toc__item--h${item.level}`}>
                <a
                  className="rv-toc__link"
                  href={`#${item.id}`}
                  aria-current={active === item.id ? 'location' : undefined}
                  onClick={event => onLinkClick(event, item.id)}
                >
                  {item.text}
                </a>
              </li>
            ))}
          </ol>
        </details>
      </div>
    </nav>
  );
}
