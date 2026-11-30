// Lógica pura del bloque «Pregunta a tu IA» (sin CSS ni DOM, para pruebas unitarias).
// Privacidad: el texto del visitante solo vive en memoria de la página y en el portapapeles tras
// una acción explícita. Nunca se envía a red, analítica, cookies, almacenamiento ni logs.
import {AI_QUESTION_INVENTORY} from '../config/aiQuestionInventory';

export const AI_QUESTION_MAX_LENGTH = 1000;
export const AI_QUESTION_SITUATION_PLACEHOLDER = '[escribe aquí tu situación o pregunta]';

// Páginas de inicio oficiales, sin parámetros: no se precarga el prompt en la URL.
export const AI_ASSISTANTS = [
  {id: 'chatgpt', name: 'ChatGPT', href: 'https://chatgpt.com/'},
  {id: 'claude', name: 'Claude', href: 'https://claude.ai/'},
  {id: 'gemini', name: 'Gemini', href: 'https://gemini.google.com/'},
] as const;

const ELIGIBLE_IDS = new Set(AI_QUESTION_INVENTORY.map(p => p.id));

export function isAiQuestionEligible(post: {id?: unknown}): boolean {
  return typeof post.id === 'number' && ELIGIBLE_IDS.has(post.id);
}

// El texto del visitante se inserta como texto plano. Si está vacío, queda un marcador visible
// para completarlo al pegarlo en el asistente.
export function buildAiQuestionPrompt(canonicalUrl: string, situation = ''): string {
  const text = situation.slice(0, AI_QUESTION_MAX_LENGTH).trim() || AI_QUESTION_SITUATION_PLACEHOLDER;
  return [
    `Lee esta entrada de RAUVIA: ${canonicalUrl}`,
    '',
    'Mi situación o pregunta es:',
    text,
    '',
    'Ayúdame a analizarla: 1) resume qué problema o decisión estoy tratando de resolver; 2) señala qué ideas de la entrada aplican y qué información falta; 3) plantea opciones, incluida esperar/no hacer nada por ahora y consultar otras fuentes o proveedores; 4) sugiere preguntas que debería resolver antes de decidir. Distingue lo que afirma explícitamente la entrada de tus inferencias. No supongas que debo contratar a RAUVIA ni inventes datos. Si no puedes leer la página, dilo.',
  ].join('\n');
}
