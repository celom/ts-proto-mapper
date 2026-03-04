/**
 * Base error class for transformation errors
 */
export class TransformError extends Error {
  constructor(
    message: string,
    public readonly context?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'TransformError';
  }
}

/**
 * Error thrown when enum mapping fails
 */
export class EnumMappingError extends TransformError {
  constructor(
    direction: 'encode' | 'decode',
    value: unknown,
    enumName?: string,
    availableValues?: readonly unknown[],
  ) {
    const enumInfo = enumName ? ` for enum '${enumName}'` : '';
    const available = availableValues?.length
      ? ` Available values: ${availableValues.join(', ')}`
      : '';
    super(
      `Failed to ${direction} value '${String(value)}'${enumInfo}.${available}`,
      { direction, value, enumName, availableValues },
    );
    this.name = 'EnumMappingError';
  }
}
