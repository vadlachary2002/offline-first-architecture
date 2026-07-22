import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ProcessedMutation } from '../entities/processed-mutation.entity';
import { Task } from '../entities/task.entity';
import { SyncController } from './sync.controller';
import { SyncService } from './sync.service';

@Module({
  imports: [TypeOrmModule.forFeature([Task, ProcessedMutation])],
  controllers: [SyncController],
  providers: [SyncService],
})
export class SyncModule {}
