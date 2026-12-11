import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { expo } from '@better-auth/expo';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { MailerService } from '../../common/mailer.service';

@Injectable()
export class AuthService {
  readonly auth: ReturnType<typeof betterAuth>;

  private readonly logger = new Logger(AuthService.name);

  constructor(
    config: ConfigService,
    prisma: PrismaService,
    private readonly mailer: MailerService,
  ) {
    const secret = config.get<string>('BETTER_AUTH_SECRET');
    if (!secret || secret.length < 32) {
      throw new Error('BETTER_AUTH_SECRET debe existir y tener al menos 32 caracteres.');
    }

    const baseURL = config.get<string>('BETTER_AUTH_URL') ?? 'http://localhost:3001';
    const trustedOrigins = [
      ...(config.get<string>('CORS_ORIGIN') ?? 'http://localhost:5173')
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
      // Esquema propio de la app móvil (Expo). El plugin de Expo añade
      // `exp://` automáticamente en desarrollo.
      'soga://',
    ];

    // Better Auth se conecta al esquema de Prisma en español: las opciones `fields`
    // mapean los nombres internos en inglés (userId, expiresAt, email…) a las
    // columnas del modelo (`usuarioId`, `expiraEn`, `correo`…).
    this.auth = betterAuth({
      appName: 'SoGa',      baseURL,
      basePath: '/api/auth',
      secret,
      trustedOrigins,
      plugins: [expo()],
      advanced: {
        ipAddress: {
          ipAddressHeaders: ['x-forwarded-for'],
        },
      },
      database: prismaAdapter(prisma, { provider: 'mysql' }),
      emailAndPassword: {
        enabled: true,
        disableSignUp: true,
        minPasswordLength: 10,
        maxPasswordLength: 128,
        resetPasswordTokenExpiresIn: 60 * 60,
        sendResetPassword: async ({ user, token }) => {
          const webUrl = (
            config.get<string>('WEB_URL') ??
            config.get<string>('CORS_ORIGIN') ??
            'http://localhost:3001'
          )
            .split(',')[0]
            .trim()
            .replace(/\/$/, '');
          const enlace = `${webUrl}/restablecer?token=${encodeURIComponent(token)}`;

          await this.mailer.enviar({
            to: user.email,
            subject: 'Restablece tu contraseña de SoGa',
            text: [
              `Hola ${user.name ?? ''},`,
              '',
              'Recibimos una solicitud para restablecer tu contraseña.',
              'El enlace es válido por 1 hora:',
              enlace,
              '',
              'Si no fuiste tú, ignora este mensaje.',
            ].join('\n'),
            html: `<p>Hola ${user.name ?? ''},</p><p>Recibimos una solicitud para restablecer tu contraseña. El enlace es válido por 1 hora:</p><p><a href="${enlace}">Restablecer contraseña</a></p><p>Si no fuiste tú, ignora este mensaje.</p>`,
          });
        },
      },
      session: {
        modelName: 'sesion',
        expiresIn: 60 * 60 * 8,
        updateAge: 60 * 30,
        fields: {
          userId: 'usuarioId',
          expiresAt: 'expiraEn',
          ipAddress: 'ip',
          userAgent: 'agenteUsuario',
          createdAt: 'creadoEn',
          updatedAt: 'actualizadoEn',
        },
      },
      user: {
        modelName: 'usuario',
        fields: {
          name: 'nombre',
          email: 'correo',
          emailVerified: 'correoVerificado',
          image: 'imagen',
          createdAt: 'creadoEn',
          updatedAt: 'actualizadoEn',
        },
      },
      account: {
        modelName: 'cuenta',
        fields: {
          accountId: 'cuentaId',
          providerId: 'proveedorId',
          userId: 'usuarioId',
          accessToken: 'tokenAcceso',
          refreshToken: 'tokenRefresco',
          idToken: 'tokenId',
          accessTokenExpiresAt: 'expiraAccesoEn',
          refreshTokenExpiresAt: 'expiraRefrescoEn',
          scope: 'alcance',
          password: 'contrasena',
          createdAt: 'creadoEn',
          updatedAt: 'actualizadoEn',
        },
      },
      verification: {
        modelName: 'verificacion',
        fields: {
          identifier: 'identificador',
          value: 'valor',
          expiresAt: 'expiraEn',
          createdAt: 'creadoEn',
          updatedAt: 'actualizadoEn',
        },
      },
      rateLimit: {
        enabled: true,
        window: 60,
        max: 100,
        customRules: {
          '/sign-in/email': { window: 60, max: 5 },
          '/request-password-reset': { window: 60, max: 3 },
          '/reset-password': { window: 60, max: 5 },
        },
      },
    }) as unknown as ReturnType<typeof betterAuth>;

    this.logger.log(`Better Auth configurado (${baseURL}/api/auth)`);
  }
}
