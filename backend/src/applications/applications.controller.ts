import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApplicationsService } from './applications.service.js';
import { CreateApplicationDto } from './dto/create-application.dto.js';
import { UpdateApplicationDto } from './dto/update-application.dto.js';
import { ListApplicationsQuery } from './dto/list-applications.query.js';
import { CurrentUser, UserHeaderGuard } from '../common/current-user.js';
import type { User } from '../users/user.entity.js';

// The controller only maps HTTP to service calls. Validation already happened in the pipe.
@Controller('applications')
@UseGuards(UserHeaderGuard)
export class ApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Get()
  findAll(@CurrentUser() user: User, @Query() query: ListApplicationsQuery) {
    return this.applications.findAll(user, query);
  }

  @Get(':id')
  findOne(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    return this.applications.findDetail(user, id);
  }

  @Post()
  create(@CurrentUser() user: User, @Body() dto: CreateApplicationDto) {
    return this.applications.create(user, dto);
  }

  @Patch(':id')
  update(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateApplicationDto) {
    return this.applications.update(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    this.applications.remove(user, id);
  }

  @Post(':id/approve')
  @HttpCode(200)
  approve(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    return this.applications.approve(user, id);
  }

  @Post(':id/accept')
  @HttpCode(200)
  accept(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    return this.applications.accept(user, id);
  }
}
