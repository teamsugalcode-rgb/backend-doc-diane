import { Global, Module } from '@nestjs/common';
import { SettingsService } from './settings.service';
import { StorageService } from './storage.service';
import { SettingsController } from './settings.controller';

@Global()
@Module({
  controllers: [SettingsController],
  providers: [SettingsService, StorageService],
  exports: [SettingsService],
})
export class SettingsModule {}
