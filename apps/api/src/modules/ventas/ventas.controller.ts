import { Body, Controller, Get, Param, ParseIntPipe, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Permisos } from '../auth/decorators/permisos.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CrearVentaDto, AnularVentaDto, ListarVentasQuery } from './dto/venta.dto';
import { VentasService } from './ventas.service';

@Controller('ventas')
export class VentasController {
  constructor(private readonly ventas: VentasService) {}

  @Get()
  @Permisos('ventas')
  async listar(@Query() query: ListarVentasQuery) {
    const { data, meta } = await this.ventas.listar(query);
    return { ok: true, data, meta };
  }

  @Get('opciones')
  @Permisos('ventas')
  async opciones(@Query('buscar') buscar?: string) {
    const data = await this.ventas.opciones(buscar);
    return { ok: true, data };
  }

  @Get(':id')
  @Permisos('ventas')
  async obtener(@Param('id', ParseIntPipe) id: number) {
    const data = await this.ventas.obtener(id);
    return { ok: true, data };
  }

  @Post()
  @Roles('Administrador', 'Vendedor')
  async crear(@Body() dto: CrearVentaDto, @Req() request: Request) {
    const data = await this.ventas.crear(dto, request.usuario?.id);
    return { ok: true, data };
  }

  @Post(':id/anular')
  @Roles('Administrador')
  async anular(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AnularVentaDto,
  ) {
    const data = await this.ventas.anular(id, dto.motivo);
    return { ok: true, data };
  }
}
