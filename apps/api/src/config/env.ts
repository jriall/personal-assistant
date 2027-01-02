import 'reflect-metadata';
import { plainToInstance, Type } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  Matches,
  Max,
  Min,
  ValidateIf,
  validateSync,
} from 'class-validator';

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

  /** The API's address as the browser sees it, without a trailing slash. */
  @Matches(/^(https:\/\/|http:\/\/localhost(?=[:/]|$))[^?#]*[^?#/]$/, {
    message:
      'PUBLIC_API_URL must be an https:// or http://localhost URL without a trailing slash',
  })
  PUBLIC_API_URL: string;

  @IsNotEmpty()
  GOOGLE_CLIENT_ID: string;

  @IsNotEmpty()
  GOOGLE_CLIENT_SECRET: string;

  /** The only Google account allowed to sign in. */
  @IsEmail()
  OWNER_EMAIL: string;

  /** The Cloud Storage bucket that holds images. */
  @Matches(/^[a-z0-9][a-z0-9._-]{1,61}[a-z0-9]$/, {
    message: 'IMAGES_BUCKET must be the name of a bucket',
  })
  IMAGES_BUCKET: string;

  /** The Cloud Storage bucket that holds attachments. */
  @Matches(/^[a-z0-9][a-z0-9._-]{1,61}[a-z0-9]$/, {
    message: 'ATTACHMENTS_BUCKET must be the name of a bucket',
  })
  ATTACHMENTS_BUCKET: string;

  /** A stand-in for Cloud Storage, for both buckets, which is used without it. */
  @ValidateIf((env: Env) => !!env.IMAGES_ENDPOINT)
  @Matches(/^http:\/\/[\w.-]+:\d+$/, {
    message: 'IMAGES_ENDPOINT must look like http://<host>:<port>',
  })
  IMAGES_ENDPOINT?: string;

  /** A stand-in for Open-Meteo, which is used without it. */
  @ValidateIf((env: Env) => !!env.WEATHER_ENDPOINT)
  @Matches(/^http:\/\/[\w.-]+:\d+$/, {
    message: 'WEATHER_ENDPOINT must look like http://<host>:<port>',
  })
  WEATHER_ENDPOINT?: string;

  /** A stand-in for Planta, which is used without it. */
  @ValidateIf((env: Env) => !!env.PLANTA_ENDPOINT)
  @Matches(/^http:\/\/[\w.-]+:\d+$/, {
    message: 'PLANTA_ENDPOINT must look like http://<host>:<port>',
  })
  PLANTA_ENDPOINT?: string;

  /** A stand-in for Open Library, which is used without it. */
  @ValidateIf((env: Env) => !!env.OPEN_LIBRARY_ENDPOINT)
  @Matches(/^http:\/\/[\w.-]+:\d+$/, {
    message: 'OPEN_LIBRARY_ENDPOINT must look like http://<host>:<port>',
  })
  OPEN_LIBRARY_ENDPOINT?: string;

  /** A stand-in for the pictures of Open Library, which is used without it. */
  @ValidateIf((env: Env) => !!env.OPEN_LIBRARY_COVERS_ENDPOINT)
  @Matches(/^http:\/\/[\w.-]+:\d+$/, {
    message: 'OPEN_LIBRARY_COVERS_ENDPOINT must look like http://<host>:<port>',
  })
  OPEN_LIBRARY_COVERS_ENDPOINT?: string;

  /** Where to report errors. Nothing is reported without it. */
  @ValidateIf((env: Env) => !!env.SENTRY_DSN)
  @Matches(/^https:\/\/\w+@[\w.-]+\/\d+$/, {
    message: 'SENTRY_DSN must look like https://<key>@<host>/<project>',
  })
  SENTRY_DSN?: string;

  /** Where to send traces. Requests are not traced without it. */
  @ValidateIf((env: Env) => !!env.OTEL_EXPORTER_OTLP_ENDPOINT)
  @Matches(/^https?:\/\/[^/?#@]+$/, {
    message:
      'OTEL_EXPORTER_OTLP_ENDPOINT must be an http:// or https:// address without a path',
  })
  OTEL_EXPORTER_OTLP_ENDPOINT?: string;

  /** The project whose logs these are. Logs are plain text without it. */
  @ValidateIf((env: Env) => !!env.GOOGLE_CLOUD_PROJECT)
  @Matches(/^[a-z][a-z0-9-]+$/, {
    message: 'GOOGLE_CLOUD_PROJECT must be a project ID',
  })
  GOOGLE_CLOUD_PROJECT?: string;

  /** Whether Claude can connect. It cannot unless this is `true`. */
  @ValidateIf((env: Env) => !!env.MCP_ENABLED)
  @IsIn(['true', 'false'], { message: 'MCP_ENABLED must be true or false' })
  MCP_ENABLED?: string;

  /**
   * The only Google service account that may ask for notifications to be
   * checked. Without it, there is no endpoint for that.
   */
  @ValidateIf((env: Env) => !!env.NOTIFICATION_CHECKS_ACCOUNT)
  @Matches(/^[a-z0-9-]+@[a-z0-9-]+\.iam\.gserviceaccount\.com$/, {
    message:
      "NOTIFICATION_CHECKS_ACCOUNT must be a service account's email address",
  })
  NOTIFICATION_CHECKS_ACCOUNT?: string;

  /**
   * The Google calendars to show, with commas between them. Each must be shared
   * with the API's service account. The apps show no calendar without any.
   */
  @ValidateIf((env: Env) => !!env.CALENDAR_IDS)
  @Matches(/^[^\s@,]+@[^\s@,]+(\s*,\s*[^\s@,]+@[^\s@,]+)*$/, {
    message:
      'CALENDAR_IDS must look like email addresses with commas between them',
  })
  CALENDAR_IDS?: string;

  /** Signs in to Anthropic. There is no morning briefing or area suggestion without it. */
  @ValidateIf((env: Env) => !!env.ANTHROPIC_API_KEY)
  @Matches(/^[\w-]+$/, {
    message: 'ANTHROPIC_API_KEY must have only letters, digits, - and _',
  })
  ANTHROPIC_API_KEY?: string;

  /** Whether Claude suggests areas for new tasks. It does not unless this is `true`. */
  @ValidateIf((env: Env) => !!env.AREA_SUGGESTIONS_ENABLED)
  @IsIn(['true', 'false'], {
    message: 'AREA_SUGGESTIONS_ENABLED must be true or false',
  })
  AREA_SUGGESTIONS_ENABLED?: string;

  /** A stand-in for Anthropic, which is used without it. */
  @ValidateIf((env: Env) => !!env.ANTHROPIC_ENDPOINT)
  @Matches(/^http:\/\/[\w.-]+:\d+$/, {
    message: 'ANTHROPIC_ENDPOINT must look like http://<host>:<port>',
  })
  ANTHROPIC_ENDPOINT?: string;

  /**
   * The only Google service account that may ask for the morning briefing to be
   * written. Without it, there is no endpoint for that, and the first visit of
   * the day writes it.
   */
  @ValidateIf((env: Env) => !!env.MORNING_BRIEFING_ACCOUNT)
  @Matches(/^[a-z0-9-]+@[a-z0-9-]+\.iam\.gserviceaccount\.com$/, {
    message:
      "MORNING_BRIEFING_ACCOUNT must be a service account's email address",
  })
  MORNING_BRIEFING_ACCOUNT?: string;

  /**
   * The only Google service account that may ask for reminders to be sent.
   * Without it, there is no endpoint for that.
   */
  @ValidateIf((env: Env) => !!env.REMINDERS_ACCOUNT)
  @Matches(/^[a-z0-9-]+@[a-z0-9-]+\.iam\.gserviceaccount\.com$/, {
    message: "REMINDERS_ACCOUNT must be a service account's email address",
  })
  REMINDERS_ACCOUNT?: string;

  /**
   * The only Google service account that may ask for the covers of books to be
   * found. Without it, there is no endpoint for that.
   */
  @ValidateIf((env: Env) => !!env.BOOK_COVERS_ACCOUNT)
  @Matches(/^[a-z0-9-]+@[a-z0-9-]+\.iam\.gserviceaccount\.com$/, {
    message: "BOOK_COVERS_ACCOUNT must be a service account's email address",
  })
  BOOK_COVERS_ACCOUNT?: string;

  /** The project that push notifications go through. None are sent without it. */
  @ValidateIf((env: Env) => !!env.FIREBASE_PROJECT_ID)
  @Matches(/^[a-z][a-z0-9-]+$/, {
    message: 'FIREBASE_PROJECT_ID must be a project ID',
  })
  FIREBASE_PROJECT_ID?: string;

  /** A stand-in for Firebase Cloud Messaging, which is used without it. */
  @ValidateIf((env: Env) => !!env.FCM_ENDPOINT)
  @Matches(/^http:\/\/[\w.-]+:\d+$/, {
    message: 'FCM_ENDPOINT must look like http://<host>:<port>',
  })
  FCM_ENDPOINT?: string;
}

export function validateEnv(raw: Record<string, unknown>): Env {
  const env = plainToInstance(Env, raw, { exposeDefaultValues: true });
  const problems = validateSync(env).flatMap((error) =>
    Object.values(error.constraints ?? {}),
  );
  if (env.AREA_SUGGESTIONS_ENABLED === 'true' && !env.ANTHROPIC_API_KEY) {
    problems.push('AREA_SUGGESTIONS_ENABLED needs ANTHROPIC_API_KEY');
  }
  if (problems.length > 0) {
    // Values are left out because they can contain credentials.
    throw new Error(`Invalid environment:\n- ${problems.join('\n- ')}`);
  }
  return env;
}
