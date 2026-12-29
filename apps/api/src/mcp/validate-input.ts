import type { Type } from '@nestjs/common';
import { createValidationPipe } from '../errors/validation.js';

const validation = createValidationPipe();

/** Applies the same checks to a tool's input as to the body of a request. */
export const validateInput = async <Input>(
  type: Type<Input>,
  input: object,
): Promise<Input> =>
  (await validation.transform(input, {
    type: 'body',
    metatype: type,
  })) as Input;
