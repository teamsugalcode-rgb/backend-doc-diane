import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PatientsService } from './patients.service';
import { CreatePatientDto, UpdatePatientDto } from './dto/patient.dto';
import { RolesGuard } from '../common/guards/roles.guard';
import { Permissions } from '../common/decorators/permissions.decorator';
import { CurrentUser, CurrentUserPayload } from '../common/decorators/current-user.decorator';
import { toPagination } from '../common/pagination';

@ApiTags('patients')
@ApiBearerAuth()
@UseGuards(RolesGuard)
@Permissions('patients.manage')
@Controller('patients')
export class PatientsController {
  constructor(private service: PatientsService) {}

  @Permissions('patients.manage', 'prescriptions.manage')
  @Get()
  findAll(@Query('search') search?: string, @Query('page') page?: string, @Query('pageSize') pageSize?: string) {
    return this.service.findAll(search, toPagination(page ?? 1, pageSize)!);
  }

  @Permissions('patients.manage', 'prescriptions.manage')
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  create(@Body() dto: CreatePatientDto, @CurrentUser() user: CurrentUserPayload) {
    return this.service.create(dto, user.userId);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdatePatientDto, @CurrentUser() user: CurrentUserPayload) {
    return this.service.update(id, dto, user.userId);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: CurrentUserPayload) {
    return this.service.remove(id, user.userId);
  }
}
