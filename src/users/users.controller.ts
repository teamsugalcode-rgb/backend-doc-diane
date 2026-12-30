import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { toPagination } from '../common/pagination';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser, CurrentUserPayload } from '../common/decorators/current-user.decorator';
import { Permissions } from '../common/decorators/permissions.decorator';

@ApiTags('users')
@ApiBearerAuth()
@UseGuards(RolesGuard)
@Permissions('users.manage')
@Controller('users')
export class UsersController {
  constructor(
    private usersService: UsersService,
    private audit: AuditLogService,
  ) {}

  private details(user: any) {
    return {
      username: user.username,
      roles: user.userRoles.map((ur: any) => ur.role.name).join(', '),
      active: user.isActive,
    };
  }

  @Get()
  findAll(@Query('page') page?: string, @Query('pageSize') pageSize?: string) {
    return this.usersService.findAll(toPagination(page, pageSize));
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @Post()
  async create(@Body() dto: CreateUserDto, @CurrentUser() user: CurrentUserPayload) {
    const saved = await this.usersService.create(dto);
    await this.audit.log(user.userId, 'CREATE', 'User', saved.id, this.details(saved));
    return saved;
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateUserDto, @CurrentUser() user: CurrentUserPayload) {
    const saved = await this.usersService.update(id, dto, user.userId);
    // Records that the password was reset, never the password itself
    await this.audit.log(user.userId, 'UPDATE', 'User', id, {
      ...this.details(saved),
      ...(dto.password ? { password: 'reset' } : {}),
    });
    return saved;
  }

  @Delete(':id')
  async remove(@Param('id') id: string, @CurrentUser() user: CurrentUserPayload) {
    const removed = await this.usersService.findOne(id);
    const result = await this.usersService.remove(id, user.userId);
    await this.audit.log(user.userId, result.deactivated ? 'DEACTIVATE' : 'DELETE', 'User', id, {
      username: removed.username,
    });
    return result;
  }
}
