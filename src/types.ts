import type { Message } from '@bufbuild/protobuf';

/**
 * Bidirectional transformer between proto and domain types
 */
export interface Transformer<TProto, TDomain> {
  /** Encode a domain value to a proto value */
  encode: (value: TDomain) => TProto;
  /** Decode a proto value to a domain value */
  decode: (value: TProto) => TDomain;
}

/**
 * Result type for safe transformations
 */
export type TransformResult<T> =
  | { success: true; value: T }
  | { success: false; error: Error };

/**
 * Transformer with validation and error handling
 */
export interface SafeTransformer<TProto, TDomain> {
  /** Encode a domain value to a proto value, returning a result with success or error */
  encode: (value: TDomain) => TransformResult<TProto>;
  /** Decode a proto value to a domain value, returning a result with success or error */
  decode: (value: TProto) => TransformResult<TDomain>;
}

/**
 * Configuration for enum transformers
 */
export interface EnumTransformerConfig<TProto extends number, TDomain> {
  /** Mapping from proto enum values to domain values */
  mapping: ReadonlyMap<TProto, TDomain>;
  /** Optional default values for proto values */
  protoDefault?: TProto;
  /** Optional default values for domain values */
  domainDefault?: TDomain;
  /** Optional name for better error messages */
  name?: string;
}

/**
 * Configuration for object mappers
 */
export interface MapperConfig<TProto extends Message, TDomain> {
  /** Optional custom field transformers for specific fields */
  fields?: {
    [K in keyof TProto & keyof TDomain]?: Transformer<any, any>;
  };
  /** Optional hooks for custom logic before encoding */
  beforeEncode?: (domain: TDomain) => TDomain;
  /** Optional hooks for custom logic after encoding */
  afterEncode?: (proto: TProto) => TProto;
  /** Optional hooks for custom logic before decoding */
  beforeDecode?: (proto: TProto) => TProto;
  /** Optional hooks for custom logic after decoding */
  afterDecode?: (domain: TDomain) => TDomain;
}

/**
 * Bidirectional mapper interface
 */
export interface Mapper<TProto, TDomain> {
  /** Encode a domain object to a proto message */
  encode(domain: TDomain): TProto;
  /** Decode a proto message to a domain object */
  decode(proto: TProto): TDomain;
  /** Encode an array of domain objects to an array of proto messages */
  encodeMany(domains: TDomain[]): TProto[];
  /** Decode an array of proto messages to an array of domain objects */
  decodeMany(protos: TProto[]): TDomain[];
  /** Encode a domain object to a proto message, returning a result with success or error */
  encodeSafe(domain: TDomain): TransformResult<TProto>;
  /** Decode a proto message to a domain object, returning a result with success or error */
  decodeSafe(proto: TProto): TransformResult<TDomain>;
}

/**
 * Extract the domain type from a transformer
 */
export type DomainType<T> = T extends Transformer<unknown, infer D> ? D : never;

/**
 * Extract the proto type from a transformer
 */
export type ProtoType<T> = T extends Transformer<infer P, unknown> ? P : never;

/**
 * Extract the domain type from a mapper
 */
export type MapperDomainType<T> =
  T extends Mapper<unknown, infer D> ? D : never;

/**
 * Extract the proto type from a mapper
 */
export type MapperProtoType<T> = T extends Mapper<infer P, unknown> ? P : never;
