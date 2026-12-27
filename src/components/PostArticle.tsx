import React, {useMemo, useRef} from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft} from 'lucide-react';
import type {WPPost} from '../lib/wp';
import {publicationLabel} from '../lib/postDates';
import FadeInUp from './FadeInUp';
import RauviaEditorial, {sanitizeTitleHtml} from './RauviaEditorial';
import {articleSeo} from '../seo/articleSeo';
import usePageFx from '../hooks/usePageFx';
import AskYourAI from './AskYourAI';
import {isAiQuestionEligible} from '../lib/aiQuestion';
import ArticleToc from './ArticleToc';
import {buildEditorialToc} from '../lib/editorialToc';
import {normalizeEditorialHtml} from '../lib/editorial';
import {addContextualLink, addClosingLink} from '../lib/editorialLinks';
import '../styles/pageFrontier.css';
import '../styles/recursosFx.css';
import '../pages/SeoAiPage.css';
import './PostGuide.css';
import {applyGuideStyle} from '../lib/editorialGuide';
import usePostMotion from '../hooks/usePostMotion';
export default function PostArticle({post}: {post: WPPost}) {
 const {authorName, image:featuredMedia, seo}=articleSeo(post);
 const root=useRef<HTMLElement>(null);
 usePageFx(root);
 // HTML editorial con anclas y su índice, calculados igual en SSR y en el navegador.
 const editorial=useMemo(()=>buildEditorialToc(addClosingLink(post.slug, addContextualLink(post.slug, normalizeEditorialHtml(post.content.rendered, post.title.rendered)))),[post.slug, post.content.rendered, post.title.rendered]);
 const html=useMemo(()=>applyGuideStyle(editorial.html),[editorial.html]);
 usePostMotion(root,html);

  return (
    <>
      <article ref={root} className="rauvia-post-page fx-page rs-post min-h-screen">
        <div className="fx-progress" aria-hidden="true" />
        <div className="rauvia-post-shell">
          <FadeInUp>
            <Link to="/recursos/" className="inline-flex items-center gap-2 text-rauvia-gray hover:text-rauvia-accent transition-colors mb-8 text-sm">
              <ArrowLeft className="w-4 h-4" />
              <span>Todos los recursos</span>
            </Link>
            
            <header className="rauvia-post-header">
              <h1 
                className="text-4xl md:text-5xl font-display text-rauvia-text mb-6 leading-tight"
                dangerouslySetInnerHTML={{ __html: sanitizeTitleHtml(post.title.rendered) }}
              />
              
              <div className="rauvia-post-meta text-sm text-rauvia-gray pb-8 border-b border-rauvia-border/50">
                <span className="font-medium">{authorName}</span>
                <span>•</span>
                <time dateTime={post.date}>
                  {publicationLabel(post.date)}
                </time>
              </div>
            </header>
          </FadeInUp>

          <div>
            {/* CONTENIDO EDITORIAL */}
            <div>
              {featuredMedia && (
                <FadeInUp delay={0.1}>
                  <div className="rauvia-post-cover">
                    <img 
                      src={featuredMedia} 
                      alt={post.title.rendered.replace(/<[^>]*>?/gm, '')} 
                      className="w-full h-auto"
                    />
                  </div>
                </FadeInUp>
              )}

              {/* Índice a la derecha (modo lateral, ≥1280 px) o plegable arriba del artículo. */}
              <div className={`rv-post-layout${editorial.mode === 'side' ? ' rv-post-layout--side' : ''}`}>
                <div className="rv-post-layout__lead">
                  {/* Prueba «Pregunta a tu IA», debajo de la imagen hero: en todas las entradas. */}
                  {isAiQuestionEligible(post) && <AskYourAI canonicalUrl={seo.canonical} />}
                </div>
                {editorial.mode !== 'none' && <ArticleToc items={editorial.items} mode={editorial.mode} />}
                <div className="rv-post-layout__body">
                  <RauviaEditorial htmlContent={post.content.rendered} articleTitle={post.title.rendered} preparedHtml={html} />
                </div>
              </div>
            </div>

            {/* CTA AL FINAL */}
            <FadeInUp delay={0.3}>
              <div className="mt-16 max-w-2xl mx-auto bg-white border border-slate-200 rounded-xl p-8 md:p-12 shadow-sm flex flex-col items-center text-center">
                <div className="w-16 h-16 bg-rauvia-navy rounded-2xl mb-6 flex items-center justify-center">
                  <img src="/media/iconos-enfoques-rauvia/05-aethryon.svg" alt="AETHRYON" className="w-8 h-8" />
                </div>
                <h3 className="text-lg md:text-xl font-bold tracking-widest text-slate-400 uppercase mb-4">¿Necesitas acelerar este proceso?</h3>
                <p className="text-base md:text-lg text-slate-600 mb-8 leading-relaxed max-w-lg">
                  AETHRYON es nuestro sistema de análisis que identifica restricciones operativas y diseña rutas de ejecución.
                </p>
                <Link to="/aethryon/" className="block w-full sm:w-auto px-8 bg-rauvia-navy text-white text-center py-4 rounded-lg text-sm md:text-base font-bold hover:bg-rauvia-blue transition-colors">
                  Conocer AETHRYON
                </Link>
              </div>
            </FadeInUp>
          </div>
        </div>
      </article>

      
    </>
  );
}
