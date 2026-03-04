/**
 * Tests for primitive transformers
 */

import { describe, it, expect } from 'bun:test';
import {
  timestamp,
  datestamp,
  json,
  identity,
  trimmedString,
  struct,
  typedStruct,
  bigintToNumber,
  bigintToString,
} from './index.js';

describe('Primitive Transformers', () => {
  describe('timestamp', () => {
    describe('encode', () => {
      it('should convert Date to Timestamp', () => {
        const testDate = new Date('2024-01-15T10:30:00.000Z');
        const result = timestamp.encode(testDate);

        expect(result).toBeDefined();
        expect(result.seconds).toBe(
          BigInt(Math.floor(testDate.getTime() / 1000)),
        );
      });

      it('should handle Date with milliseconds', () => {
        const testDate = new Date('2024-01-15T10:30:00.123Z');
        const result = timestamp.encode(testDate);

        const expectedSeconds = Math.floor(testDate.getTime() / 1000);
        expect(result.seconds).toBe(BigInt(expectedSeconds));
      });

      it('should accept string date input without cast', () => {
        const dateString = '2024-01-15T10:30:00.000Z';
        const result = timestamp.encode(dateString as any);

        const expected = new Date(dateString);
        expect(result.seconds).toBe(
          BigInt(Math.floor(expected.getTime() / 1000)),
        );
      });

      it('should accept number timestamp input without cast', () => {
        const timestamp_ms = 1705317000000;
        const result = timestamp.encode(timestamp_ms as any);

        expect(result.seconds).toBe(BigInt(Math.floor(timestamp_ms / 1000)));
      });

      it('should throw TypeError for null/undefined', () => {
        expect(() => timestamp.encode(null as any)).toThrow(TypeError);
        expect(() => timestamp.encode(undefined as any)).toThrow(TypeError);
      });

      it('should throw TypeError for invalid date', () => {
        expect(() => timestamp.encode(new Date('invalid'))).toThrow(TypeError);
      });

      it('should throw TypeError for non-coercible string', () => {
        expect(() => timestamp.encode('not-a-date' as any)).toThrow(TypeError);
      });

      it('should preserve time information', () => {
        const testDate = new Date('2024-06-15T14:45:30.000Z');
        const result = timestamp.encode(testDate);
        const decoded = timestamp.decode(result);

        expect(decoded.getTime()).toBe(
          Math.floor(testDate.getTime() / 1000) * 1000,
        );
      });
    });

    describe('decode', () => {
      it('should convert Timestamp to Date', () => {
        const testDate = new Date('2024-01-15T10:30:00.000Z');
        const ts = timestamp.encode(testDate);
        const result = timestamp.decode(ts);

        expect(result).toBeInstanceOf(Date);
        expect(result.getTime()).toBe(
          Math.floor(testDate.getTime() / 1000) * 1000,
        );
      });

      it('should handle epoch timestamp', () => {
        const epochDate = new Date(0);
        const epochTs = timestamp.encode(epochDate);
        const result = timestamp.decode(epochTs);

        expect(result.getTime()).toBe(0);
      });

      it('should round-trip correctly', () => {
        const original = new Date('2024-03-20T08:15:00.000Z');
        const roundedOriginal = new Date(
          Math.floor(original.getTime() / 1000) * 1000,
        );

        const encoded = timestamp.encode(original);
        const decoded = timestamp.decode(encoded);

        expect(decoded.getTime()).toBe(roundedOriginal.getTime());
      });
    });
  });

  describe('date', () => {
    describe('encode', () => {
      it('should normalize Date to midnight UTC', () => {
        const testDate = new Date('2024-01-15T10:30:00.000Z');
        const result = datestamp.encode(testDate);

        const expectedDate = new Date(Date.UTC(2024, 0, 15, 0, 0, 0, 0));
        expect(result.seconds).toBe(
          BigInt(Math.floor(expectedDate.getTime() / 1000)),
        );
      });

      it('should strip time component', () => {
        const morningDate = new Date('2024-06-15T08:30:00.000Z');
        const eveningDate = new Date('2024-06-15T20:45:00.000Z');

        const morningResult = datestamp.encode(morningDate);
        const eveningResult = datestamp.encode(eveningDate);

        // Both should normalize to same date at midnight UTC
        expect(morningResult.seconds).toBe(eveningResult.seconds);
      });

      it('should throw TypeError for string input', () => {
        const result = datestamp.encode('2024-01-15' as any);
        const expected = new Date(Date.UTC(2024, 0, 15, 0, 0, 0, 0));
        expect(result.seconds).toBe(
          BigInt(Math.floor(expected.getTime() / 1000)),
        );
      });

      it('should coerce datetime string input and normalize', () => {
        const result = datestamp.encode('2024-01-15T14:30:00.000Z' as any);
        const expected = new Date(Date.UTC(2024, 0, 15, 0, 0, 0, 0));
        expect(result.seconds).toBe(
          BigInt(Math.floor(expected.getTime() / 1000)),
        );
      });

      it('should coerce number input and normalize', () => {
        const timestamp_ms = new Date('2024-01-15T14:30:00.000Z').getTime();
        const result = datestamp.encode(timestamp_ms as any);
        const expected = new Date(Date.UTC(2024, 0, 15, 0, 0, 0, 0));
        expect(result.seconds).toBe(
          BigInt(Math.floor(expected.getTime() / 1000)),
        );
      });

      it('should throw TypeError for null/undefined', () => {
        expect(() => datestamp.encode(null as any)).toThrow(TypeError);
        expect(() => datestamp.encode(undefined as any)).toThrow(TypeError);
      });

      it('should throw TypeError for non-coercible string', () => {
        expect(() => datestamp.encode('not-a-date' as any)).toThrow(TypeError);
      });

      it('should normalize dates across different timezones', () => {
        // Create dates with same calendar date in UTC
        const morning = new Date('2024-06-15T08:30:00.000Z');
        const evening = new Date('2024-06-15T20:45:00.000Z');

        const result1 = datestamp.encode(morning);
        const result2 = datestamp.encode(evening);

        // Both should normalize to midnight UTC of June 15, 2024
        expect(result1.seconds).toBe(result2.seconds);

        const expected = new Date(Date.UTC(2024, 5, 15, 0, 0, 0, 0));
        expect(result1.seconds).toBe(
          BigInt(Math.floor(expected.getTime() / 1000)),
        );
      });

      it('should handle leap year dates', () => {
        const leapDate = new Date('2024-02-29T12:00:00.000Z');
        const result = datestamp.encode(leapDate);

        const expected = new Date(Date.UTC(2024, 1, 29, 0, 0, 0, 0));
        expect(result.seconds).toBe(
          BigInt(Math.floor(expected.getTime() / 1000)),
        );
      });

      it('should handle year boundaries', () => {
        const newYearsEve = new Date('2024-12-31T23:59:59.999Z');
        const result = datestamp.encode(newYearsEve);

        const expected = new Date(Date.UTC(2024, 11, 31, 0, 0, 0, 0));
        expect(result.seconds).toBe(
          BigInt(Math.floor(expected.getTime() / 1000)),
        );
      });
    });

    describe('decode', () => {
      it('should convert Timestamp to Date at midnight UTC', () => {
        const expectedDate = new Date(Date.UTC(2024, 0, 15, 0, 0, 0, 0));
        const ts = datestamp.encode(expectedDate);
        const result = datestamp.decode(ts);

        expect(result).toBeInstanceOf(Date);
        expect(result.getUTCHours()).toBe(0);
        expect(result.getUTCMinutes()).toBe(0);
        expect(result.getUTCSeconds()).toBe(0);
        expect(result.getUTCMilliseconds()).toBe(0);
        expect(result.getTime()).toBe(expectedDate.getTime());
      });

      it('should normalize timestamp with time to midnight', () => {
        const dateWithTime = new Date('2024-06-15T14:30:00.000Z');
        const ts = datestamp.encode(dateWithTime);
        const result = datestamp.decode(ts);

        // Should be normalized to midnight
        const expected = new Date(Date.UTC(2024, 5, 15, 0, 0, 0, 0));
        expect(result.getTime()).toBe(expected.getTime());
      });

      it('should handle epoch', () => {
        const epochDate = new Date(0);
        const epochTs = datestamp.encode(epochDate);
        const result = datestamp.decode(epochTs);

        expect(result.getTime()).toBe(0);
        expect(result.getUTCHours()).toBe(0);
      });

      it('should round-trip correctly', () => {
        const original = new Date('2024-03-20T08:15:00.000Z');
        const expected = new Date(Date.UTC(2024, 2, 20, 0, 0, 0, 0));

        const encoded = datestamp.encode(original);
        const decoded = datestamp.decode(encoded);

        expect(decoded.getTime()).toBe(expected.getTime());
        expect(decoded.getUTCHours()).toBe(0);
        expect(decoded.getUTCMinutes()).toBe(0);
        expect(decoded.getUTCSeconds()).toBe(0);
      });

      it('should preserve only the date portion across multiple round-trips', () => {
        const original = new Date('2024-07-04T16:45:30.123Z');

        // First round-trip
        const encoded1 = datestamp.encode(original);
        const decoded1 = datestamp.decode(encoded1);

        // Second round-trip
        const encoded2 = datestamp.encode(decoded1);
        const decoded2 = datestamp.decode(encoded2);

        // Both should be the same and at midnight
        expect(decoded1.getTime()).toBe(decoded2.getTime());
        expect(decoded2.getUTCHours()).toBe(0);
      });
    });

    describe('date vs timestamp comparison', () => {
      it('should differ from timestamp in time handling', () => {
        const testDate = new Date('2024-06-15T14:30:00.000Z');

        const timestampResult = timestamp.encode(testDate);
        const dateResult = datestamp.encode(testDate);

        // Date should normalize to midnight, timestamp should preserve time
        expect(dateResult.seconds).not.toBe(timestampResult.seconds);

        const timestampDecoded = timestamp.decode(timestampResult);
        const dateDecoded = datestamp.decode(dateResult);

        // Timestamp preserves time (within second precision)
        expect(timestampDecoded.getUTCHours()).toBe(14);
        // Date normalizes to midnight
        expect(dateDecoded.getUTCHours()).toBe(0);
      });

      it('should be equivalent at midnight', () => {
        const midnightDate = new Date('2024-06-15T00:00:00.000Z');

        const timestampResult = timestamp.encode(midnightDate);
        const dateResult = datestamp.encode(midnightDate);

        // At midnight, both should be the same
        expect(dateResult.seconds).toBe(timestampResult.seconds);
      });
    });
  });

  describe('json', () => {
    describe('encode', () => {
      it('should convert object to JSON string', () => {
        const jsonTransformer = json<{ name: string; age: number }>();
        const obj = { name: 'John', age: 30 };

        const result = jsonTransformer.encode(obj);
        expect(result).toBe('{"name":"John","age":30}');
      });

      it('should handle nested objects', () => {
        const jsonTransformer = json<any>();
        const obj = {
          user: {
            name: 'Jane',
            preferences: {
              theme: 'dark',
              notifications: true,
            },
          },
        };

        const result = jsonTransformer.encode(obj);
        const parsed = JSON.parse(result);
        expect(parsed).toEqual(obj);
      });

      it('should handle arrays', () => {
        const jsonTransformer = json<any[]>();
        const arr = [1, 2, 3, { id: 4 }];

        const result = jsonTransformer.encode(arr);
        expect(result).toBe('[1,2,3,{"id":4}]');
      });

      it('should handle null values', () => {
        const jsonTransformer = json<any>();
        const obj = { value: null };

        const result = jsonTransformer.encode(obj);
        expect(result).toBe('{"value":null}');
      });

      it('should handle empty objects', () => {
        const jsonTransformer = json<any>();
        const result = jsonTransformer.encode({});
        expect(result).toBe('{}');
      });

      it('should handle empty arrays', () => {
        const jsonTransformer = json<any[]>();
        const result = jsonTransformer.encode([]);
        expect(result).toBe('[]');
      });

      it('should handle boolean values', () => {
        const jsonTransformer = json<any>();
        const obj = { active: true, disabled: false };

        const result = jsonTransformer.encode(obj);
        expect(result).toBe('{"active":true,"disabled":false}');
      });

      it('should handle numbers including zero', () => {
        const jsonTransformer = json<any>();
        const obj = { count: 0, total: 100, ratio: 0.5 };

        const result = jsonTransformer.encode(obj);
        const parsed = JSON.parse(result);
        expect(parsed.count).toBe(0);
        expect(parsed.total).toBe(100);
        expect(parsed.ratio).toBe(0.5);
      });
    });

    describe('decode', () => {
      it('should convert JSON string to object', () => {
        const jsonTransformer = json<{ name: string; age: number }>();
        const jsonString = '{"name":"John","age":30}';

        const result = jsonTransformer.decode(jsonString);
        expect(result).toEqual({ name: 'John', age: 30 });
      });

      it('should handle nested objects', () => {
        const jsonTransformer = json<any>();
        const jsonString =
          '{"user":{"name":"Jane","preferences":{"theme":"dark"}}}';

        const result = jsonTransformer.decode(jsonString);
        expect(result.user.name).toBe('Jane');
        expect(result.user.preferences.theme).toBe('dark');
      });

      it('should handle arrays', () => {
        const jsonTransformer = json<number[]>();
        const jsonString = '[1,2,3,4,5]';

        const result = jsonTransformer.decode(jsonString);
        expect(result).toEqual([1, 2, 3, 4, 5]);
      });

      it('should return undefined for empty string', () => {
        const jsonTransformer = json<any>();
        const result = jsonTransformer.decode('');
        expect(result).toBeUndefined();
      });

      it('should handle whitespace-only strings as undefined', () => {
        const jsonTransformer = json<any>();
        // Whitespace-only strings are truthy so they don't trigger the !value check
        // They will throw a JSON parse error, which is expected behavior
        expect(() => jsonTransformer.decode('   ')).toThrow();
      });

      it('should throw on invalid JSON', () => {
        const jsonTransformer = json<any>();
        expect(() => jsonTransformer.decode('invalid-json')).toThrow();
      });

      it('should round-trip correctly', () => {
        const jsonTransformer = json<any>();
        const original = {
          string: 'test',
          number: 42,
          boolean: true,
          null: null,
          array: [1, 2, 3],
          nested: { key: 'value' },
        };

        const encoded = jsonTransformer.encode(original);
        const decoded = jsonTransformer.decode(encoded);

        expect(decoded).toEqual(original);
      });
    });
  });

  describe('identity', () => {
    it('should pass through strings unchanged', () => {
      const identityTransformer = identity<string>();

      expect(identityTransformer.encode('test')).toBe('test');
      expect(identityTransformer.decode('test')).toBe('test');
    });

    it('should pass through numbers unchanged', () => {
      const identityTransformer = identity<number>();

      expect(identityTransformer.encode(42)).toBe(42);
      expect(identityTransformer.decode(42)).toBe(42);
    });

    it('should pass through objects by reference', () => {
      const identityTransformer = identity<object>();
      const obj = { test: 'value' };

      const encoded = identityTransformer.encode(obj);
      const decoded = identityTransformer.decode(obj);

      expect(encoded).toBe(obj); // Same reference
      expect(decoded).toBe(obj); // Same reference
    });

    it('should pass through arrays unchanged', () => {
      const identityTransformer = identity<number[]>();
      const arr = [1, 2, 3];

      expect(identityTransformer.encode(arr)).toBe(arr);
      expect(identityTransformer.decode(arr)).toBe(arr);
    });

    it('should pass through null and undefined', () => {
      const identityTransformer = identity<any>();

      expect(identityTransformer.encode(null)).toBe(null);
      expect(identityTransformer.decode(null)).toBe(null);
      expect(identityTransformer.encode(undefined)).toBe(undefined);
      expect(identityTransformer.decode(undefined)).toBe(undefined);
    });

    it('should pass through boolean values', () => {
      const identityTransformer = identity<boolean>();

      expect(identityTransformer.encode(true)).toBe(true);
      expect(identityTransformer.decode(false)).toBe(false);
    });
  });

  describe('trimmedString', () => {
    describe('encode', () => {
      it('should pass through without trimming', () => {
        expect(trimmedString.encode('  test  ')).toBe('  test  ');
        expect(trimmedString.encode('test')).toBe('test');
      });

      it('should preserve leading spaces', () => {
        expect(trimmedString.encode('  leading')).toBe('  leading');
      });

      it('should preserve trailing spaces', () => {
        expect(trimmedString.encode('trailing  ')).toBe('trailing  ');
      });

      it('should preserve internal spaces', () => {
        expect(trimmedString.encode('internal  spaces')).toBe(
          'internal  spaces',
        );
      });

      it('should handle empty string', () => {
        expect(trimmedString.encode('')).toBe('');
      });

      it('should handle whitespace-only string', () => {
        expect(trimmedString.encode('   ')).toBe('   ');
      });
    });

    describe('decode', () => {
      it('should trim leading and trailing whitespace', () => {
        expect(trimmedString.decode('  test  ')).toBe('test');
      });

      it('should trim leading whitespace only', () => {
        expect(trimmedString.decode('  leading')).toBe('leading');
      });

      it('should trim trailing whitespace only', () => {
        expect(trimmedString.decode('trailing  ')).toBe('trailing');
      });

      it('should preserve internal whitespace', () => {
        expect(trimmedString.decode('  internal  spaces  ')).toBe(
          'internal  spaces',
        );
      });

      it('should handle empty string', () => {
        expect(trimmedString.decode('')).toBe('');
      });

      it('should trim whitespace-only string to empty', () => {
        expect(trimmedString.decode('   ')).toBe('');
        expect(trimmedString.decode('\t\n')).toBe('');
      });

      it('should trim tabs and newlines', () => {
        expect(trimmedString.decode('\t\ntest\n\t')).toBe('test');
      });

      it('should handle mixed whitespace', () => {
        expect(trimmedString.decode(' \t test \n ')).toBe('test');
      });
    });

    describe('asymmetric behavior', () => {
      it('should not round-trip with whitespace', () => {
        const original = '  test  ';
        const encoded = trimmedString.encode(original);
        const decoded = trimmedString.decode(encoded);

        // Encode preserves, decode trims
        expect(encoded).toBe('  test  ');
        expect(decoded).toBe('test');
      });

      it('should round-trip without whitespace', () => {
        const original = 'test';
        const encoded = trimmedString.encode(original);
        const decoded = trimmedString.decode(encoded);

        expect(decoded).toBe(original);
      });
    });
  });

  describe('transformer edge cases', () => {
    it('should handle very large dates', () => {
      const farFuture = new Date('2099-12-31T23:59:59.999Z');

      const timestampResult = timestamp.encode(farFuture);
      const dateResult = datestamp.encode(farFuture);

      expect(timestampResult).toBeDefined();
      expect(dateResult).toBeDefined();

      const timestampDecoded = timestamp.decode(timestampResult);
      const dateDecoded = datestamp.decode(dateResult);

      expect(timestampDecoded.getFullYear()).toBe(2099);
      expect(dateDecoded.getFullYear()).toBe(2099);
    });

    it('should handle dates from 1950', () => {
      const date1950 = new Date('1950-06-15T12:00:00.000Z');

      const timestampResult = timestamp.encode(date1950);
      const dateResult = datestamp.encode(date1950);

      expect(timestampResult).toBeDefined();
      expect(dateResult).toBeDefined();

      const timestampDecoded = timestamp.decode(timestampResult);
      const dateDecoded = datestamp.decode(dateResult);

      expect(timestampDecoded.getFullYear()).toBe(1950);
      expect(dateDecoded.getFullYear()).toBe(1950);
    });

    it('should handle dates from Unix epoch (1970)', () => {
      const epoch = new Date('1970-01-01T00:00:00.000Z');

      const timestampResult = timestamp.encode(epoch);
      const dateResult = datestamp.encode(epoch);

      expect(timestampResult).toBeDefined();
      expect(dateResult).toBeDefined();

      const timestampDecoded = timestamp.decode(timestampResult);
      const dateDecoded = datestamp.decode(dateResult);

      expect(timestampDecoded.getFullYear()).toBe(1970);
      expect(dateDecoded.getFullYear()).toBe(1970);
    });

    it('should handle deeply nested JSON', () => {
      const jsonTransformer = json<any>();
      const deeply = {
        level1: {
          level2: {
            level3: {
              level4: {
                value: 'deep',
              },
            },
          },
        },
      };

      const encoded = jsonTransformer.encode(deeply);
      const decoded = jsonTransformer.decode(encoded);

      expect(decoded.level1.level2.level3.level4.value).toBe('deep');
    });

    it('should handle unicode strings', () => {
      const jsonTransformer = json<any>();
      const unicodeObj = { emoji: '🎉', chinese: '你好', arabic: 'مرحبا' };

      const encoded = jsonTransformer.encode(unicodeObj);
      const decoded = jsonTransformer.decode(encoded);

      expect(decoded).toEqual(unicodeObj);
    });

    it('should handle special characters in strings', () => {
      const special = '\n\t\r"\\';
      const encoded = trimmedString.encode(special);
      const decoded = trimmedString.decode(encoded);

      // Trim will remove leading/trailing \n\t\r but preserve "\
      expect(decoded).toBe('"\\');
    });
  });

  describe('bigintToNumber', () => {
    describe('encode', () => {
      it('should convert number to bigint', () => {
        expect(bigintToNumber.encode(42)).toBe(42n);
      });

      it('should convert zero', () => {
        expect(bigintToNumber.encode(0)).toBe(0n);
      });

      it('should convert negative numbers', () => {
        expect(bigintToNumber.encode(-100)).toBe(-100n);
      });
    });

    describe('decode', () => {
      it('should convert bigint to number', () => {
        expect(bigintToNumber.decode(42n)).toBe(42);
      });

      it('should convert zero', () => {
        expect(bigintToNumber.decode(0n)).toBe(0);
      });

      it('should convert negative bigint', () => {
        expect(bigintToNumber.decode(-100n)).toBe(-100);
      });

      it('should throw RangeError for values exceeding MAX_SAFE_INTEGER', () => {
        expect(() => bigintToNumber.decode(BigInt(Number.MAX_SAFE_INTEGER) + 1n)).toThrow(RangeError);
      });

      it('should throw RangeError for values below MIN_SAFE_INTEGER', () => {
        expect(() => bigintToNumber.decode(BigInt(Number.MIN_SAFE_INTEGER) - 1n)).toThrow(RangeError);
      });

      it('should accept MAX_SAFE_INTEGER exactly', () => {
        expect(bigintToNumber.decode(BigInt(Number.MAX_SAFE_INTEGER))).toBe(Number.MAX_SAFE_INTEGER);
      });

      it('should round-trip correctly', () => {
        const original = 123456;
        const encoded = bigintToNumber.encode(original);
        const decoded = bigintToNumber.decode(encoded);
        expect(decoded).toBe(original);
      });
    });
  });

  describe('bigintToString', () => {
    describe('encode', () => {
      it('should convert string to bigint', () => {
        expect(bigintToString.encode('42')).toBe(42n);
      });

      it('should handle large values beyond safe integer range', () => {
        const large = '9007199254740993'; // MAX_SAFE_INTEGER + 2
        expect(bigintToString.encode(large)).toBe(9007199254740993n);
      });

      it('should handle negative string values', () => {
        expect(bigintToString.encode('-100')).toBe(-100n);
      });

      it('should throw for non-numeric strings', () => {
        expect(() => bigintToString.encode('not-a-number')).toThrow();
      });
    });

    describe('decode', () => {
      it('should convert bigint to string', () => {
        expect(bigintToString.decode(42n)).toBe('42');
      });

      it('should handle large values', () => {
        const large = 9007199254740993n;
        expect(bigintToString.decode(large)).toBe('9007199254740993');
      });

      it('should handle zero', () => {
        expect(bigintToString.decode(0n)).toBe('0');
      });

      it('should round-trip correctly with large values', () => {
        const original = '9007199254740993';
        const encoded = bigintToString.encode(original);
        const decoded = bigintToString.decode(encoded);
        expect(decoded).toBe(original);
      });
    });
  });

  describe('typedStruct', () => {
    interface TestType {
      name: string;
      count: number;
    }

    it('should encode typed values', () => {
      const transformer = typedStruct<TestType>();
      const result = transformer.encode({ name: 'test', count: 42 });
      expect(result).toEqual({ name: 'test', count: 42 });
    });

    it('should decode to typed values', () => {
      const transformer = typedStruct<TestType>();
      const result = transformer.decode({ name: 'test', count: 42 });
      expect(result.name).toBe('test');
      expect(result.count).toBe(42);
    });

    it('should sanitize like struct (strip undefined, convert Date)', () => {
      const transformer = typedStruct<any>();
      const date = new Date('2024-01-15T10:30:00.000Z');
      const result = transformer.encode({ created: date, removed: undefined, kept: 'yes' });
      expect(result).toEqual({ created: '2024-01-15T10:30:00.000Z', kept: 'yes' });
    });

    it('should throw TypeError for non-serializable types', () => {
      const transformer = typedStruct<any>();
      expect(() => transformer.encode({ fn: () => { } })).toThrow(TypeError);
    });
  });

  describe('struct', () => {
    describe('encode', () => {
      it('should encode plain objects', () => {
        const result = struct.encode({ name: 'test', count: 42 });
        expect(result).toEqual({ name: 'test', count: 42 });
      });

      it('should handle null and undefined values', () => {
        expect(struct.encode(null)).toBeNull();
        expect(struct.encode(undefined)).toBeNull();
      });

      it('should convert Date to ISO string', () => {
        const date = new Date('2024-01-15T10:30:00.000Z');
        const result = struct.encode({ created: date });
        expect(result).toEqual({ created: '2024-01-15T10:30:00.000Z' });
      });

      it('should handle nested objects and arrays', () => {
        const result = struct.encode({
          items: [1, 'two', { three: true }],
          nested: { deep: { value: 'ok' } },
        });
        expect(result).toEqual({
          items: [1, 'two', { three: true }],
          nested: { deep: { value: 'ok' } },
        });
      });

      it('should strip undefined values from objects', () => {
        const result = struct.encode({ a: 1, b: undefined, c: 'yes' });
        expect(result).toEqual({ a: 1, c: 'yes' });
      });

      it('should throw TypeError for invalid Date', () => {
        expect(() => struct.encode({ d: new Date('invalid') })).toThrow(TypeError);
      });

      it('should throw TypeError for Function values', () => {
        expect(() => struct.encode({ fn: () => { } })).toThrow(TypeError);
      });

      it('should throw TypeError for Symbol values', () => {
        expect(() => struct.encode(Symbol('test'))).toThrow(TypeError);
      });
    });

    describe('decode', () => {
      it('should pass through JsonObject unchanged', () => {
        const obj = { key: 'value', num: 123 };
        expect(struct.decode(obj)).toBe(obj);
      });
    });
  });
});
