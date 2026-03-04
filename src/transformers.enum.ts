import { EnumMappingError } from './errors.js';
import type { EnumTransformerConfig, Transformer } from './types.js';

/**
 * Create an enum transformer with full type safety
 */
export function createEnumTransformer<TProto extends number, TDomain>(
  config: EnumTransformerConfig<TProto, TDomain>,
): Transformer<TProto, TDomain> {
  const { mapping, protoDefault, domainDefault, name } = config;

  // Build reverse mapping once at creation time
  const reverseMapping = new Map<TDomain, TProto>();
  for (const [protoValue, domainValue] of mapping) {
    reverseMapping.set(domainValue, protoValue);
  }

  const protoValues = Array.from(mapping.keys());
  const domainValues = Array.from(mapping.values());

  return {
    decode: (value: TProto): TDomain => {
      const result = mapping.get(value);
      if (result !== undefined) return result;
      if (domainDefault !== undefined) return domainDefault;

      throw new EnumMappingError('decode', value, name, protoValues);
    },

    encode: (value: TDomain): TProto => {
      const result = reverseMapping.get(value);
      if (result !== undefined) return result;
      if (protoDefault !== undefined) return protoDefault;

      throw new EnumMappingError('encode', value, name, domainValues);
    },
  };
}

/**
 * Create an enum transformer from a proto enum object with auto-mapping
 */
export function createAutoEnumTransformer<TDomain extends string>(
  protoEnum: Record<string, string | number>,
  config: {
    /** Optional transform function to convert proto keys to domain values */
    transform?: (protoKey: string) => TDomain;
    /** Optional default values for domain values */
    defaultDomain?: TDomain;
    /** Optional default values for proto values (if not provided, will use UNSPECIFIED if available) */
    defaultProto?: number;
    /** Optional name for better error messages */
    name?: string;
  },
): Transformer<number, TDomain> {
  const { transform, defaultDomain, defaultProto, name } = config;

  // Extract numeric enum values
  const mapping = new Map<number, TDomain>();

  for (const [key, value] of Object.entries(protoEnum)) {
    if (typeof value !== 'number') continue;
    if (key.endsWith('_UNSPECIFIED') || key === 'UNSPECIFIED') continue;

    const domainValue = transform
      ? transform(key)
      : (key.toLowerCase() as TDomain);
    mapping.set(value, domainValue);
  }

  // Find UNSPECIFIED value if no explicit default provided
  const unspecifiedKey = Object.keys(protoEnum).find(
    (k) => k.endsWith('_UNSPECIFIED') || k === 'UNSPECIFIED',
  );
  const computedDefaultProto =
    defaultProto ??
    (unspecifiedKey ? Number(protoEnum[unspecifiedKey]) : undefined);

  return createEnumTransformer({
    mapping,
    protoDefault: computedDefaultProto,
    domainDefault: defaultDomain,
    name,
  });
}
