/**
 * Tests for proto mapper utilities
 */

import { describe, it, expect } from 'bun:test';
import { create } from '@bufbuild/protobuf';
import {
  createTransformer,
  createSafeTransformer,
  createEnumTransformer,
  createAutoEnumTransformer,
  createMapper,
  composeTransformers,
  optional,
  array,
  nullable,
  record,
  timestamp,
  json,
  identity,
  trimmedString,
  withValidation,
  withLogging,
  toTransformer,
  TransformError,
  EnumMappingError,
} from './index.js';
import {
  type Profile as ProtoProfile,
  ProfileSchema,
  ProtoConsentType,
  ProtoUserRole,
} from './test-fixtures.js';

export const USER_ROLES = ['student', 'parent', 'teacher'] as const;
export type UserRole = (typeof USER_ROLES)[number];

describe('Transformer Builders', () => {
  describe('createTransformer', () => {
    it('should create a basic bidirectional transformer', () => {
      const transformer = createTransformer<number, string>({
        encode: (str) => Number(str),
        decode: (num) => String(num),
      });

      expect(transformer.encode('42')).toBe(42);
      expect(transformer.decode(42)).toBe('42');
    });
  });

  describe('createSafeTransformer', () => {
    it('should return success result on valid transformation', () => {
      const transformer = createSafeTransformer<number, string>({
        encode: (str) => Number(str),
        decode: (num) => String(num),
      });

      const encodeResult = transformer.encode('42');
      expect(encodeResult.success).toBe(true);
      if (encodeResult.success) {
        expect(encodeResult.value).toBe(42);
      }

      const decodeResult = transformer.decode(42);
      expect(decodeResult.success).toBe(true);
      if (decodeResult.success) {
        expect(decodeResult.value).toBe('42');
      }
    });

    it('should return error result on failed transformation', () => {
      const transformer = createSafeTransformer<number, string>({
        encode: (str) => {
          if (str === 'invalid') throw new Error('Invalid value');
          return Number(str);
        },
        decode: (num) => String(num),
      });

      const result = transformer.encode('invalid');
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.message).toBe('Invalid value');
      }
    });
  });
});

