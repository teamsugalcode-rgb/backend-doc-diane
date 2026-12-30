import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ example: 'admin' })
  @IsString()
  emailOrUsername: string;

  @ApiProperty({ example: 'your-password' })
  @IsString()
  password: string;
}
