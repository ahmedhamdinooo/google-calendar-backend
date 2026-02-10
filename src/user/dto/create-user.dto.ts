import {
  IsEmail,
  IsOptional,
  MinLength,
  IsEnum,
  IsString,
} from 'class-validator';
import { AuthProvider } from '@prisma/client';

export class CreateUserDto {
  @IsEmail()
  email!: string;

  @IsOptional()
  @MinLength(6)
  password?: string;

  @IsOptional()
  @IsString()
  googleId?: string;

  @IsOptional()
  @IsEnum(AuthProvider)
  provider?: AuthProvider;
}