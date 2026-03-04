# Mapper Lib - Type-Safe Bidirectional Proto ↔ Domain Mapping

A mapping utility with full type safety, composability, and modern TypeScript patterns.

## Quick Start

```typescript
import {
  createMapper,
  createAutoEnumTransformer,
  timestamp,
  optional,
} from './mapper';

// 1. Create enum transformer
const statusTransformer = createAutoEnumTransformer<'active' | 'inactive'>({
  protoEnum: MyProtoEnum,
  name: 'Status',
});

// 2. Create object mapper
const userMapper = createMapper<ProtoUser, DomainUser>({
  protoSchema: ProtoUserSchema,
  fields: {
    status: statusTransformer,
    createdAt: optional(timestamp),
  },
});

// 3. Use it
const domainUser = userMapper.decode(protoUser);
const protoUser = userMapper.encode(domainUser);
```

## Core Concepts

### Transformer

A bidirectional converter between proto and domain types:

```typescript
interface Transformer<TProto, TDomain> {
  encode: (value: TDomain) => TProto;
  decode: (value: TProto) => TDomain;
}
```

### Mapper

Object-level bidirectional converter with field transformers:

```typescript
interface Mapper<TProto, TDomain> {
  encode(domain: TDomain): TProto;
  decode(proto: TProto): TDomain;
  encodeMany(domains: TDomain[]): TProto[];
  decodeMany(protos: TProto[]): TDomain[];
  encodeSafe(domain: TDomain): TransformResult<TProto>;
  decodeSafe(proto: TProto): TransformResult<TDomain>;
}
```

## Features

### ✅ Full Type Safety

- No `any` types
- Strict generics throughout
- Type inference works correctly

### ✅ Composability

- Chain transformers together
- Reuse field transformers across mappers
- Build complex transformations from simple ones

### ✅ Error Handling

- Custom error types with context
- Safe methods returning `Result<T>`
- Detailed error messages

### ✅ Flexibility

- Hooks: `beforeEncode`, `afterEncode`, `beforeDecode`, `afterDecode`
- Custom transformers for any field
- Validation support

### ✅ Performance

- Reverse mappings computed once at creation time
- No unnecessary allocations
- Efficient batch operations

## API Reference

### Enum Transformers

#### `createEnumTransformer`

Manual enum mapping with full control:

```typescript
const statusTransformer = createEnumTransformer<number, 'active' | 'inactive'>({
  mapping: new Map([
    [1, 'active'],
    [2, 'inactive'],
  ]),
  protoDefault: 0,
  domainDefault: 'active',
  name: 'Status', // For better error messages
});

statusTransformer.decode(1); // 'active'
statusTransformer.encode('inactive'); // 2
```

#### `createAutoEnumTransformer`

Automatic mapping from proto enum objects:

```typescript
const statusTransformer = createAutoEnumTransformer<'active' | 'inactive'>({
  protoEnum: {
    STATUS_UNSPECIFIED: 0,
    STATUS_ACTIVE: 1,
    STATUS_INACTIVE: 2,
  },
  transform: (key) => key.replace('STATUS_', '').toLowerCase(),
  name: 'Status',
});
```

### Object Mappers

#### `createMapper`

Create a bidirectional object mapper:

```typescript
const userMapper = createMapper<ProtoUser, DomainUser>({
  protoSchema: ProtoUserSchema,

  // Field transformers
  fields: {
    status: statusTransformer,
    createdAt: optional(timestamp),
    metadata: optional(json<Record<string, unknown>>()),
  },

  // Hooks
  beforeEncode: (domain) => {
    // Validate or transform before encoding
    return domain;
  },
  afterDecode: (domain) => {
    // Enrich or validate after decoding
    return domain;
  },
});
```

### Built-in Transformers

#### `timestamp`

```typescript
const timestamp: Transformer<Timestamp, Date>;
```

Converts proto timestamps to Date objects.

#### `json`

