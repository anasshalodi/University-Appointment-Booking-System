import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, QueryFailedError, Repository } from 'typeorm';
import { RoleNames } from '../users/role.entity';
import { User } from '../users/user.entity';
import { StaffProfile } from './staff-profile.entity';
import { CreateProfileDto, ProfileDto } from './staff.dto';

@Injectable()
export class StaffService {
  constructor(
    @InjectRepository(StaffProfile) private profiles: Repository<StaffProfile>,
    @InjectRepository(User) private users: Repository<User>,
  ) {}

  private readonly activeStaff = { isActive: true, role: { name: RoleNames.STAFF } };

  private summary(profile: StaffProfile) {
    return {
      staff_id: profile.staff_id,
      full_name: profile.user.fullName,
      department: profile.department,
      office_location: profile.office_location,
    };
  }

  async list(search = '') {
    const keyword = ILike('%' + search.trim() + '%');
    const profiles = await this.profiles.find({
      relations: { user: true },
      where: [
        { user: { ...this.activeStaff, fullName: keyword } },
        { user: this.activeStaff, department: keyword },
      ],
      order: { user: { fullName: 'ASC' } },
    });
    return profiles.map(profile => this.summary(profile));
  }

  async get(staff_id: number) {
    const profile = await this.profiles.findOne({
      where: { staff_id, user: this.activeStaff },
      relations: { user: true },
    });
    if (!profile) throw new NotFoundException('Active staff profile not found');
    return this.summary(profile);
  }

  async create(dto: CreateProfileDto) {
    const user = await this.users.findOneBy({ id: dto.staff_id, ...this.activeStaff });
    if (!user) throw new NotFoundException('Active academic staff account required');
    const result = await this.profiles.createQueryBuilder().insert().values(dto)
      .orIgnore().returning('staff_id').execute();
    if (!result.raw.length) throw new ConflictException('Staff profile already exists');
    return this.get(dto.staff_id);
  }

  async update(staff_id: number, dto: ProfileDto) {
    const result = await this.profiles.update({ staff_id }, dto);
    if (!result.affected) throw new NotFoundException('Staff profile not found');
    return this.profiles.findOneByOrFail({ staff_id });
  }

  async remove(staff_id: number) {
    let result;
    try {
      result = await this.profiles.delete({ staff_id });
    } catch (error) {
      // Appointments reference the profile and are kept as history, so the profile cannot be removed.
      if (error instanceof QueryFailedError && error.driverError.code === '23503') {
        throw new ConflictException('Staff profile has appointment history and cannot be deleted');
      }
      throw error;
    }
    if (!result.affected) throw new NotFoundException('Staff profile not found');
  }
}
