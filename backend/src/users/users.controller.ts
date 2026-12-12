import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { UsersService } from './users.service.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { CurrentUser, UserHeaderGuard } from '../common/current-user.js';
import type { User } from './user.entity.js';

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Post() // public: registration
  create(@Body() dto: CreateUserDto) {
    return this.users.create(dto);
  }

  @Get()
  @UseGuards(UserHeaderGuard)
  findAll(@CurrentUser() user: User) {
    return this.users.findAll(user);
  }

  @Get(':id')
  @UseGuards(UserHeaderGuard)
  findOne(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    return this.users.findOne(user, id);
  }

  @Patch(':id')
  @UseGuards(UserHeaderGuard)
  update(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateUserDto) {
    return this.users.update(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @UseGuards(UserHeaderGuard)
  remove(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    this.users.remove(user, id);
  }
}
