import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { CommentsService } from './comments.service.js';
import { ApplicationsService } from '../applications/applications.service.js';
import { CreateCommentDto } from './dto/create-comment.dto.js';
import { UpdateCommentDto } from './dto/update-comment.dto.js';
import { CurrentUser, UserHeaderGuard } from '../common/current-user.js';
import type { User } from '../users/user.entity.js';

// Registered in ApplicationsModule (see there): it needs ApplicationsService to check that
// the user may see the application, and the application side needs the comments store.
@Controller('applications/:applicationId/comments')
@UseGuards(UserHeaderGuard)
export class CommentsController {
  constructor(
    private readonly comments: CommentsService,
    private readonly applications: ApplicationsService,
  ) {}

  @Get()
  findAll(@CurrentUser() user: User, @Param('applicationId', ParseIntPipe) applicationId: number) {
    this.applications.findOne(user, applicationId); // 404 unless the user may see it
    return this.comments.findAll(applicationId);
  }

  @Post()
  create(
    @CurrentUser() user: User,
    @Param('applicationId', ParseIntPipe) applicationId: number,
    @Body() dto: CreateCommentDto,
  ) {
    this.applications.findOne(user, applicationId);
    return this.comments.create(user, applicationId, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: User,
    @Param('applicationId', ParseIntPipe) applicationId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCommentDto,
  ) {
    this.applications.findOne(user, applicationId);
    return this.comments.update(user, applicationId, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @CurrentUser() user: User,
    @Param('applicationId', ParseIntPipe) applicationId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    this.applications.findOne(user, applicationId);
    this.comments.remove(user, applicationId, id);
  }
}
