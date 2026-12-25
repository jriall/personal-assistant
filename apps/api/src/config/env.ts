import 'reflect-metadata';
import { plainToInstance, Type } from 'class-transformer';
import { IsInt, Matches, Max, Min, validateSync } from 'class-validator';

export class Env {
  @Matches(/^postgres(ql)?:\/\//, {
    message: 'DATABASE_URL must be set to a postgresql:// URL',
  })
  DATABASE_URL: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3001;
}

export function validateEnv(raw: Record<string, unknown>): Env {
  const env = plainToInstance(Env, raw, { exposeDefaultValues: true });
  const problems = validateSync(env).flatMap((error) =>
    Object.values(error.constraints ?? {}),
  );
  if (problems.length > 0) {
    // Values are left out because they can contain credentials.
    throw new Error(`Invalid environment:\n- ${problems.join('\n- ')}`);
  }
  return env;
}
