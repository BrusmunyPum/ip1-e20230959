import { Global, Module } from '@nestjs/common';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';
import { UserHeaderGuard } from '../common/current-user.js';

@Global()
@Module({
  controllers: [UsersController],
  providers: [UsersService, UserHeaderGuard],
  exports: [UsersService, UserHeaderGuard],
})
export class UsersModule {}
