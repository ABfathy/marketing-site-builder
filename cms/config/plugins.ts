import type { Core } from '@strapi/strapi';

const allowedMediaTypes = [
  'image/*',
  'video/*',
  'audio/*',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.*',
  'text/plain',
  'text/csv',
];

const deniedExecutableTypes = [
  'application/vnd.microsoft.portable-executable',
  'application/x-msdownload',
  'application/x-msdos-program',
  'application/x-executable',
  'application/x-dosexec',
  'application/x-sh',
  'text/x-shellscript',
  'application/x-mach-binary',
];

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Plugin => ({
  'users-permissions': {
    config: {
      ratelimit: {
        enabled: env.bool('AUTH_RATE_LIMIT_ENABLED', true),
      },
      // Keep legacy JWT issuance aligned with the refresh-mode access token.
      // SessionManager uses sessions.accessTokenLifespan when refresh mode is active.
      jwt: {
        expiresIn: env('JWT_EXPIRES_IN', '10m'),
      },
      jwtManagement: 'refresh',
      sessions: {
        // Keep the access token short-lived. The host refreshes it only while
        // the same refresh-token family is still inside these two windows.
        accessTokenLifespan: env.int('AUTH_ACCESS_TOKEN_LIFESPAN', 10 * 60),
        maxRefreshTokenLifespan: env.int('AUTH_MAX_REFRESH_TOKEN_LIFESPAN', 30 * 24 * 60 * 60),
        idleRefreshTokenLifespan: env.int('AUTH_IDLE_REFRESH_TOKEN_LIFESPAN', 14 * 24 * 60 * 60),
        maxSessionLifespan: env.int('AUTH_MAX_SESSION_LIFESPAN', 24 * 60 * 60),
        idleSessionLifespan: env.int('AUTH_IDLE_SESSION_LIFESPAN', 2 * 60 * 60),
        httpOnly: true,
      },
    },
  },
  upload: {
    config: {
      security: {
        allowedTypes: allowedMediaTypes,
        deniedTypes: deniedExecutableTypes,
      },
    },
  },
});

export default config;
