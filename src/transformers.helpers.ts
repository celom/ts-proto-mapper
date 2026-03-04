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
 * Create a transformer that logs transformations (for debugging)
 */
export function withLogging<TProto, TDomain>(
  transformer: Transformer<TProto, TDomain>,
  name: string,
): Transformer<TProto, TDomain> {
  return {
    encode: (value: TDomain) => {
      console.log(`[${name}] Encoding:`, value);
      const result = transformer.encode(value);
      console.log(`[${name}] Encoded:`, result);
      return result;
    },
    decode: (value: TProto) => {
      console.log(`[${name}] Decoding:`, value);
      const result = transformer.decode(value);
      console.log(`[${name}] Decoded:`, result);
      return result;
    },
  };
}
