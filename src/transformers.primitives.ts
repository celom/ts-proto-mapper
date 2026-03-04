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
export const timestamp: Transformer<Timestamp, Date> = {
  encode: (date: Date) => {
    // Handle null/undefined (shouldn't reach here if using nullable wrapper, but defensive)
    if (date === null || date === undefined) {
      return timestampFromDate(new Date(0)); // Unix epoch
    }

    // Handle proper Date objects
    if (date instanceof Date) {
      return timestampFromDate(date);
    }

    // If it's a string or number, convert to Date first
    if (typeof date === 'string' || typeof date === 'number') {
      return timestampFromDate(new Date(date));
    }

    // Handle objects that might have date-like properties
    if (typeof date === 'object' && date !== null) {
      // Try to convert to Date
      try {
        const d = new Date(date as any);
        if (!isNaN(d.getTime())) {
          return timestampFromDate(d);
        }
      } catch (e) {
        // Ignore conversion errors
      }
    }

    // Fallback to Unix epoch for invalid values
    console.warn('Invalid date value passed to timestamp transformer:', date);
    return timestampFromDate(new Date(0));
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
export const datestamp: Transformer<Timestamp, Date> = {
  encode: (date: Date) => {
    // Handle null/undefined
    if (date === null || date === undefined) {
      return timestampFromDate(new Date(0));
    }

    // Handle proper Date objects - normalize to midnight UTC
    if (date instanceof Date) {
      const normalized = new Date(
        Date.UTC(
          date.getFullYear(),
          date.getMonth(),
          date.getDate(),
          0,
          0,
          0,
          0,
        ),
      );
      return timestampFromDate(normalized);
    }

    // If it's a string or number, convert to Date first, then normalize
    if (typeof date === 'string' || typeof date === 'number') {
      const d = new Date(date);
      const normalized = new Date(
        Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0),
      );
      return timestampFromDate(normalized);
    }

    // Handle objects that might have date-like properties
    if (typeof date === 'object' && date !== null) {
      try {
        const d = new Date(date as any);
        if (!isNaN(d.getTime())) {
          const normalized = new Date(
            Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0),
          );
          return timestampFromDate(normalized);
        }
      } catch (e) {
        // Ignore conversion errors
      }
    }

    // Fallback to Unix epoch
    console.warn('Invalid date value passed to date transformer:', date);
    return timestampFromDate(new Date(0));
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
export const json = <T>(): Transformer<string, T> => ({
  encode: (value: T) => JSON.stringify(value),
  decode: (value: string) => {
    if (!value) return undefined as T;
    return JSON.parse(value) as T;
  },
});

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
      console.warn(`Invalid Date at ${path}, using null`);
      return null;
    }
    return obj.toISOString();
  }

  // Handle arrays
  if (Array.isArray(obj)) {
    return obj.map((item, idx) => sanitizeForStruct(item, `${path}[${idx}]`));
  }

  // Handle plain objects
  if (typeof obj === 'object') {
    try {
      const sanitized: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(obj)) {
        if (value !== undefined) {
          sanitized[key] = sanitizeForStruct(value, `${path}.${key}`);
        }
      }
      return sanitized;
    } catch (error) {
      console.warn(`Error sanitizing object at ${path}:`, error);
      return null;
    }
  }

  // Warn about non-serializable types (Functions, Symbols, etc.)
  console.warn(
    `Non-serializable type ${typeof obj} at ${path}, using null`,
  );
  return null;
}

/**
 * Struct transformer for google.protobuf.Struct (JsonObject).
 *
 * Recursively sanitizes objects for protobuf compatibility:
 * - Removes undefined values (protobuf cannot serialize undefined)
 * - Converts Date objects to ISO strings
 * - Handles nested objects and arrays
 * - Warns about non-serializable types (Functions, Symbols, etc.)
 * - Returns null for invalid values with console warnings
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
    try {
      return sanitizeForStruct(value) as JsonObject;
    } catch (error) {
      console.warn('Struct encoding failed, returning empty object:', error);
      return {} as JsonObject;
    }
  },
  decode: (value: JsonObject) => value,
};
