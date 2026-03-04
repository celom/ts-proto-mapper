/**
 * Mapper module - Bidirectional transformers for proto and domain types
 *
 * This module provides a clean, functional approach to mapping between protobuf
 * messages and domain objects with full type safety.
 */
import { create, type Message } from '@bufbuild/protobuf';
import type { Mapper, MapperConfig, TransformResult } from './types.js';
import { TransformError } from './errors.js';
import type { GenMessage } from '@bufbuild/protobuf/codegenv2';

/**
 * Create a type-safe object mapper
 */
export function createMapper<TProto extends Message, TDomain>(
  protoSchema: GenMessage<TProto>,
  config?: MapperConfig<TProto, TDomain>,
): Mapper<TProto, TDomain> {
  const {
    fields = {},
    beforeEncode,
    afterEncode,
    beforeDecode,
    afterDecode,
  } = config ?? {};

  const transformField = (
    key: string,
    value: unknown,
    direction: 'encode' | 'decode',
  ): unknown => {
    const transformer = fields[key as keyof typeof fields];
    if (!transformer) return value;

    try {
      return direction === 'encode'
        ? transformer.encode(value)
        : transformer.decode(value);
    } catch (error) {
      throw new TransformError(`Failed to ${direction} field '${key}'`, {
        field: key,
        value,
        originalError: error,
      });
    }
  };

  const decode = (proto: TProto): TDomain => {
    const preprocessed = beforeDecode ? beforeDecode(proto) : proto;

    const result: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(preprocessed)) {
      if (key === '$typeName') continue;
      result[key] = transformField(key, value, 'decode');
    }

    const domain = result as TDomain;
    return afterDecode ? afterDecode(domain) : domain;
  };

  const encode = (domain: TDomain): TProto => {
    const preprocessed = beforeEncode ? beforeEncode(domain) : domain;

    const result: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(preprocessed as any)) {
      const transformed = transformField(key, value, 'encode');
      // Only include the field if it's not undefined
      // This prevents passing undefined values to protobuf create()
      if (transformed !== undefined) {
        result[key] = transformed;
      }
    }

    const proto = create(protoSchema, result as never);
    return afterEncode ? afterEncode(proto) : proto;
  };

  return {
    encode,
    decode,
    encodeMany: (domains: TDomain[]) => domains.map(encode),
    decodeMany: (protos: TProto[]) => protos.map(decode),
    encodeSafe: (domain: TDomain): TransformResult<TProto> => {
      try {
        return { success: true, value: encode(domain) };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error : new Error(String(error)),
        };
      }
    },
    decodeSafe: (proto: TProto): TransformResult<TDomain> => {
      try {
        return { success: true, value: decode(proto) };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error : new Error(String(error)),
        };
      }
    },
  };
}
