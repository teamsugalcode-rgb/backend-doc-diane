import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MedicinesService } from './medicines.service';
import { CreateMedicineDto, UpdateMedicineDto } from './dto/medicine.dto';
import { RolesGuard } from '../common/guards/roles.guard';
import { Permissions } from '../common/decorators/permissions.decorator';
import { CurrentUser, CurrentUserPayload } from '../common/decorators/current-user.decorator';
import { toPagination } from '../common/pagination';

@ApiTags('medicines')
@ApiBearerAuth()
@UseGuards(RolesGuard)
@Permissions('medicines.manage')
@Controller('medicines')
export class MedicinesController {
  constructor(private service: MedicinesService) {}

  @Permissions('medicines.manage', 'prescriptions.manage')
  @Get()
  findAll(@Query('search') search?: string, @Query('page') page?: string, @Query('pageSize') pageSize?: string) {
    return this.service.findAll(search, toPagination(page ?? 1, pageSize)!);
  }

  @Permissions('medicines.manage', 'prescriptions.manage')
  @Get('units')
  units() {
    return this.service.units();
  }

  @Post()
  create(@Body() dto: CreateMedicineDto, @CurrentUser() user: CurrentUserPayload) {
    return this.service.create(dto, user.userId);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateMedicineDto, @CurrentUser() user: CurrentUserPayload) {
    return this.service.update(id, dto, user.userId);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: CurrentUserPayload) {
    return this.service.remove(id, user.userId);
  }
}
