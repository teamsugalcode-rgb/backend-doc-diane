import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { OptionalText, Trim } from '../../common/text';
import { GENDERS } from '../../patients/dto/patient.dto';

export class PrescriptionItemDto {
  @OptionalText()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  itemCode?: string | null;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Every medication needs a name' })
  @MaxLength(500)
  description: string;

  @OptionalText()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  brand?: string | null;

  @OptionalText()
  @IsOptional()
  @IsString()
  @MaxLength(500)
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

  @IsInt()
  @Min(0)
  @Max(99999)
  quantity: number;

  @IsNumber()
  @Min(0)
  @Max(99999)
  sigQty: number;

  @OptionalText()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  sigUnit?: string | null;

  @IsNumber()
  @Min(0)
  @Max(99)
  sigTimes: number;

  @OptionalText()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  sigFrequency?: string | null;

  @IsNumber()
  @Min(0)
  @Max(999)
  sigDuration: number;

  @OptionalText()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  sigDurationUnit?: string | null;

  @OptionalText()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  sigIndication?: string | null;

  @OptionalText()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  sigTimeOfDay?: string | null;
}

/** Used for both create and update: saving always sends the whole prescription. */
export class SavePrescriptionDto {
  @OptionalText()
  @IsOptional()
  @IsString()
  patientId?: string | null;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Patient name is required' })
  @MaxLength(200)
  patientName: string;

  @OptionalText()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string | null;

  @OptionalText()
  @IsOptional()
  @IsIn(GENDERS)
  gender?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(150)
  age?: number | null;

  @IsDateString()
  date: string;

  @OptionalText()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  nextCheckup?: string | null;

  @IsArray()
  @ArrayMinSize(1, { message: 'Add at least one medication' })
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => PrescriptionItemDto)
  items: PrescriptionItemDto[];
}