describe('Enum Transformers', () => {
  describe('createEnumTransformer', () => {
    enum TestProtoEnum {
      UNSPECIFIED = 0,
      FIRST = 1,
      SECOND = 2,
      THIRD = 3,
    }

    type TestDomainEnum = 'first' | 'second' | 'third';

    it('should transform enum values bidirectionally', () => {
      const mapping = new Map<TestProtoEnum, TestDomainEnum>([
        [TestProtoEnum.FIRST, 'first'],
        [TestProtoEnum.SECOND, 'second'],
        [TestProtoEnum.THIRD, 'third'],
      ]);

      const transformer = createEnumTransformer({
        mapping,
        protoDefault: TestProtoEnum.UNSPECIFIED,
        domainDefault: 'first',
        name: 'TestEnum',
      });

      expect(transformer.decode(TestProtoEnum.FIRST)).toBe('first');
      expect(transformer.decode(TestProtoEnum.SECOND)).toBe('second');
      expect(transformer.decode(TestProtoEnum.THIRD)).toBe('third');

      expect(transformer.encode('first')).toBe(TestProtoEnum.FIRST);
      expect(transformer.encode('second')).toBe(TestProtoEnum.SECOND);
      expect(transformer.encode('third')).toBe(TestProtoEnum.THIRD);
    });

    it('should use default values for unmapped enum values', () => {
      const mapping = new Map<TestProtoEnum, TestDomainEnum>([
        [TestProtoEnum.FIRST, 'first'],
      ]);

      const transformer = createEnumTransformer({
        mapping,
        protoDefault: TestProtoEnum.UNSPECIFIED,
        domainDefault: 'first',
      });

      expect(transformer.decode(TestProtoEnum.UNSPECIFIED)).toBe('first');
      expect(transformer.decode(99 as TestProtoEnum)).toBe('first');
      expect(transformer.encode('second' as TestDomainEnum)).toBe(
        TestProtoEnum.UNSPECIFIED,
      );
    });

    it('should throw EnumMappingError for unmapped values without defaults', () => {
      const mapping = new Map<TestProtoEnum, TestDomainEnum>([
        [TestProtoEnum.FIRST, 'first'],
      ]);

      const transformer = createEnumTransformer({ mapping, name: 'TestEnum' });

      expect(() => transformer.decode(TestProtoEnum.SECOND)).toThrow(
        EnumMappingError,
      );
      expect(() => transformer.encode('second' as TestDomainEnum)).toThrow(
        EnumMappingError,
      );
    });
  });

  describe('createAutoEnumTransformer', () => {
    it('should auto-map ProtoUserRole enum', () => {
      const transformer = createAutoEnumTransformer<UserRole>(ProtoUserRole, {
        defaultDomain: 'student',
        name: 'UserRole',
      });

      expect(transformer.decode(ProtoUserRole.STUDENT)).toBe('student');
      expect(transformer.decode(ProtoUserRole.PARENT)).toBe('parent');
      expect(transformer.decode(ProtoUserRole.TEACHER)).toBe('teacher');
      expect(transformer.decode(ProtoUserRole.UNSPECIFIED)).toBe('student');

      expect(transformer.encode('student')).toBe(ProtoUserRole.STUDENT);
      expect(transformer.encode('parent')).toBe(ProtoUserRole.PARENT);
      expect(transformer.encode('teacher')).toBe(ProtoUserRole.TEACHER);
    });

    it('should auto-map ProtoConsentType enum with underscores', () => {
      type ConsentType =
        | 'academic_sharing'
        | 'data_processing'
        | 'marketing'
        | 'parent_child'
        | 'research'
        | 'third_party';

      const transformer = createAutoEnumTransformer<ConsentType>(
        ProtoConsentType,
        {
          defaultDomain: 'academic_sharing',
          name: 'ConsentType',
        },
      );

      expect(transformer.decode(ProtoConsentType.ACADEMIC_SHARING)).toBe(
        'academic_sharing',
      );
      expect(transformer.decode(ProtoConsentType.DATA_PROCESSING)).toBe(
        'data_processing',
      );
      expect(transformer.decode(ProtoConsentType.MARKETING)).toBe('marketing');
      expect(transformer.decode(ProtoConsentType.PARENT_CHILD)).toBe(
        'parent_child',
      );
      expect(transformer.decode(ProtoConsentType.RESEARCH)).toBe('research');
      expect(transformer.decode(ProtoConsentType.THIRD_PARTY)).toBe(
        'third_party',
      );
      expect(transformer.decode(ProtoConsentType.UNSPECIFIED)).toBe(
        'academic_sharing',
      );

      expect(transformer.encode('academic_sharing')).toBe(
        ProtoConsentType.ACADEMIC_SHARING,
      );
      expect(transformer.encode('data_processing')).toBe(
        ProtoConsentType.DATA_PROCESSING,
      );
      expect(transformer.encode('marketing')).toBe(ProtoConsentType.MARKETING);
      expect(transformer.encode('parent_child')).toBe(
        ProtoConsentType.PARENT_CHILD,
      );
      expect(transformer.encode('research')).toBe(ProtoConsentType.RESEARCH);
      expect(transformer.encode('third_party')).toBe(
        ProtoConsentType.THIRD_PARTY,
      );
    });

    it('should support custom transform function', () => {
      type CustomRole = 'STUDENT_ROLE' | 'PARENT_ROLE' | 'TEACHER_ROLE';

      const transformer = createAutoEnumTransformer<CustomRole>(ProtoUserRole, {
        transform: (key) => `${key}_ROLE` as CustomRole,
        defaultDomain: 'STUDENT_ROLE',
      });

      expect(transformer.decode(ProtoUserRole.STUDENT)).toBe('STUDENT_ROLE');
      expect(transformer.decode(ProtoUserRole.PARENT)).toBe('PARENT_ROLE');
      expect(transformer.decode(ProtoUserRole.TEACHER)).toBe('TEACHER_ROLE');
    });
  });
});

