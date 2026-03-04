import type { Message } from '@bufbuild/protobuf';

/**
 * Bidirectional transformer between proto and domain types
 */
export interface Transformer<TProto, TDomain> {
  encode: (value: TDomain) => TProto;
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
  encode: (value: TDomain) => TransformResult<TProto>;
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
  fields?: Record<string, Transformer<any, any>>;
  beforeEncode?: (domain: TDomain) => TDomain;
  afterEncode?: (proto: TProto) => TProto;
  beforeDecode?: (proto: TProto) => TProto;
  afterDecode?: (domain: TDomain) => TDomain;
}

/**
 * Bidirectional mapper interface
 */
export interface Mapper<TProto, TDomain> {
  encode(domain: TDomain): TProto;
  decode(proto: TProto): TDomain;
  encodeMany(domains: TDomain[]): TProto[];
  decodeMany(protos: TProto[]): TDomain[];
  encodeSafe(domain: TDomain): TransformResult<TProto>;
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
