import type { Transformer, SafeTransformer, TransformResult } from './types.js';

/**
 * Create a basic transformer
 */
export function createTransformer<TProto, TDomain>(config: {
  encode: (value: TDomain) => TProto;
  decode: (value: TProto) => TDomain;
}): Transformer<TProto, TDomain> {
  return {
    encode: config.encode,
    decode: config.decode,
  };
}

/**
 * Create a safe transformer with error handling
 */
export function createSafeTransformer<TProto, TDomain>(config: {
  encode: (value: TDomain) => TProto;
  decode: (value: TProto) => TDomain;
}): SafeTransformer<TProto, TDomain> {
  return {
    encode: (value: TDomain): TransformResult<TProto> => {
      try {
        return { success: true, value: config.encode(value) };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error : new Error(String(error)),
        };
      }
    },
    decode: (value: TProto): TransformResult<TDomain> => {
      try {
        return { success: true, value: config.decode(value) };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error : new Error(String(error)),
        };
      }
    },
  };
}
