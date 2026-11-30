import React, {useEffect, useId, useRef, useState} from 'react';
import {AI_ASSISTANTS, assistantHref, buildAiQuestionPrompt, type AiAssistant} from '../lib/aiQuestion';
import {AssistantIcons} from './AssistantIcons';
import './AskYourAI.css';

type CopyStatus = {kind: 'idle'} | {kind: 'ok' | 'error'; assistant: AiAssistant};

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
  function copyFor(assistant: AiAssistant) {
    const current = ++attempt.current;
    const done = (kind: 'ok' | 'error') => () => { if (current === attempt.current) setStatus({kind, assistant}); };
    try {
      if (!window.isSecureContext || !navigator.clipboard?.writeText) { done('error')(); return; }
      navigator.clipboard.writeText(prompt).then(done('ok'), done('error'));
    } catch { done('error')(); }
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
      <h2 id={`${id}-title`} className="rv-ai-question__title">Resume esta publicación de blog con:</h2>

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
                onClick={() => copyFor(assistant)}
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
