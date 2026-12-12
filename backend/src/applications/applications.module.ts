import { Module } from '@nestjs/common';
import { CommentsModule } from '../comments/comments.module.js';
import { CommentsController } from '../comments/comments.controller.js';
import { ApplicationsController } from './applications.controller.js';
import { ApplicationsService } from './applications.service.js';

@Module({
  imports: [CommentsModule],
  controllers: [ApplicationsController, CommentsController],
  providers: [ApplicationsService],
  exports: [ApplicationsService],
})
export class ApplicationsModule {}