describe('Transformer Combinators', () => {
  describe('composeTransformers', () => {
    it('should compose two transformers', () => {
      // first: string <-> number
      const first = createTransformer<string, number>({
        encode: (num) => String(num),
        decode: (str) => Number(str),
      });

      // second: number <-> boolean
      const second = createTransformer<number, boolean>({
        encode: (bool) => (bool ? 1 : 0),
        decode: (num) => num > 0,
      });

      // composed: string <-> boolean
      const composed = composeTransformers(first, second);

      // Decode: string -> number -> boolean
      expect(composed.decode('5')).toBe(true);
      expect(composed.decode('0')).toBe(false);

      // Encode: boolean -> number -> string
      expect(composed.encode(true)).toBe('1');
      expect(composed.encode(false)).toBe('0');
    });
  });

  describe('optional', () => {
    it('should handle undefined values', () => {
      const base = createTransformer<number, string>({
        encode: (str) => Number(str),
        decode: (num) => String(num),
      });

      const optionalTransformer = optional(base);

      expect(optionalTransformer.encode('42')).toBe(42);
      expect(optionalTransformer.encode(undefined)).toBeUndefined();

      expect(optionalTransformer.decode(42)).toBe('42');
      expect(optionalTransformer.decode(undefined)).toBeUndefined();
    });
  });

  describe('array', () => {
    it('should transform arrays', () => {
      const base = createTransformer<number, string>({
        encode: (str) => Number(str),
        decode: (num) => String(num),
      });

      const arrayTransformer = array(base);

      expect(arrayTransformer.encode(['1', '2', '3'])).toEqual([1, 2, 3]);
      expect(arrayTransformer.decode([1, 2, 3])).toEqual(['1', '2', '3']);
    });
  });

  describe('nullable', () => {
    it('should handle null and undefined values', () => {
      const base = createTransformer<number, string>({
        encode: (str) => Number(str),
        decode: (num) => String(num),
      });

      const nullableTransformer = nullable(base);

      expect(nullableTransformer.encode('42')).toBe(42);
      expect(nullableTransformer.encode(null)).toBeUndefined();
      expect(nullableTransformer.encode(undefined)).toBeUndefined();

      expect(nullableTransformer.decode(42)).toBe('42');
      expect(nullableTransformer.decode(null)).toBeNull();
      expect(nullableTransformer.decode(undefined)).toBeNull();
    });
  });

  describe('nullable + array composition', () => {
    const base = createTransformer<number, string>({
      encode: (str) => Number(str),
      decode: (num) => String(num),
    });

    it('nullable(array(transformer)) should handle null wrapping an array', () => {
      const t = nullable(array(base));

      expect(t.encode(['1', '2'])).toEqual([1, 2]);
      expect(t.encode(null)).toBeUndefined();
      expect(t.encode(undefined)).toBeUndefined();

      expect(t.decode([1, 2])).toEqual(['1', '2']);
      expect(t.decode(null)).toBeNull();
      expect(t.decode(undefined)).toBeNull();
    });

    it('array(nullable(transformer)) should handle arrays with nullable elements', () => {
      const t = array(nullable(base));

      expect(t.encode(['1', null, '3', undefined])).toEqual([
        1,
        undefined,
        3,
        undefined,
      ]);
      expect(t.decode([1, null, 3, undefined])).toEqual([
        '1',
        null,
        '3',
        null,
      ]);
    });
  });

  describe('record', () => {
    it('should transform record values', () => {
      const base = createTransformer<number, string>({
        encode: (str) => Number(str),
        decode: (num) => String(num),
      });

      const t = record(base);

      expect(t.encode({ a: '1', b: '2' })).toEqual({ a: 1, b: 2 });
      expect(t.decode({ a: 1, b: 2 })).toEqual({ a: '1', b: '2' });
    });

    it('should handle empty records', () => {
      const t = record(identity<string>());
      expect(t.encode({})).toEqual({});
      expect(t.decode({})).toEqual({});
    });
  });
});

