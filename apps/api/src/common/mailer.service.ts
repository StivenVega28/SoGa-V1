import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';

export interface Correo {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/**
 * Envío de correo por SMTP. Si no hay SMTP configurado (desarrollo), el
 * contenido se escribe en el log para poder probar el enlace de recuperación.
 */
@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);
  private readonly transporter: Transporter | null;
  private readonly from: string;

  constructor(config: ConfigService) {
    const host = config.get<string>('SMTP_HOST');
    this.from = config.get<string>('SMTP_FROM') ?? 'SoGa <no-reply@soga.local>';

    if (!host) {
      this.transporter = null;
      this.logger.warn('SMTP no configurado: los correos se registrarán en el log.');
      return;
    }

    const usuario = config.get<string>('SMTP_USER');
    this.transporter = nodemailer.createTransport({
      host,
      port: Number(config.get<string>('SMTP_PORT') ?? 587),
      secure: config.get<string>('SMTP_SECURE') === 'true',
      auth: usuario
        ? { user: usuario, pass: config.get<string>('SMTP_PASS') ?? '' }
        : undefined,
    });
  }

  async enviar(correo: Correo): Promise<void> {
    if (!this.transporter) {
      if (process.env.NODE_ENV === 'production') {
        throw new ServiceUnavailableException(
          'El envío de correo no está configurado. Define SMTP_HOST y sus credenciales.',
        );
      }
      this.logger.warn(
        `[correo de desarrollo] Para: ${correo.to} · ${correo.subject}\n${correo.text}`,
      );
      return;
    }

    await this.transporter.sendMail({
      from: this.from,
      to: correo.to,
      subject: correo.subject,
      text: correo.text,
      html: correo.html,
    });
  }
}
