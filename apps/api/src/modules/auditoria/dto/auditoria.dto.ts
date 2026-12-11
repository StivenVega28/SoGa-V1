import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class ListarAuditoriaQuery {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  entidad?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  accion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  actorCorreo?: string;

  @IsOptional()
  @IsDateString()
  desde?: string;

  @IsOptional()
  @IsDateString()
  hasta?: string;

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
