import { ValidationError } from "./errors.ts";

export function required(value: unknown, field: string): void {
  if (value === undefined || value === null || value === "") {
    throw new ValidationError(`${field} is required`, { field });
  }
}

export function maxLength(value: string, max: number, field: string): void {
  if (value && value.length > max) {
    throw new ValidationError(`${field} must be at most ${max} characters`, {
      field,
      max,
    });
  }
}

export function isEmail(value: string, field: string): void {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (value && !re.test(value)) {
    throw new ValidationError(`${field} must be a valid email`, { field });
  }
}

export function oneOf(
  value: string,
  allowed: string[],
  field: string,
): void {
  if (value && !allowed.includes(value)) {
    throw new ValidationError(
      `${field} must be one of: ${allowed.join(", ")}`,
      { field, allowed },
    );
  }
}
