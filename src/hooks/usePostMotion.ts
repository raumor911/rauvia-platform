import {useEffect, type RefObject} from 'react';

const TARGETS = '.seoai-h2, .re-table-scroll, .re-flow, .re-example, .seoai-steps > li, .re-step, .re-panel, .seoai-details, .seoai-cta';

// Mejora progresiva: los bloques entran con un desplazamiento corto. Nunca se ocultan (no se toca la opacidad);
// sin JS o con «reducir movimiento» la entrada se ve completa y quieta.
export default function usePostMotion(root: RefObject<HTMLElement | null>, html: string) {
  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Lo que ya está en pantalla no se mueve.
    const pending = [...el.querySelectorAll<HTMLElement>(TARGETS)].filter(node => node.getBoundingClientRect().top > window.innerHeight);
    pending.forEach(node => node.classList.add('pg-wait'));
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) { entry.target.classList.replace('pg-wait', 'pg-in'); observer.unobserve(entry.target); }
    }, {rootMargin: '0px 0px -6% 0px'});
    pending.forEach(node => observer.observe(node));
    return () => { observer.disconnect(); pending.forEach(node => node.classList.remove('pg-wait', 'pg-in')); };
  }, [root, html]);
}
