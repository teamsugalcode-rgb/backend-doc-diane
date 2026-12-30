import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { PartialType } from '@nestjs/swagger';
import { OptionalText, Trim } from '../../common/text';

export class CreateMedicineDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Item code is required' })
  @MaxLength(50)
  itemCode: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Item description is required' })
  @MaxLength(255)
  itemDesc: string;

  @OptionalText()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  itemAbbrev?: string | null;

  @OptionalText()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  brand?: string | null;

  @OptionalText()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  generic?: string | null;

  @OptionalText()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  unit?: string | null;

  @OptionalText()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  bigUnit?: string | null;
}

export class UpdateMedicineDto extends PartialType(CreateMedicineDto) {}
