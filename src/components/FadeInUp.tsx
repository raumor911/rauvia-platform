import React, {useLayoutEffect, useRef} from 'react';
import {useLocation} from 'react-router-dom';
import {isMainRoute} from '../lib/routeLoader';

// Aparición al entrar en pantalla con CSS e IntersectionObserver (sin librería de animación).
// El HTML prerenderizado sale visible; el estado inicial oculto se pone solo en el navegador.
export default function FadeInUp({ children, delay: _delay, ...props }: { children: React.ReactNode; [key: string]: any }) {
  const location = useLocation();
  const still = isMainRoute(location.pathname);
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (still || !element || !('IntersectionObserver' in window)) return;
    element.dataset.fade = '';
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      element.dataset.fade = 'in';
      observer.disconnect();
    }, {rootMargin: '-100px'});
    observer.observe(element);
    return () => {observer.disconnect(); delete element.dataset.fade;};
  }, [still]);
  return <div ref={ref} {...props}>{children}</div>;
}