describe('Built-in Transformers', () => {
  describe('timestamp', () => {
    it('should convert between Date and Timestamp', () => {
      const date = new Date('2024-01-01T00:00:00.000Z');
      const ts = timestamp.encode(date);
      const convertedBack = timestamp.decode(ts);

      expect(convertedBack.getTime()).toBe(date.getTime());
    });
  });

  describe('json', () => {
    it('should convert between object and JSON string', () => {
      const jsonTransformer = json<{ name: string; age: number }>();
      const obj = { name: 'John', age: 30 };

      const jsonString = jsonTransformer.encode(obj);
      expect(jsonString).toBe('{"name":"John","age":30}');

      const decoded = jsonTransformer.decode(jsonString);
      expect(decoded).toEqual(obj);
    });

    it('should handle empty strings', () => {
      const jsonTransformer = json<any>();
      expect(jsonTransformer.decode('')).toBeUndefined();
    });
  });

  describe('identity', () => {
    it('should pass through values unchanged', () => {
      const identityTransformer = identity<string>();

      expect(identityTransformer.encode('test')).toBe('test');
      expect(identityTransformer.decode('test')).toBe('test');
    });
  });

  describe('trimmedString', () => {
    it('should trim strings on decode', () => {
      expect(trimmedString.encode('  test  ')).toBe('  test  ');
      expect(trimmedString.decode('  test  ')).toBe('test');
    });
  });
});

