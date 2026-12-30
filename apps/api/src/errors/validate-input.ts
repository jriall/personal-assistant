import type { Type } from '@nestjs/common';
import { createValidationPipe } from './validation.js';

const validation = createValidationPipe();

/**
 * Applies the same checks as to the body of a request, for input that does not
 * arrive as one, such as that of a tool.
 */
export const validateInput = async <Input>(
  type: Type<Input>,
  input: object,
): Promise<Input> =>
  (await validation.transform(input, {
    type: 'body',
    metatype: type,
  })) as Input;
