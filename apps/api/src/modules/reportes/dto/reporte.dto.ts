import { IsDateString, IsOptional, IsString, MaxLength } from 'class-validator';

export class ReporteVentasQuery {
  @IsOptional()
  @IsDateString()
  desde?: string;

  @IsOptional()
  @IsDateString()
  hasta?: string;

  @IsOptional()
  @IsString()
  @MaxLength(36)
  vendedorId?: string;
}
