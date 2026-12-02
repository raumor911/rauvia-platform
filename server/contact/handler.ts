import type {Request, Response} from 'express';
import nodemailer from 'nodemailer';
import {isDbConfigured, query} from '../db';
import {logEvent} from '../logger';

// Solicitudes de contacto (/api/contacto). Apagado salvo CONTACT_ENABLED=true y al menos un destino configurado.
// Nunca se registran en logs el nombre, el correo ni el mensaje.
export interface ContactRequest {nombre: string; email: string; mensaje: string}
export interface Sink {name: 'correo' | 'base'; deliver: (request: ContactRequest) => Promise<void>}

const HOUR = 60 * 60 * 1000;
export const LIMIT_PER_IP = 5;
export const LIMIT_GLOBAL = 30;
export const FALLBACK = 'Puedes escribir por WhatsApp (https://wa.me/525586494076) o llamar al +52 55 8649 4076.';

const clean = (value: unknown) => typeof value === 'string' ? value.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '').trim() : '';
export function parseContact(body: any): {value?: ContactRequest; errors: string[]} {
  const nombre = clean(body?.nombre).replace(/\s+/g, ' '), email = clean(body?.email), mensaje = clean(body?.mensaje);
  const errors: string[] = [];
  if (nombre.length < 2 || nombre.length > 100) errors.push('nombre: de 2 a 100 caracteres');
  if (email.length > 254 || !/^[^\s@<>(),;:"\\[\]]+@[^\s@<>(),;:"\\[\]]+\.[^\s@<>(),;:"\\[\]]{2,}$/.test(email)) errors.push('email: dirección no válida');
  if (mensaje.length < 10 || mensaje.length > 2000) errors.push('mensaje: de 10 a 2000 caracteres');
  if (body?.acepta_privacidad !== true) errors.push('acepta_privacidad: se requiere aceptar el aviso de privacidad');
  return errors.length ? {errors} : {value: {nombre, email, mensaje}, errors};
}

export function configuredSinks(env: NodeJS.ProcessEnv = process.env): Sink[] {
  const sinks: Sink[] = [];
  const {SMTP_HOST, SMTP_USER, SMTP_PASSWORD, CONTACT_TO} = env;
  if (SMTP_HOST && SMTP_USER && SMTP_PASSWORD && CONTACT_TO) {
    const port = Number(env.SMTP_PORT) || 465;
    const transport = nodemailer.createTransport({host: SMTP_HOST, port, secure: port === 465, requireTLS: port !== 465,
      auth: {user: SMTP_USER, pass: SMTP_PASSWORD}, connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 10000});
    sinks.push({name: 'correo', deliver: async r => {
      await transport.sendMail({from: {name: 'Sitio RAUVIA', address: SMTP_USER}, to: CONTACT_TO, replyTo: {name: r.nombre, address: r.email},
        subject: 'Solicitud de contacto desde rauvia.com.mx', text: `Nombre: ${r.nombre}\nCorreo: ${r.email}\n\n${r.mensaje}\n\nAceptó el aviso de privacidad.`});
    }});
  }
  if (env.CONTACT_SAVE_TO_DB === 'true' && isDbConfigured()) {
    sinks.push({name: 'base', deliver: async r => {
      await query('INSERT INTO contact_requests (nombre, email, mensaje, acepta_privacidad, created_at) VALUES (?, ?, ?, 1, NOW())', [r.nombre, r.email, r.mensaje]);
    }});
  }
  return sinks;
}

export function createContactApi({enabled, sinks, now = Date.now}: {enabled: boolean; sinks: Sink[]; now?: () => number}) {
  const hits = new Map<string, {count: number; start: number}>();
  const allow = (key: string, limit: number) => {
    const time = now(), record = hits.get(key);
    if (!record || time - record.start >= HOUR) {hits.set(key, {count: 1, start: time}); return true;}
    return ++record.count <= limit;
  };
  const available = enabled && sinks.length > 0;
  return {
    status: (_req: Request, res: Response) => {res.set('Cache-Control', 'no-store').json({disponible: available});},
    submit: async (req: Request, res: Response) => {
      res.set('Cache-Control', 'no-store');
      const fail = (code: number, error: string, extra: object = {}) => res.status(code).json({error, ...extra});
      if (!available) return fail(503, 'El envío de solicitudes no está disponible. ' + FALLBACK);
      if (!req.is('application/json')) return fail(415, 'Se requiere Content-Type: application/json');
      const origin = req.get('origin');
      if (origin) {
        let host = '';
        try {host = new URL(origin).host;} catch { /* origen no válido */ }
        if (host !== req.get('host')) return fail(403, 'Origen no permitido');
      }
      // Detrás del CDN req.ip es el del proxy; el tope global cubre una cabecera X-Forwarded-For falsificada.
      const ip = String(req.get('x-forwarded-for') || '').split(',')[0].trim() || req.ip || 'unknown';
      if (!allow('ip:' + ip, LIMIT_PER_IP)) return res.set('Retry-After', '3600').status(429).json({error: 'Demasiadas solicitudes. ' + FALLBACK});
      const {value, errors} = parseContact(req.body);
      if (!value) return fail(400, 'Datos no válidos', {detalles: errors});
      if (!allow('global', LIMIT_GLOBAL)) return res.set('Retry-After', '3600').status(429).json({error: 'Demasiadas solicitudes. ' + FALLBACK});
      const results = await Promise.allSettled(sinks.map(sink => sink.deliver(value)));
      results.forEach((result, i) => {
        if (result.status === 'rejected') logEvent('error', 'contact_delivery_failed', {destino: sinks[i].name, code: String((result.reason as any)?.code || 'unknown')});
      });
      if (results.every(result => result.status === 'rejected')) return fail(502, 'No se pudo registrar la solicitud. ' + FALLBACK);
      logEvent('info', 'contact_request_received', {destinos: sinks.filter((_, i) => results[i].status === 'fulfilled').map(s => s.name).join(',')});
      return res.status(201).json({status: 'recibida'});
    },
  };
}
