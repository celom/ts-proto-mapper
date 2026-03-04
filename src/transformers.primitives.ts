import type { Transformer } from './types.js';
import {
  type Timestamp,
  timestampFromDate,
  timestampDate,
} from '@bufbuild/protobuf/wkt';
import type { JsonObject } from '@bufbuild/protobuf';

/**
 * Timestamp transformer with safer encoding that handles various date formats
 * Use this for timestamp with timezone columns
 */
export const timestamp: Transformer<Timestamp, Date | string | number> = {
  encode: (date) => {
    // Already a valid Date — fast path
    if (date instanceof Date && !isNaN(date.getTime())) {
      return timestampFromDate(date);
    }

    // Coerce string/number (common runtime edge cases from JSON, DB drivers, etc.)
    if (typeof date === 'string' || typeof date === 'number') {
      const coerced = new Date(date);
      if (!isNaN(coerced.getTime())) {
        return timestampFromDate(coerced);
      }
    }

    throw new TypeError(
      `timestamp.encode expected a valid Date (or coercible string/number), got: ${String(date)}`,
    );
  },
  decode: (ts: Timestamp) => timestampDate(ts),
};

/**
 * Date transformer for date-only fields (no time component)
 * Use this for date columns with mode: 'date' in Drizzle
 *
 * Handles conversion between Protobuf Timestamp and JavaScript Date objects
 * where only the date portion is significant (time is set to midnight UTC)
 */
export const datestamp: Transformer<Timestamp, Date | string | number> = {
  encode: (date) => {
    let d: Date;

    // Already a valid Date — fast path
    if (date instanceof Date && !isNaN(date.getTime())) {
      d = date;
    } else if (typeof date === 'string' || typeof date === 'number') {
      // Coerce string/number (common runtime edge cases from JSON, DB drivers, etc.)
      d = new Date(date);
      if (isNaN(d.getTime())) {
        throw new TypeError(
          `datestamp.encode expected a valid Date (or coercible string/number), got: ${String(date)}`,
        );
      }
    } else {
      throw new TypeError(
        `datestamp.encode expected a valid Date (or coercible string/number), got: ${String(date)}`,
      );
    }

    const normalized = new Date(
      Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0),
    );
    return timestampFromDate(normalized);
  },
  decode: (ts: Timestamp) => {
    const d = timestampDate(ts);
    // Normalize to midnight UTC to ensure only date portion is used
    return new Date(
      Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0),
    );
  },
};

/**
 * JSON transformer (string <-> object)
 */
export const json = <T>(): Transformer<string, T | undefined> => ({
  encode: (value: T | undefined) => (value === undefined ? '' : JSON.stringify(value)),
  decode: (value: string): T | undefined => {
    if (!value) return undefined;
    return JSON.parse(value) as T;
  },
});

/**
 * Bigint-to-number transformer for protobuf int64/uint64 fields.
 *
 * Bufbuild v2 maps int64/uint64 to `bigint`. Use this when your domain
 * model expects a regular `number` (safe-integer range only).
 *
 * Throws a RangeError if the bigint value exceeds Number.MAX_SAFE_INTEGER
 * or is below Number.MIN_SAFE_INTEGER.
 */
export const bigintToNumber: Transformer<bigint, number> = {
  encode: (value: number) => BigInt(value),
  decode: (value: bigint) => {
    if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < BigInt(Number.MIN_SAFE_INTEGER)) {
      throw new RangeError(
        `bigintToNumber.decode: value ${value} exceeds safe integer range`,
      );
    }
    return Number(value);
  },
};

/**
 * Bigint-to-string transformer for protobuf int64/uint64 fields.
 *
 * Bufbuild v2 maps int64/uint64 to `bigint`. Use this when your domain
 * model stores large integers as strings (e.g. for JSON serialization
 * or database IDs that exceed safe integer range).
 */
export const bigintToString: Transformer<bigint, string> = {
  encode: (value: string) => BigInt(value),
  decode: (value: bigint) => value.toString(),
};

/**
 * Identity transformer (no transformation)
 */
export const identity = <T>(): Transformer<T, T> => ({
  encode: (value: T) => value,
  decode: (value: T) => value,
});

/**
 * String transformer with trimming
 */
export const trimmedString: Transformer<string, string> = {
  encode: (value: string) => value,
  decode: (value: string) => value.trim(),
};

/**
 * Recursively sanitize an object for google.protobuf.Struct encoding.
 * Handles edge cases and warns about non-serializable values.
 *
 * @param obj - The object to sanitize
 * @param path - Current path for debugging (internal use)
 * @returns Sanitized object compatible with JsonObject
 */
function sanitizeForStruct(obj: unknown, path = 'root'): unknown {
  // Handle primitives and null
  if (obj === null || obj === undefined) {
    return null;
  }

  if (
    typeof obj === 'string' ||
    typeof obj === 'number' ||
    typeof obj === 'boolean'
  ) {
    return obj;
  }

  // Handle Date objects
  if (obj instanceof Date) {
    if (isNaN(obj.getTime())) {
      throw new TypeError(`Invalid Date at ${path}`);
    }
    return obj.toISOString();
  }

  // Handle arrays
  if (Array.isArray(obj)) {
    return obj.map((item, idx) => sanitizeForStruct(item, `${path}[${idx}]`));
  }

  // Handle plain objects
  if (typeof obj === 'object') {
    const sanitized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) {
      if (value !== undefined) {
        sanitized[key] = sanitizeForStruct(value, `${path}.${key}`);
      }
    }
    return sanitized;
  }

  // Throw for non-serializable types (Functions, Symbols, etc.)
  throw new TypeError(
    `Non-serializable type ${typeof obj} at ${path}`,
  );
}

/**
 * Struct transformer for google.protobuf.Struct (JsonObject).
 *
 * Recursively sanitizes objects for protobuf compatibility:
 * - Removes undefined values (protobuf cannot serialize undefined)
 * - Converts Date objects to ISO strings
 * - Handles nested objects and arrays
 * - Throws for non-serializable types (Functions, Symbols, etc.)
 *
 * Use this for fields that need arbitrary JSON-like structures.
 *
 * @example
 * ```typescript
 * import { struct, createMapper } from '@myapp/rpc';
 *
 * const sessionMapper = createMapper({
 *   fields: {
 *     metadata: struct,
 *     engineOutput: struct,
 *   },
 * });
 * ```
 */
export const struct: Transformer<JsonObject, unknown> = {
  encode: (value: unknown) => {
    return sanitizeForStruct(value) as JsonObject;
  },
  decode: (value: JsonObject) => value,
};

/**
 * Generic struct transformer for google.protobuf.Struct (JsonObject).
 *
 * Like `struct`, but typed so consumers don't need to cast.
 *
 * @example
 * ```typescript
 * interface Metadata { theme: string; version: number }
 * const metadataMapper = createMapper({
 *   fields: { metadata: typedStruct<Metadata>() },
 * });
 * ```
 */
export const typedStruct = <T>(): Transformer<JsonObject, T> => ({
  encode: (value: T) => sanitizeForStruct(value) as JsonObject,
  decode: (value: JsonObject) => value as T,
});
