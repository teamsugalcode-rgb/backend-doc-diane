import { IsDateString, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { PartialType } from '@nestjs/swagger';
import { OptionalText, Trim } from '../../common/text';

export const GENDERS = ['MALE', 'FEMALE'];

export class CreatePatientDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Last name is required' })
  @MaxLength(100)
  lastName: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'First name is required' })
  @MaxLength(100)
  firstName: string;

  @OptionalText()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  middleName?: string | null;

  @OptionalText()
  @IsOptional()
  @IsDateString()
  birthdate?: string | null;

  @OptionalText()
  @IsOptional()
  @IsIn(GENDERS)
  gender?: string | null;

  @OptionalText()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  address?: string | null;

  @OptionalText()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  contactNumber?: string | null;
}

export class UpdatePatientDto extends PartialType(CreatePatientDto) {}
