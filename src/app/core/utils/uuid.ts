/**
 * Génère un UUID v4 de façon robuste.
 *
 * `crypto.randomUUID()` n'existe QUE dans un contexte sécurisé (HTTPS ou localhost) ;
 * en HTTP simple (ex. accès par IP : http://10.x.x.x:30080) il est `undefined` et lève
 * une erreur. On retombe donc sur `crypto.getRandomValues` (disponible aussi en HTTP),
 * puis en dernier recours sur `Math.random`.
 */
export function randomUuid(): string {
  const c = globalThis.crypto as Crypto | undefined;

  if (typeof c?.randomUUID === 'function') {
    return c.randomUUID();
  }

  if (typeof c?.getRandomValues === 'function') {
    const b = c.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40; // version 4
    b[8] = (b[8] & 0x3f) | 0x80; // variant 10xx
    const h = Array.from(b, (x) => x.toString(16).padStart(2, '0'));
    return `${h[0]}${h[1]}${h[2]}${h[3]}-${h[4]}${h[5]}-${h[6]}${h[7]}-${h[8]}${h[9]}-${h[10]}${h[11]}${h[12]}${h[13]}${h[14]}${h[15]}`;
  }

  // Repli non cryptographique (suffisant pour un identifiant de session).
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    const v = ch === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
