import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { ReporteVentasQuery } from './dto/reporte.dto';
import { ReportesService } from './reportes.service';

@Controller('reportes')
export class ReportesController {
  constructor(private readonly reportes: ReportesService) {}

  @Get('ventas')
  @Roles('Administrador')
  async ventas(@Query() query: ReporteVentasQuery) {
    const data = await this.reportes.ventas(query);
    return { ok: true, data };
  }
}
