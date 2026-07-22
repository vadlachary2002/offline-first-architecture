import { Controller, Get } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { ROUTES } from '../common/constants';
import { User } from '../entities/user.entity';

@Controller(ROUTES.users)
export class UsersController {
  constructor(@InjectRepository(User) private readonly users: Repository<User>) {}

  @Get()
  findAll(): Promise<User[]> {
    return this.users.find({ order: { name: 'ASC' } });
  }
}
