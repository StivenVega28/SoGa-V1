import { IsEmail, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

import { MENSAJE_TELEFONO, REGEX_TELEFONO } from '../../common/validacion-campos';

export class CreateContactDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  nombre!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  apellido?: string;

  @IsEmail()
  @MaxLength(150)
  correo!: string;

  @IsOptional()
  @IsString()
  @Matches(REGEX_TELEFONO, { message: MENSAJE_TELEFONO })
  @MaxLength(20)
  telefono?: string;

  @IsString()
  @MinLength(3)
  @MaxLength(150)
  asunto!: string;

  @IsString()
  @MinLength(5)
  @MaxLength(2000)
  mensaje!: string;
}
