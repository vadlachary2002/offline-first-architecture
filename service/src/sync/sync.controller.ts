import { Body, Controller, Get, Post, Query } from '@nestjs/common';

import { ROUTES } from '../common/constants';
import { PushDto } from './dto/push.dto';
import { SyncService } from './sync.service';
import { BootstrapResponse, PullResponse, PushResponse } from './sync.types';

@Controller(ROUTES.sync)
export class SyncController {
  constructor(private readonly syncService: SyncService) {}

  @Get(ROUTES.bootstrap)
  bootstrap(): Promise<BootstrapResponse> {
    return this.syncService.bootstrap();
  }

  @Get(ROUTES.pull)
  pull(@Query('since') since = '0'): Promise<PullResponse> {
    return this.syncService.pull(since);
  }

  @Post(ROUTES.push)
  push(@Body() body: PushDto): Promise<PushResponse> {
    return this.syncService.push(body.mutations);
  }
}
