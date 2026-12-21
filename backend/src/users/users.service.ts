import {
  BadRequestException, ConflictException, Injectable,
  InternalServerErrorException, NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { QueryFailedError, Repository } from 'typeorm';
import { RegisterDto } from '../auth/dto/register.dto';
import { CreateUserDto, UpdateUserDto } from './dto/user.dto';
import { Role, RoleNames } from './role.entity';
import { User } from './user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Role) private readonly roles: Repository<Role>,
  ) {}

  listRoles() {
    return this.roles.find({ order: { id: 'ASC' } });
  }

  findAll() {
    return this.users.find({ order: { id: 'ASC' } });
  }

  async findOne(id: number) {
    const user = await this.users.findOneBy({ id });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async registerStudent(dto: RegisterDto) {
    const role = await this.roles.findOneBy({ name: RoleNames.STUDENT });
    if (!role) throw new InternalServerErrorException('Student role is missing');
    return this.createAccount(dto, role);
  }

  async create(dto: CreateUserDto) {
    return this.createAccount(dto, await this.findRole(dto.roleId));
  }

  async update(id: number, dto: UpdateUserDto) {
    if (dto.fullName === undefined && dto.email === undefined) {
      throw new BadRequestException('Provide a name or email');
    }
    const user = await this.findOne(id);
    if (dto.fullName !== undefined) user.fullName = dto.fullName;
    if (dto.email !== undefined) user.email = dto.email.toLowerCase();
    return this.saveAccount(user);
  }

  async changeRole(id: number, roleId: number, adminId: number) {
    if (id === adminId) throw new BadRequestException('You cannot change your own role');
    const user = await this.findOne(id);
    user.role = await this.findRole(roleId);
    return this.saveAccount(user);
  }

  async changeStatus(id: number, isActive: boolean, adminId: number) {
    if (id === adminId && !isActive) throw new BadRequestException('You cannot disable yourself');
    const user = await this.findOne(id);
    user.isActive = isActive;
    return this.saveAccount(user);
  }

  async remove(id: number, adminId: number) {
    if (id === adminId) throw new BadRequestException('You cannot delete yourself');
    let result;
    try {
      result = await this.users.delete(id);
    } catch (error) {
      // Appointments keep their student or staff reference, so an account with history cannot be deleted.
      if (error instanceof QueryFailedError && error.driverError.code === '23503') {
        throw new ConflictException('User has appointment history; disable the account instead');
      }
      throw error;
    }
    if (!result.affected) throw new NotFoundException('User not found');
  }

  private async findRole(id: number) {
    const role = await this.roles.findOneBy({ id });
    if (!role) throw new NotFoundException('Role not found');
    return role;
  }

  private async createAccount(dto: RegisterDto, role: Role) {
    const user = this.users.create({
      fullName: dto.fullName,
      email: dto.email.toLowerCase(),
      passwordHash: await bcrypt.hash(dto.password, 10),
      role,
    });
    return this.saveAccount(user);
  }

  private async saveAccount(user: User) {
    try {
      await this.users.save(user);
    } catch (error) {
      if (error instanceof QueryFailedError && error.driverError.code === '23505') {
        throw new ConflictException('An account with this email already exists');
      }
      throw error;
    }
    // Reload to exclude passwordHash, which save() keeps on newly created users.
    return this.findOne(user.id);
  }
}
