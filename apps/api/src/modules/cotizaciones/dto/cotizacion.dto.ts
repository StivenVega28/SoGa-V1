import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const DINERO = /^\d{1,10}(\.\d{1,2})?$/;

export class LineaCotizacionDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  productoId!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  cantidad!: number;

  @IsOptional()
  @Matches(DINERO, { message: 'El precio unitario debe ser un decimal con hasta 2 decimales.' })
  precioUnitario?: string;
}

export class CrearCotizacionDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  clienteId!: number;

  @IsOptional()
  @IsDateString()
  emitidaEn?: string;

  @IsOptional()
  @IsDateString()
  validaHasta?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notas?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => LineaCotizacionDto)
  items!: LineaCotizacionDto[];
}

export class ListarCotizacionesQuery {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  buscar?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  clienteId?: number;

  @IsOptional()
  @IsIn(['PENDIENTE', 'VENDIDA', 'ANULADA', 'VENCIDA'])
  estado?: 'PENDIENTE' | 'VENDIDA' | 'ANULADA' | 'VENCIDA';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  porPagina?: number;
}

export class EnviarCotizacionDto {
  @IsOptional()
  @IsEmail({}, { message: 'El correo no es válido.' })
  correo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  mensaje?: string;
}