describe('Object Mapper', () => {
  describe('createMapper', () => {
    interface DomainProfile {
      accountId: string;
      firstName: string;
      lastName: string;
      role: UserRole;
      dateOfBirth: Date;
      createdAt: Date;
      updatedAt: Date;
      metadata?: { [key: string]: any };
    }

    const userRoleTransformer = createAutoEnumTransformer<UserRole>(
      ProtoUserRole,
      {
        defaultDomain: 'student',
      },
    );

    const mapper = createMapper<ProtoProfile, DomainProfile>(ProfileSchema, {
      fields: {
        role: userRoleTransformer,
        dateOfBirth: timestamp,
        createdAt: timestamp,
        updatedAt: timestamp,
        metadata: json(),
      },
    });

    it('should decode proto to domain', () => {
      const now = new Date();
      const birthDate = new Date('1990-01-01');

      // Round to seconds for proto precision
      const nowRounded = new Date(Math.floor(now.getTime() / 1000) * 1000);
      const birthDateRounded = new Date(
        Math.floor(birthDate.getTime() / 1000) * 1000,
      );

      const proto = create(ProfileSchema, {
        accountId: 'test-account',
        firstName: 'John',
        lastName: 'Doe',
        role: ProtoUserRole.STUDENT,
        dateOfBirth: {
          seconds: BigInt(Math.floor(birthDate.getTime() / 1000)),
          nanos: 0,
        },
        createdAt: {
          seconds: BigInt(Math.floor(now.getTime() / 1000)),
          nanos: 0,
        },
        updatedAt: {
          seconds: BigInt(Math.floor(now.getTime() / 1000)),
          nanos: 0,
        },
        metadata: '{"extra":"data"}',
      });

      const result = mapper.decode(proto);

      expect(result.accountId).toBe('test-account');
      expect(result.firstName).toBe('John');
      expect(result.lastName).toBe('Doe');
      expect(result.role).toBe('student');
      expect(result.dateOfBirth).toEqual(birthDateRounded);
      expect(result.createdAt).toEqual(nowRounded);
      expect(result.updatedAt).toEqual(nowRounded);
      expect(result.metadata).toEqual({ extra: 'data' });
    });

    it('should encode domain to proto', () => {
      const now = new Date();
      const birthDate = new Date('1990-01-01');

      const domain: DomainProfile = {
        accountId: 'test-account',
        firstName: 'Jane',
        lastName: 'Smith',
        role: 'teacher',
        dateOfBirth: birthDate,
        createdAt: now,
        updatedAt: now,
        metadata: { customField: 'value' },
      };

      const result = mapper.encode(domain);

      expect(result.accountId).toBe('test-account');
      expect(result.firstName).toBe('Jane');
      expect(result.lastName).toBe('Smith');
      expect(result.role).toBe(ProtoUserRole.TEACHER);
      expect(result.dateOfBirth?.seconds).toBe(
        BigInt(Math.floor(birthDate.getTime() / 1000)),
      );
      expect(result.createdAt?.seconds).toBe(
        BigInt(Math.floor(now.getTime() / 1000)),
      );
      expect(result.updatedAt?.seconds).toBe(
        BigInt(Math.floor(now.getTime() / 1000)),
      );
      expect(result.metadata).toBe('{"customField":"value"}');
    });

    it('should handle round-trip conversion', () => {
      const original: DomainProfile = {
        accountId: 'account-123',
        firstName: 'Round',
        lastName: 'Trip',
        role: 'parent',
        dateOfBirth: new Date(
          Math.floor(new Date('1985-06-15').getTime() / 1000) * 1000,
        ),
        createdAt: new Date(
          Math.floor(new Date('2023-01-01').getTime() / 1000) * 1000,
        ),
        updatedAt: new Date(
          Math.floor(new Date('2023-12-31').getTime() / 1000) * 1000,
        ),
        metadata: { test: true, count: 42 },
      };

      const proto = mapper.encode(original);
      const restored = mapper.decode(proto);

      expect(restored).toEqual(original);
    });

    it('should handle encodeMany and decodeMany', () => {
      const domains: DomainProfile[] = [
        {
          accountId: 'account-1',
          firstName: 'User',
          lastName: 'One',
          role: 'student',
          dateOfBirth: new Date('2000-01-01'),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          accountId: 'account-2',
          firstName: 'User',
          lastName: 'Two',
          role: 'teacher',
          dateOfBirth: new Date('1990-01-01'),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      const protos = mapper.encodeMany(domains);
      expect(protos).toHaveLength(2);
      expect(protos[0]!.accountId).toBe('account-1');
      expect(protos[1]!.accountId).toBe('account-2');

      const decoded = mapper.decodeMany(protos);
      expect(decoded).toHaveLength(2);
      expect(decoded[0]!.accountId).toBe('account-1');
      expect(decoded[1]!.accountId).toBe('account-2');
    });

    it('should handle safe encode/decode', () => {
      const domain: DomainProfile = {
        accountId: 'account-safe',
        firstName: 'Safe',
        lastName: 'Test',
        role: 'student',
        dateOfBirth: new Date('1995-01-01'),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const encodeResult = mapper.encodeSafe(domain);
      expect(encodeResult.success).toBe(true);
      if (encodeResult.success) {
        expect(encodeResult.value.accountId).toBe('account-safe');

        const decodeResult = mapper.decodeSafe(encodeResult.value);
        expect(decodeResult.success).toBe(true);
        if (decodeResult.success) {
          expect(decodeResult.value.accountId).toBe('account-safe');
        }
      }
    });
  });

  describe('mapper lifecycle hooks', () => {
    it('should call beforeEncode and afterEncode hooks', () => {
      interface SimpleDomain {
        firstName: string;
        lastName: string;
      }

      const mapper = createMapper<ProtoProfile, SimpleDomain>(ProfileSchema, {
        beforeEncode: (domain) => ({
          ...domain,
          firstName: domain.firstName.trim(),
        }),
        afterEncode: (proto) => ({
          ...proto,
          firstName: proto.firstName.toUpperCase(),
        }),
      });

      const result = mapper.encode({
        firstName: '  john  ',
        lastName: 'doe',
      } as any);
      expect(result.firstName).toBe('JOHN');
      expect(result.lastName).toBe('doe');
    });

    it('should call beforeDecode and afterDecode hooks', () => {
      interface SimpleDomain {
        firstName: string;
        lastName: string;
      }

      const mapper = createMapper<ProtoProfile, SimpleDomain>(ProfileSchema, {
        beforeDecode: (proto) => ({
          ...proto,
          firstName: proto.firstName.toLowerCase(),
        }),
        afterDecode: (domain) => ({
          ...domain,
          firstName: domain.firstName.trim(),
        }),
      });

      const proto = create(ProfileSchema, {
        firstName: '  JOHN  ',
        lastName: 'DOE',
      } as any);
      const result = mapper.decode(proto);
      expect(result.firstName).toBe('john');
      expect(result.lastName).toBe('DOE');
    });
  });
});

describe('toTransformer', () => {
  it('should convert a mapper to a transformer', () => {
    interface SimpleDomain {
      firstName: string;
      lastName: string;
    }

    const innerMapper = createMapper<ProtoProfile, SimpleDomain>(
      ProfileSchema,
      {
        fields: {
          firstName: trimmedString,
        },
      },
    );

    const transformer = toTransformer(innerMapper);

    const domain: SimpleDomain = { firstName: '  John  ', lastName: 'Doe' };
    const proto = transformer.encode(domain);
    expect(proto.firstName).toBe('  John  '); // encode passes through
    expect(proto.lastName).toBe('Doe');

    const decoded = transformer.decode(proto);
    expect(decoded.firstName).toBe('John'); // decode trims
    expect(decoded.lastName).toBe('Doe');
  });
});

describe('withLogging (custom logger)', () => {
  it('should use custom logger instead of console', () => {
    const logs: string[] = [];
    const customLogger = {
      log: (message: string, ..._args: unknown[]) => logs.push(message),
    };

    const base = createTransformer<number, string>({
      encode: (str) => Number(str),
      decode: (num) => String(num),
    });

    const logged = withLogging(base, 'Test', customLogger);

    logged.encode('42');
    expect(logs).toEqual(['[Test] Encoding:', '[Test] Encoded:']);

    logs.length = 0;
    logged.decode(42);
    expect(logs).toEqual(['[Test] Decoding:', '[Test] Decoded:']);
  });
});

describe('Validation Helpers', () => {
  describe('withValidation', () => {
    it('should validate on encode', () => {
      const base = createTransformer<number, string>({
        encode: (str) => Number(str),
        decode: (num) => String(num),
      });

      const validated = withValidation(base, {
        encode: (value) => {
          if (value === 'invalid') throw new Error('Invalid value');
        },
      });

      expect(validated.encode('42')).toBe(42);
      expect(() => validated.encode('invalid')).toThrow('Invalid value');
    });

    it('should validate on decode', () => {
      const base = createTransformer<number, string>({
        encode: (str) => Number(str),
        decode: (num) => String(num),
      });

      const validated = withValidation(base, {
        decode: (value) => {
          if (value < 0) throw new Error('Negative value');
        },
      });

      expect(validated.decode(42)).toBe('42');
      expect(() => validated.decode(-1)).toThrow('Negative value');
    });
  });
});

describe('Error Types', () => {
  describe('TransformError', () => {
    it('should create error with context', () => {
      const error = new TransformError('Test error', {
        field: 'testField',
        value: 123,
      });

      expect(error.name).toBe('TransformError');
      expect(error.message).toBe('Test error');
      expect(error.context).toEqual({ field: 'testField', value: 123 });
    });
  });

  describe('EnumMappingError', () => {
    it('should create enum mapping error with details', () => {
      const error = new EnumMappingError('encode', 'invalid', 'TestEnum', [
        'value1',
        'value2',
      ]);

      expect(error.name).toBe('EnumMappingError');
      expect(error.message).toContain('encode');
      expect(error.message).toContain('invalid');
      expect(error.message).toContain('TestEnum');
      expect(error.context).toEqual({
        direction: 'encode',
        value: 'invalid',
        enumName: 'TestEnum',
        availableValues: ['value1', 'value2'],
      });
    });
  });
});
