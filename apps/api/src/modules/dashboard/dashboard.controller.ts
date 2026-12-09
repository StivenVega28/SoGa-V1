import { Controller, Get, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { DashboardService } from './dashboard.service';
import { RangoDashboardQuery } from './dto/dashboard.dto';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get()
  async resumen(@Query() query: RangoDashboardQuery, @Req() request: Request) {
    const data = await this.dashboard.resumen(
      query.desde,
      query.hasta,
      request.usuario?.rol?.permisos ?? null,
    );

    return { ok: true, data };
  }
}
