import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Role, RoleNames } from './role.entity';

@Injectable()
export class RolesSeederService implements OnModuleInit {
  constructor(@InjectRepository(Role) private readonly roles: Repository<Role>) {}

  async onModuleInit() {
    await this.roles.upsert(
      Object.values(RoleNames).map((name) => ({ name })),
      ['name'],
    );
  }
}
