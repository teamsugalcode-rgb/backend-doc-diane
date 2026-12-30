import { IsIn, IsString, MaxLength } from 'class-validator';
import { SETTING_DEFAULTS } from '../settings.service';

export class UpdateSettingDto {
  @IsIn(Object.keys(SETTING_DEFAULTS))
  key: string;

  @IsString()
  @MaxLength(500)
  value: string;
}
