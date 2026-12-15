/**
 * Remote adapters.
 *
 * One module per provider account API. The id doubles as the adapter key in
 * configuration and as the default price-profile name.
 *
 * @module @kara/dsh-token-usage/adapters
 */
import * as commandCode from './command-code.js';
import * as opencodeGo from './opencode-go.js';

export const ADAPTERS = Object.freeze({
  [commandCode.id]: commandCode,
  [opencodeGo.id]: opencodeGo,
});
