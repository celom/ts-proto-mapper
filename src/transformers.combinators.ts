import type { Transformer } from './types.js';

/**
 * Compose multiple transformers (chains them)
 */
export function composeTransformers<A, B, C>(
  first: Transformer<A, B>,
  second: Transformer<B, C>,
): Transformer<A, C> {
  return {
    encode: (value: C) => first.encode(second.encode(value)),
    decode: (value: A) => second.decode(first.decode(value)),
  };
}

/**
 * Create an optional transformer (handles undefined)
 */
export function optional<TProto, TDomain>(
  transformer: Transformer<TProto, TDomain>,
): Transformer<TProto | undefined, TDomain | undefined> {
  return {
    encode: (value: TDomain | undefined) =>
      value !== undefined ? transformer.encode(value) : undefined,
    decode: (value: TProto | undefined) =>
      value !== undefined ? transformer.decode(value) : undefined,
  };
}

/**
 * Create an array transformer
 */
export function array<TProto, TDomain>(
  transformer: Transformer<TProto, TDomain>,
): Transformer<TProto[], TDomain[]> {
  return {
    encode: (values: TDomain[]) => values.map((v) => transformer.encode(v)),
    decode: (values: TProto[]) => values.map((v) => transformer.decode(v)),
  };
}

/**
 * Create a record/map transformer that applies a value transformer to each entry
 *
 * Useful for protobuf `map<string, V>` fields where values need transformation.
 */
export function record<TProto, TDomain>(
  valueTransformer: Transformer<TProto, TDomain>,
): Transformer<Record<string, TProto>, Record<string, TDomain>> {
  return {
    encode: (values: Record<string, TDomain>) => {
      const result: Record<string, TProto> = {};
      for (const [key, value] of Object.entries(values)) {
        result[key] = valueTransformer.encode(value);
      }
      return result;
    },
    decode: (values: Record<string, TProto>) => {
      const result: Record<string, TDomain> = {};
      for (const [key, value] of Object.entries(values)) {
        result[key] = valueTransformer.decode(value);
      }
      return result;
    },
  };
}

/**
 * Create a nullable transformer (handles null and undefined)
 */
export function nullable<TProto, TDomain>(
  transformer: Transformer<TProto, TDomain>,
): Transformer<TProto | null | undefined, TDomain | null | undefined> {
  return {
    encode: (value: TDomain | null | undefined): TProto | null | undefined => {
      if (value === null || value === undefined) {
        return undefined; // Always return undefined for protobuf, never null
      }
      try {
        return transformer.encode(value);
      } catch (error) {
        console.warn(
          'Error encoding value in nullable transformer:',
          value,
          error,
        );
        return undefined;
      }
    },
    decode: (value: TProto | null | undefined): TDomain | null | undefined => {
      if (value === null || value === undefined) {
        return null;
      }
      try {
        return transformer.decode(value);
      } catch (error) {
        console.warn(
          'Error decoding value in nullable transformer:',
          value,
          error,
        );
        return null;
      }
    },
  };
}
