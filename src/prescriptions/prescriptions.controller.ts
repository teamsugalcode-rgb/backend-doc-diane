import { Body, Controller, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PrescriptionsService } from './prescriptions.service';
import { SavePrescriptionDto } from './dto/prescription.dto';
import { RolesGuard } from '../common/guards/roles.guard';
import { Permissions } from '../common/decorators/permissions.decorator';
import { CurrentUser, CurrentUserPayload } from '../common/decorators/current-user.decorator';
import { toPagination } from '../common/pagination';

@ApiTags('prescriptions')
@ApiBearerAuth()
@UseGuards(RolesGuard)
@Permissions('prescriptions.manage')
@Controller('prescriptions')
export class PrescriptionsController {
  constructor(private service: PrescriptionsService) {}

  @Permissions('prescriptions.view', 'prescriptions.manage')
  @Get()
  findAll(
    @Query('search') search?: string,
    @Query('patientId') patientId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.service.findAll({ search, patientId, from, to }, toPagination(page ?? 1, pageSize)!);
  }

  @Permissions('prescriptions.view', 'prescriptions.manage')
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  create(@Body() dto: SavePrescriptionDto, @CurrentUser() user: CurrentUserPayload) {
    return this.service.create(dto, user.userId);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: SavePrescriptionDto, @CurrentUser() user: CurrentUserPayload) {
    return this.service.update(id, dto, user.userId);
  }
}
