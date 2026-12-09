import { IsDateString, IsOptional } from 'class-validator';

export class RangoDashboardQuery {
  @IsOptional()
  @IsDateString({}, { message: 'desde debe ser una fecha ISO válida.' })
  desde?: string;

  @IsOptional()
  @IsDateString({}, { message: 'hasta debe ser una fecha ISO válida.' })
  hasta?: string;
}
