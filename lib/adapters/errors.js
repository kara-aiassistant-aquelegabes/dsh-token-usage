/**
 * Errors raised by provider adapters.
 *
 * The message is safe to show and safe to log: it never includes the key or
 * the raw provider body.
 *
 * @module @kara/dsh-token-usage/adapters/errors
 */
export class RemoteError extends Error {
  /** @param {string} code @param {string} message @param {number} [status] */
  constructor(code, message, status) {
    super(message);
    this.name = 'RemoteError';
    this.code = code;
    this.status = status;
  }
}
