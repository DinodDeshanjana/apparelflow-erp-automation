import crypto from 'crypto';

/**
 * Generates a short readable unique identifier with a module prefix.
 * Example: generateCode('TXN') -> 'TXN-20261215-A3F9'
 */
export const generateCode = (prefix) => {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${datePart}-${randomPart}`;
};
