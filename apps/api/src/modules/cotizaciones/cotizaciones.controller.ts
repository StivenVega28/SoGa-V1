import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { Permisos } from '../auth/decorators/permisos.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CotizacionesService } from './cotizaciones.service';
import { CrearCotizacionDto, ListarCotizacionesQuery } from './dto/cotizacion.dto';

@Controller('cotizaciones')
export class CotizacionesController {
  constructor(private readonly cotizaciones: CotizacionesService) {}

  @Get()
  @Permisos('cotizaciones')
  async listar(@Query() query: ListarCotizacionesQuery) {
    const { data, meta } = await this.cotizaciones.listar(query);
    return { ok: true, data, meta };
  }

  @Get(':id')
  @Permisos('cotizaciones')
  async obtener(@Param('id', ParseIntPipe) id: number) {
    const data = await this.cotizaciones.obtener(id);
    return { ok: true, data };
  }

  @Post()
  @Roles('Administrador', 'Vendedor')
  async crear(@Body() dto: CrearCotizacionDto) {
    const data = await this.cotizaciones.crear(dto);
    return { ok: true, data };
  }

  @Post(':id/vender')
  @Roles('Administrador', 'Vendedor')
  async vender(@Param('id', ParseIntPipe) id: number) {
    const data = await this.cotizaciones.vender(id);
    return { ok: true, data };
  }

  @Patch(':id/anular')
  @Roles('Administrador', 'Vendedor')
  async anular(@Param('id', ParseIntPipe) id: number) {
    const data = await this.cotizaciones.anular(id);
    return { ok: true, data };
  }
}
