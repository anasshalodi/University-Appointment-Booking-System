import { BadRequestException, Injectable, NotFoundException, OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Role, RoleNames } from '../users/role.entity';
import { permissionCatalog } from './permission-catalog';
import { Permission, RolePermission } from './permission.entity';

@Injectable()
export class PermissionsService implements OnApplicationBootstrap {
  constructor(
    @InjectRepository(Permission) private readonly permissions: Repository<Permission>,
    @InjectRepository(RolePermission) private readonly grants: Repository<RolePermission>,
    @InjectRepository(Role) private readonly roles: Repository<Role>,
  ) {}

  /**
   * Adds permissions that are not in the database yet and gives them to their roles. Existing
   * ones are left alone, so an administrator's changes survive a restart. This runs after every
   * module's onModuleInit, when the roles have been seeded.
   */
  async onApplicationBootstrap() {
    const roles = await this.roles.find();
    for (const { name, description, roles: roleNames } of permissionCatalog) {
      if (await this.permissions.existsBy({ name })) continue;
      const permission = await this.permissions.save(this.permissions.create({ name, description }));
      for (const role of roles.filter(r => roleNames.includes(r.name))) {
        await this.grants.save(this.grants.create({ role_id: role.id, permission_id: permission.id }));
      }
    }
  }

  async roleHasAny(roleName: string, names: string[]) {
    const role = await this.roles.findOneBy({ name: roleName });
    const wanted = await this.permissions.findBy({ name: In(names) });
    if (!role || !wanted.length) return false;
    return this.grants.existsBy({ role_id: role.id, permission_id: In(wanted.map(p => p.id)) });
  }

  /** Every permission with the roles it applies to, and whether each role has it now. */
  async list() {
    const roles = await this.roles.find({ order: { id: 'ASC' } });
    const permissions = await this.permissions.find({ order: { id: 'ASC' } });
    const grants = await this.grants.find();
    return permissions.map(permission => ({
      ...permission,
      roles: roles
        .filter(role => this.appliesTo(permission.name, role.name))
        .map(role => ({
          id: role.id,
          name: role.name,
          allowed: grants.some(g => g.role_id === role.id && g.permission_id === permission.id),
        })),
    }));
  }

  async setForRole(roleId: number, permissionIds: number[]) {
    const role = await this.roles.findOneBy({ id: roleId });
    if (!role) throw new NotFoundException('Role not found');
    if (role.name === RoleNames.ADMIN) {
      throw new BadRequestException('Administrators always have every permission');
    }
    const ids = [...new Set(permissionIds)];
    const chosen = await this.permissions.findBy({ id: In(ids) });
    if (chosen.length !== ids.length) throw new NotFoundException('Permission not found');
    if (chosen.some(permission => !this.appliesTo(permission.name, role.name))) {
      throw new BadRequestException(`One of these permissions does not apply to the ${role.name} role`);
    }
    await this.grants.manager.transaction(async manager => {
      const grants = manager.getRepository(RolePermission);
      await grants.delete({ role_id: roleId });
      for (const permission_id of ids) await grants.save(grants.create({ role_id: roleId, permission_id }));
    });
    return this.list();
  }

  private appliesTo(permissionName: string, roleName: string) {
    return !!permissionCatalog.find(p => p.name === permissionName)?.roles.includes(roleName);
  }
}
