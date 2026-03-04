import type { Transformer } from './types.js';

/**
 * Create a transformer with validation
 */
export function withValidation<TProto, TDomain>(
  transformer: Transformer<TProto, TDomain>,
  validate: {
    encode?: (value: TDomain) => void;
    decode?: (value: TProto) => void;
  },
): Transformer<TProto, TDomain> {
  return {
    encode: (value: TDomain) => {
      validate.encode?.(value);
      return transformer.encode(value);
    },
    decode: (value: TProto) => {
      validate.decode?.(value);
      return transformer.decode(value);
    },
  };
}

/**
 * Logger interface for `withLogging`
 */
export interface TransformLogger {
  log: (message: string, ...args: unknown[]) => void;
}

/**
 * Create a transformer that logs transformations (for debugging)
 *
 * Accepts an optional custom logger (defaults to `console`).
 */
export function withLogging<TProto, TDomain>(
  transformer: Transformer<TProto, TDomain>,
  name: string,
  logger: TransformLogger = console,
): Transformer<TProto, TDomain> {
  return {
    encode: (value: TDomain) => {
      logger.log(`[${name}] Encoding:`, value);
      const result = transformer.encode(value);
      logger.log(`[${name}] Encoded:`, result);
      return result;
    },
    decode: (value: TProto) => {
      logger.log(`[${name}] Decoding:`, value);
      const result = transformer.decode(value);
      logger.log(`[${name}] Decoded:`, result);
      return result;
    },
  };
}
