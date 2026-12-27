import crypto from 'node:crypto';
const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const parcelRef = () =>
  'P' + Array.from(crypto.randomBytes(7), (b) => A[b % A.length]).join('');
export const pickupCode = () => String(crypto.randomInt(0, 1e6)).padStart(6, '0');
// Codes are kept only as a salted hash; the operator sees a code once, when it is issued.
/** @param {string} ref @param {string} code */
export const hashCode = (ref, code) =>
  crypto.createHash('sha256').update(`${ref}:${code}`).digest('hex');
/** @param {string} ref @param {string} code @param {string} hash */
export const sameCode = (ref, code, hash) => {
  const a = Buffer.from(hashCode(ref, code), 'hex'),
    b = Buffer.from(hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