```typescript
const metadata = json<MyType>();
```

Converts JSON strings to typed objects.

#### `identity`

```typescript
const passthrough = identity<string>();
```

No transformation, just type casting.

#### `trimmedString`

```typescript
const trimmedString: Transformer<string, string>;
```

Trims whitespace on decode.

### Transformer Combinators

#### `optional`

```typescript
const optionalTimestamp = optional(timestamp);
// Transformer<Timestamp | undefined, Date | undefined>
```

#### `nullable`

```typescript
const nullableTimestamp = nullable(timestamp);
// Transformer<Timestamp | null | undefined, Date | null | undefined>
```

#### `array`

```typescript
const statusArray = array(statusTransformer);
// Transformer<number[], ('active' | 'inactive')[]>
```

#### `composeTransformers`

```typescript
const composed = composeTransformers(trimTransformer, uppercaseTransformer);
// Chain transformations
```

### Custom Transformers

#### `createTransformer`

```typescript
const emailTransformer = createTransformer<string, string>({
  encode: (email) => email.toLowerCase().trim(),
  decode: (email) => email.toLowerCase().trim(),
});
```

#### `withValidation`

```typescript
const validatedEmail = withValidation(emailTransformer, {
  encode: (email) => {
    if (!email.includes('@')) throw new Error('Invalid email');
  },
});
```

#### `withLogging`

```typescript
const logged = withLogging(statusTransformer, 'Status');
// Logs all transformations (for debugging)
```

### Safe Transformations

Use `*Safe` methods to get `Result<T>` instead of throwing:

```typescript
const result = userMapper.decodeSafe(protoUser);

if (result.success) {
  console.log('User:', result.value);
} else {
  console.error('Error:', result.error.message);
}
```

### Error Types

#### `TransformError`

Base error for transformation failures:

```typescript
catch (error) {
  if (error instanceof TransformError) {
    console.error(error.context); // Additional debugging info
  }
}
```

#### `EnumMappingError`

Specific error for enum mapping failures:

```typescript
catch (error) {
  if (error instanceof EnumMappingError) {
    // Access: direction, value, enumName, availableValues
    console.error(error.context);
  }
}
```

## Common Patterns

### Nested Objects

```typescript
// Create mapper for nested object
const addressMapper = createMapper<ProtoAddress, DomainAddress>({
  protoSchema: ProtoAddressSchema,
});

// Use in parent mapper
const userMapper = createMapper<ProtoUser, DomainUser>({
  protoSchema: ProtoUserSchema,
  fields: {
    address: optional(
      createTransformer({
        encode: (addr) => addressMapper.encode(addr),
        decode: (addr) => addressMapper.decode(addr),
      }),
    ),
  },
});
```

### Validation Hooks

```typescript
const postMapper = createMapper<ProtoPost, DomainPost>({
  protoSchema: ProtoPostSchema,
  fields: { createdAt: optional(timestamp) },
  beforeEncode: (domain) => {
    if (!domain.title || domain.title.length < 3) {
      throw new Error('Title must be at least 3 characters');
    }
    return domain;
  },
});
```

### Status Updates

```typescript
const sessionMapper = createMapper<ProtoSession, DomainSession>({
  protoSchema: ProtoSessionSchema,
  fields: {
    status: sessionStatusTransformer,
    expiresAt: optional(timestamp),
  },
  afterDecode: (domain) => {
    // Auto-update expired sessions
    if (domain.expiresAt && domain.expiresAt < new Date()) {
      return { ...domain, status: 'expired' };
    }
    return domain;
  },
});
```

### Batch Operations

```typescript
// Decode many
const domainUsers = userMapper.decodeMany(protoUsers);

// Encode many
const protoUsers = userMapper.encodeMany(domainUsers);
```

## Type Utilities

Extract types from transformers and mappers:

