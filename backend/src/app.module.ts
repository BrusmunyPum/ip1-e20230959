import { Module } from '@nestjs/common';
import { UsersModule } from './users/users.module.js';
import { ApplicationsModule } from './applications/applications.module.js';
import { CommentsModule } from './comments/comments.module.js';

@Module({ imports: [UsersModule, ApplicationsModule, CommentsModule] })
export class AppModule {}
