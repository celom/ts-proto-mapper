export { createMapper } from './mapper.js';

// Types
export type {
  Transformer,
  SafeTransformer,
  TransformResult,
  EnumTransformerConfig,
  MapperConfig,
  Mapper,
  DomainType,
  ProtoType,
  MapperDomainType,
  MapperProtoType,
} from './types.js';

// Errors
export { TransformError, EnumMappingError } from './errors.js';

// Transformer builders
export {
  createTransformer,
  createSafeTransformer,
  toTransformer,
} from './transformers.builders.js';

// Enum transformers
export {
  createEnumTransformer,
  createAutoEnumTransformer,
} from './transformers.enum.js';

// Combinators
export {
  composeTransformers,
  optional,
  array,
  nullable,
  record,
} from './transformers.combinators.js';

// Built-in transformers
export {
  timestamp,
  datestamp,
  json,
  identity,
  trimmedString,
  struct,
  typedStruct,
  bigintToNumber,
  bigintToString,
} from './transformers.primitives.js';

// Helpers
export {
  withValidation,
  withLogging,
  type TransformLogger,
} from './transformers.helpers.js';