```typescript
import {
  DomainType,
  ProtoType,
  MapperDomainType,
  MapperProtoType,
} from './mapper-v2';

type MyDomain = DomainType<typeof myTransformer>;
type MyProto = ProtoType<typeof myTransformer>;
type UserDomain = MapperDomainType<typeof userMapper>;
type UserProto = MapperProtoType<typeof userMapper>;
```

## Migration from V1

### Key Differences

| V1                     | V2                      |
| ---------------------- | ----------------------- |
| `toDomain` / `toProto` | `decode` / `encode`     |
| `any` types everywhere | Strict typing           |
| Configuration objects  | Transformer composition |
| Field-level config     | Reusable transformers   |
| Basic error messages   | Contextual errors       |

### Migration Steps

1. **Replace imports**:

```typescript
// Old
import { createObjectMapper, createEnumMapper } from './mappers';

// New
import { createMapper, createAutoEnumTransformer } from './mapper-v2';
```

2. **Update enum mappers**:

```typescript
// Old
const statusMapper = createEnumMapper(ProtoEnum, { defaultValue: 'active' });

// New
const statusTransformer = createAutoEnumTransformer({
  protoEnum: ProtoEnum,
  defaultDomain: 'active',
  name: 'Status',
});
```

3. **Update object mappers**:

```typescript
// Old
const userMapper = createObjectMapper(ProtoUserSchema, {
  fieldTransforms: {
    createdAt: { timestamp: true },
    status: { enumMapper: statusMapper },
  },
});

// New
const userMapper = createMapper({
  protoSchema: ProtoUserSchema,
  fields: {
    createdAt: optional(timestamp),
    status: statusTransformer,
  },
});
```

4. **Update method calls**:

```typescript
// Old
const domain = mapper.toDomain(proto);
const proto = mapper.toProto(domain);

// New
const domain = mapper.decode(proto);
const proto = mapper.encode(domain);
```

## Best Practices

1. **Create transformers once, reuse everywhere**

```typescript
// ✅ Good: Create once at module level
export const statusTransformer = createAutoEnumTransformer({...});

// ❌ Bad: Create inside mapper
const mapper = createMapper({
  fields: {
    status: createAutoEnumTransformer({...}) // Creates new instance every time
  }
});
```

2. **Use type inference**

```typescript
// ✅ Good: Let TypeScript infer
const mapper = createMapper({...});
type User = MapperDomainType<typeof mapper>;

// ❌ Bad: Manual duplication
type User = { /* manually maintained */ };
```

3. **Prefer composition over customization**

```typescript
// ✅ Good: Compose transformers
const trimmedEmail = composeTransformers(trimTransformer, emailTransformer);

// ❌ Bad: One big custom transformer
const emailTransformer = createTransformer({
  encode: (v) => /* everything inline */
});
```

4. **Use safe methods for external data**

```typescript
// ✅ Good: Handle errors gracefully
const result = mapper.decodeSafe(untrustedProto);
if (result.success) {
  // Process result.value
}

// ❌ Bad: Throw on external data
const domain = mapper.decode(untrustedProto); // May throw
```

5. **Name your transformers for debugging**

```typescript
// ✅ Good: Named for debugging
const statusTransformer = createAutoEnumTransformer({
  protoEnum: StatusEnum,
  name: 'UserStatus', // Shows in errors
});

// ❌ Bad: Anonymous
const statusTransformer = createAutoEnumTransformer({
  protoEnum: StatusEnum,
});
```

## Benefits Over V1

1. **Type Safety**: Zero `any` types, full inference
2. **Composability**: Build complex transformations from simple ones
3. **Reusability**: Share transformers across mappers
4. **Performance**: One-time reverse mapping computation
5. **Error Quality**: Contextual errors with available values
6. **Testability**: Test transformers independently
7. **Flexibility**: Hooks for custom logic
8. **Modern**: Functional composition over configuration
9. **Maintainable**: Clear separation of concerns
10. **Safe**: Result types for error handling

## License

MIT.
