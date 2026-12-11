import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { Permisos } from '../auth/decorators/permisos.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CotizacionesService } from './cotizaciones.service';
import { CrearCotizacionDto, EnviarCotizacionDto, ListarCotizacionesQuery } from './dto/cotizacion.dto';

@Controller('cotizaciones')
export class CotizacionesController {
  constructor(private readonly cotizaciones: CotizacionesService) {}

  @Get()
  @Permisos('cotizaciones')
  async listar(@Query() query: ListarCotizacionesQuery) {
    const { data, meta } = await this.cotizaciones.listar(query);
    return { ok: true, data, meta };
  }

  @Get(':id/html')
  @Permisos('cotizaciones')
  @Header('Content-Type', 'text/html; charset=utf-8')
  async html(@Param('id', ParseIntPipe) id: number) {
    return this.cotizaciones.generarHtml(id);
  }

  @Get(':id')
  @Permisos('cotizaciones')
  async obtener(@Param('id', ParseIntPipe) id: number) {
    const data = await this.cotizaciones.obtener(id);
    return { ok: true, data };
  }

  @Patch(':id')
  @Roles('Administrador', 'Vendedor')
  async actualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: CrearCotizacionDto) {
    const data = await this.cotizaciones.actualizar(id, dto);
    return { ok: true, data };
  }

  @Post('recordatorios')
  @Roles('Administrador')
  async recordatorios() {
    const data = await this.cotizaciones.enviarRecordatorios();
    return { ok: true, data };
  }

  @Post()
  @Roles('Administrador', 'Vendedor')
  async crear(@Body() dto: CrearCotizacionDto) {
    const data = await this.cotizaciones.crear(dto);
    return { ok: true, data };
  }

  @Post(':id/enviar')
  @Roles('Administrador', 'Vendedor')
  async enviar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: EnviarCotizacionDto,
  ) {
    const data = await this.cotizaciones.enviar(id, dto);
    return { ok: true, data };
  }

  @Post(':id/vender')
  @Roles('Administrador', 'Vendedor')
  async vender(@Param('id', ParseIntPipe) id: number, @Req() request: Request) {
    const data = await this.cotizaciones.vender(id, request.usuario?.id);
    return { ok: true, data };
  }

  @Patch(':id/anular')
  @Roles('Administrador', 'Vendedor')
  async anular(@Param('id', ParseIntPipe) id: number) {
    const data = await this.cotizaciones.anular(id);
    return { ok: true, data };
  }
}
