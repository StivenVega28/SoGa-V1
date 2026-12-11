import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';
import { Publico } from '../auth/decorators/publico.decorator';

@Controller('salud')
export class SaludController {
  constructor(private readonly prisma: PrismaService) {}

  /** Endpoint público para monitoreo y healthchecks de Docker/proxy. */
  @Get()
  @Publico()
  async revisar() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return {
        ok: true,
        servicio: 'soga-api',
        baseDatos: 'conectada',
        fecha: new Date().toISOString(),
      };
    } catch {
      throw new ServiceUnavailableException({
        ok: false,
        servicio: 'soga-api',
        baseDatos: 'no disponible',
        fecha: new Date().toISOString(),
      });
    }
  }
}
