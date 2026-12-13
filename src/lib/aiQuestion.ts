// Lógica pura del bloque «Pregunta a tu IA» (sin CSS ni DOM, para pruebas unitarias).
// El prompt es texto fijo con la URL canónica del post: no contiene datos del visitante.
import {AI_QUESTION_ADDITIONS, AI_QUESTION_INVENTORY} from '../config/aiQuestionInventory';

export const AI_QUESTION_SITUATION_PLACEHOLDER = '[escribe aquí tu situación o pregunta]';

// Destinos oficiales. `prefill`: el asistente acepta la pregunta en `?q=` y la deja escrita en el chat
// (ChatGPT comprobado por Raúl el 2026-11-30; Claude por verificar). Gemini no lo documenta: se copia y se pega.
export const AI_ASSISTANTS = [
  {id: 'chatgpt', name: 'ChatGPT', href: 'https://chatgpt.com/', prefill: true},
  {id: 'claude', name: 'Claude', href: 'https://claude.ai/new', prefill: true},
  {id: 'gemini', name: 'Gemini', href: 'https://gemini.google.com/', prefill: false},
] as const;

export type AiAssistant = typeof AI_ASSISTANTS[number];

const ELIGIBLE_IDS = new Set([...AI_QUESTION_INVENTORY, ...AI_QUESTION_ADDITIONS].map(p => p.id));

export function isAiQuestionEligible(post: {id?: unknown}): boolean {
  return typeof post.id === 'number' && ELIGIBLE_IDS.has(post.id);
}

export function buildAiQuestionPrompt(canonicalUrl: string): string {
  return [
    `Lee esta entrada de RAUVIA: ${canonicalUrl}`,
    '',
    'Mi situación o pregunta es:',
    AI_QUESTION_SITUATION_PLACEHOLDER,
    '',
    'Ayúdame a analizarla: 1) resume qué problema o decisión estoy tratando de resolver; 2) señala qué ideas de la entrada aplican y qué información falta; 3) plantea opciones, incluida esperar/no hacer nada por ahora y consultar otras fuentes o proveedores; 4) sugiere preguntas que debería resolver antes de decidir. Distingue lo que afirma explícitamente la entrada de tus inferencias. No supongas que debo contratar a RAUVIA ni inventes datos. Si no puedes leer la página, dilo.',
  ].join('\n');
}

export function assistantHref(assistant: AiAssistant, prompt: string): string {
  return assistant.prefill ? `${assistant.href}?q=${encodeURIComponent(prompt)}` : assistant.href;
}
