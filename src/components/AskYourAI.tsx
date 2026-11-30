import React, {useId, useRef, useState} from 'react';
import {ExternalLink} from 'lucide-react';
import {AI_ASSISTANTS, AI_QUESTION_MAX_LENGTH, buildAiQuestionPrompt} from '../lib/aiQuestion';
import './AskYourAI.css';

type CopyStatus = {kind: 'idle'} | {kind: 'ok' | 'error'; assistant: string};

// Bloque «Pregunta a tu IA». Sin JavaScript, el prompt base es legible y los enlaces abren cada asistente.
// No envía nada a red ni a analítica; data-clarity-mask evita que la grabación de sesión capture el texto.
export default function AskYourAI({canonicalUrl}: {canonicalUrl: string}) {
  const id = useId();
  const [situation, setSituation] = useState('');
  const [status, setStatus] = useState<CopyStatus>({kind: 'idle'});
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const attempt = useRef(0);
  const prompt = buildAiQuestionPrompt(canonicalUrl, situation);

  // Se llama dentro del gesto del usuario; el enlace navega sin esperar a la promesa.
  function copyFor(assistant: string) {
    const current = ++attempt.current;
    const fail = () => {
      if (current !== attempt.current) return;
      setStatus({kind: 'error', assistant});
      promptRef.current?.select();
    };
    try {
      if (!window.isSecureContext || !navigator.clipboard?.writeText) { fail(); return; }
      navigator.clipboard.writeText(prompt).then(
        () => { if (current === attempt.current) setStatus({kind: 'ok', assistant}); },
        fail,
      );
    } catch { fail(); }
  }

  const message = status.kind === 'ok'
    ? `Pregunta copiada. Pégala en ${status.assistant} y agrega o revisa tu situación antes de enviarla.`
    : status.kind === 'error'
      ? 'No se pudo copiar automáticamente. Selecciona y copia el texto de la pregunta antes de pegarlo.'
      : '';

  return (
    <section className="rv-ai-question" aria-labelledby={`${id}-title`} data-rv-ai-question="" data-clarity-mask="true">
      <h2 id={`${id}-title`} className="rv-ai-question__title">Pregúntale a tu IA con mejores preguntas</h2>
      <p className="rv-ai-question__intro">
        Copia una pregunta basada en esta entrada y llévala al asistente que prefieras. Revisa la respuesta y contrástala con otras fuentes.
      </p>

      <label htmlFor={`${id}-situation`} className="rv-ai-question__label">Tu situación o pregunta (opcional)</label>
      <p id={`${id}-privacy`} className="rv-ai-question__privacy">
        No incluyas datos personales, confidenciales ni información de clientes. Al pegar el texto en un asistente, se aplican las condiciones y políticas de ese servicio.
      </p>
      <textarea
        id={`${id}-situation`}
        className="rv-ai-question__field"
        rows={3}
        maxLength={AI_QUESTION_MAX_LENGTH}
        autoComplete="off"
        aria-describedby={`${id}-privacy`}
        value={situation}
        onChange={event => { setSituation(event.target.value); setStatus({kind: 'idle'}); }}
      />

      <label htmlFor={`${id}-prompt`} className="rv-ai-question__label">Pregunta que se copiará</label>
      <textarea
        id={`${id}-prompt`}
        ref={promptRef}
        className="rv-ai-question__prompt"
        rows={9}
        readOnly
        value={prompt}
        aria-describedby={`${id}-manual`}
      />
      <p id={`${id}-manual`} className="rv-ai-question__hint">Puedes seleccionar y copiar este texto manualmente.</p>

      <ul className="rv-ai-question__actions">
        {AI_ASSISTANTS.map(assistant => (
          <li key={assistant.id}>
            <a
              className="rv-ai-question__action"
              href={assistant.href}
              target="_blank"
              rel="noopener noreferrer"
              data-assistant={assistant.id}
              onClick={() => copyFor(assistant.name)}
            >
              Copiar y abrir {assistant.name}
              <span className="rv-ai-question__sr">, en una pestaña nueva</span>
              <ExternalLink aria-hidden="true" className="rv-ai-question__icon" />
            </a>
          </li>
        ))}
      </ul>
      <p className="rv-ai-question__status" role="status" aria-live="polite" data-status={status.kind}>{message}</p>
    </section>
  );
}
