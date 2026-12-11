import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { AuditoriaService } from './auditoria.service';
import { ListarAuditoriaQuery } from './dto/auditoria.dto';

@Controller('auditoria')
export class AuditoriaController {
  constructor(private readonly auditoria: AuditoriaService) {}

  @Get()
  @Roles('Administrador')
  async listar(@Query() query: ListarAuditoriaQuery) {
    const { data, meta } = await this.auditoria.listar(query);
    return { ok: true, data, meta };
  }
}
