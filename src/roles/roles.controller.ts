import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RolesService } from './roles.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { CurrentUser, CurrentUserPayload } from '../common/decorators/current-user.decorator';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { RolesGuard } from '../common/guards/roles.guard';
import { Permissions } from '../common/decorators/permissions.decorator';

@ApiTags('roles')
@ApiBearerAuth()
@UseGuards(RolesGuard)
@Controller('roles')
export class RolesController {
  constructor(
    private rolesService: RolesService,
    private audit: AuditLogService,
  ) {}

  private details(role: any) {
    return { role: role.name, permissions: role.rolePermissions.map((rp: any) => rp.permission.code).join(', ') };
  }

  @Permissions('roles.manage', 'users.manage')
  @Get()
  findAll() {
    return this.rolesService.findAll();
  }

  @Permissions('roles.manage')
  @Get('permissions')
  findAllPermissions() {
    return this.rolesService.findAllPermissions();
  }

  @Permissions('roles.manage', 'users.manage')
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.rolesService.findOne(id);
  }

  @Permissions('roles.manage')
  @Post()
  async create(@Body() dto: CreateRoleDto, @CurrentUser() user: CurrentUserPayload) {
    const saved = await this.rolesService.create(dto);
    await this.audit.log(user.userId, 'CREATE', 'Role', saved.id, this.details(saved));
    return saved;
  }

  @Permissions('roles.manage')
  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateRoleDto, @CurrentUser() user: CurrentUserPayload) {
    const saved = await this.rolesService.update(id, dto);
    await this.audit.log(user.userId, 'UPDATE', 'Role', id, this.details(saved));
    return saved;
  }

  @Permissions('roles.manage')
  @Delete(':id')
  async remove(@Param('id') id: string, @CurrentUser() user: CurrentUserPayload) {
    const removed = await this.rolesService.findOne(id);
    const result = await this.rolesService.remove(id);
    await this.audit.log(user.userId, 'DELETE', 'Role', id, { role: removed.name });
    return result;
  }
}
