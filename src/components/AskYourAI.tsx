import React, {useEffect, useId, useRef, useState} from 'react';
import {AI_ASSISTANTS, assistantHref, buildAiQuestionPrompt, type AiAssistant} from '../lib/aiQuestion';
import {AssistantIcons} from './AssistantIcons';
import './AskYourAI.css';

// Copia síncrona con un textarea temporal fuera de pantalla; devuelve el foco al enlace pulsado.
function legacyCopy(text: string, restoreFocus: HTMLElement): boolean {
  let ok = false;
  const area = document.createElement('textarea');
  try {
    area.value = text;
    area.setAttribute('readonly', '');
    area.setAttribute('aria-hidden', 'true');
    area.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none;';
    document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, text.length);
    ok = document.execCommand('copy');
  } catch { ok = false; }
  area.remove();
  restoreFocus.focus({preventScroll: true});
  return ok;
}

type CopyStatus ={kind: 'idle'} | {kind: 'ok' | 'error'; assistant: AiAssistant};

// Bloque «Pregunta a tu IA», debajo de la imagen hero del post. ChatGPT y Claude reciben la pregunta
// escrita en el enlace (?q=); además se copia al portapapeles como respaldo. Gemini: copiar y pegar.
// Sin JavaScript, los enlaces siguen funcionando. No envía nada a red ni a analítica.
export default function AskYourAI({canonicalUrl}: {canonicalUrl: string}) {
  const id = useId();
  const [status, setStatus] = useState<CopyStatus>({kind: 'idle'});
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const attempt = useRef(0);
  const prompt = buildAiQuestionPrompt(canonicalUrl);

  // Si la copia falla, la pregunta aparece seleccionada para copiarla a mano.
  useEffect(() => { if (status.kind === 'error') promptRef.current?.select(); }, [status]);

  // Se llama dentro del gesto del usuario; el enlace navega sin esperar a la promesa.
  // Doble vía para asegurar la copia: copia síncrona clásica (funciona aunque la Clipboard API falte o se
  // rechace) y Clipboard API. Basta con que una funcione.
  function copyFor(assistant: AiAssistant, link: HTMLElement) {
    const current = ++attempt.current;
    const done = (kind: 'ok' | 'error') => () => { if (current === attempt.current) setStatus({kind, assistant}); };
    const legacyOk = legacyCopy(prompt, link);
    try {
      if (!window.isSecureContext || !navigator.clipboard?.writeText) { done(legacyOk ? 'ok' : 'error')(); return; }
      navigator.clipboard.writeText(prompt).then(done('ok'), done(legacyOk ? 'ok' : 'error'));
    } catch { done(legacyOk ? 'ok' : 'error')(); }
  }

  let message = '';
  if (status.kind !== 'idle') {
    const {name, prefill} = status.assistant;
    if (prefill) message = `Abrimos ${name} con la pregunta escrita. Completa tu situación y revísala antes de enviarla.`;
    else if (status.kind === 'ok') message = `Pregunta copiada. Pégala en ${name} con Ctrl+V (⌘+V en Mac), completa tu situación y revísala antes de enviarla.`;
    else message = `No se pudo copiar automáticamente. Copia la pregunta de abajo y pégala en ${name}.`;
  }
  const showManual = status.kind === 'error' && !status.assistant.prefill;
  // La confirmación de copia de Gemini no se muestra en pantalla (decisión de Raúl); solo la anuncia el lector de pantalla.
  const statusOnlyForScreenReaders = status.kind === 'ok' && !status.assistant.prefill;

  return (
    <section className="rv-ai-question" aria-labelledby={`${id}-title`} data-rv-ai-question="" data-clarity-mask="true">
      <h2 id={`${id}-title`} className="rv-ai-question__title">Analiza tu situación a partir de esta publicación con:</h2>

      <ul className="rv-ai-question__actions">
        {AI_ASSISTANTS.map(assistant => {
          const Icon = AssistantIcons[assistant.id];
          return (
            <li key={assistant.id}>
              <a
                className="rv-ai-question__action"
                href={assistantHref(assistant, prompt)}
                target="_blank"
                rel="noopener noreferrer"
                data-assistant={assistant.id}
                onClick={event => copyFor(assistant, event.currentTarget)}
              >
                <Icon className="rv-ai-question__icon" />
                <span className="rv-ai-question__sr">{assistant.prefill ? 'Abrir la pregunta en ' : 'Copiar la pregunta y abrir '}</span>
                {assistant.name}
                <span className="rv-ai-question__sr">, en una pestaña nueva</span>
              </a>
            </li>
          );
        })}
      </ul>
      <p className={`rv-ai-question__status${statusOnlyForScreenReaders ? ' rv-ai-question__sr' : ''}`} role="status" aria-live="polite" data-status={status.kind}>{message}</p>
      {showManual && (
        <>
          <label htmlFor={`${id}-prompt`} className="rv-ai-question__sr">Pregunta para copiar</label>
          <textarea id={`${id}-prompt`} ref={promptRef} className="rv-ai-question__prompt" rows={8} readOnly value={prompt} />
        </>
      )}
    </section>
  );
}
