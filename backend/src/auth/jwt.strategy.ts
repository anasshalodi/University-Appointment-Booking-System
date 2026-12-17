import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Repository } from 'typeorm';
import { User } from '../users/user.entity';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: { sub: number; email: string }) {
    if (!Number.isSafeInteger(payload.sub) || payload.sub <= 0) throw new UnauthorizedException();
    const user = await this.users.findOneBy({ id: payload.sub, isActive: true });
    if (!user) throw new UnauthorizedException('Account is inactive or no longer exists');

    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role.name,
    };
  }
}
