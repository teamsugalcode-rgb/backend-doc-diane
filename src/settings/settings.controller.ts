import { randomUUID } from 'crypto';
import { BadRequestException, Body, Controller, Get, Param, ParseEnumPipe, Post, Put, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { imageType } from './image-type';
import { StorageService } from './storage.service';
import { IMAGE_KEYS, SettingsService } from './settings.service';
import { UpdateSettingDto } from './dto/update-setting.dto';
import { RolesGuard } from '../common/guards/roles.guard';
import { Permissions } from '../common/decorators/permissions.decorator';
import { CurrentUser, CurrentUserPayload } from '../common/decorators/current-user.decorator';
import { AuditLogService } from '../audit-log/audit-log.service';

const MAX_IMAGE_BYTES = 50 * 1024 * 1024; // the web page shrinks bigger images before sending them

@ApiTags('settings')
@ApiBearerAuth()
@UseGuards(RolesGuard)
@Controller('settings')
export class SettingsController {
  constructor(
    private service: SettingsService,
    private audit: AuditLogService,
    private storage: StorageService,
  ) {}

  @Get()
  findAll() {
    return this.service.getMap();
  }

  @Permissions('settings.manage')
  @Put()
  async upsert(@Body() dto: UpdateSettingDto, @CurrentUser() user: CurrentUserPayload) {
    const saved = await this.service.upsert(dto);
    await this.audit.log(user.userId, 'UPDATE', 'Setting', saved.id, { key: dto.key, value: dto.value });
    return saved;
  }

  @Permissions('settings.manage')
  @Post('images/:name')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_IMAGE_BYTES, files: 1 } }))
  async uploadImage(
    @Param('name', new ParseEnumPipe(Object.keys(IMAGE_KEYS))) name: keyof typeof IMAGE_KEYS,
    @UploadedFile() file: { buffer: Buffer } | undefined,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    const type = file && imageType(file.buffer);
    if (!file || !type) throw new BadRequestException('Choose a PNG, JPG or WebP image');
    const key = IMAGE_KEYS[name];
    const url = await this.storage.upload(`${name}/${randomUUID()}.${type.ext}`, file.buffer, type.mime);
    const saved = await this.service.upsert({ key, value: url });
    await this.audit.log(user.userId, 'UPDATE', 'Setting', saved.id, { key, value: url });
    return { url };
  }
}
