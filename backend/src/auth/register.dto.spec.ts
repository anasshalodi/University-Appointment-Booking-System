import { ArgumentMetadata, BadRequestException, ValidationPipe } from '@nestjs/common';
import { CreateUserDto } from '../users/dto/user.dto';
import { RegisterDto } from './dto/register.dto';

const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });
const body = (metatype: ArgumentMetadata['metatype']): ArgumentMetadata => ({ type: 'body', metatype });
const valid = { fullName: 'Lina Haddad', email: 'lina@uni.edu', password: 'Passw0rd!' };

describe('Registration input validation', () => {
  it('accepts a normal student registration', async () => {
    await expect(pipe.transform(valid, body(RegisterDto))).resolves.toMatchObject(valid);
  });

  it('rejects a roleId in public registration, so users cannot choose their own role', async () => {
    await expect(pipe.transform({ ...valid, roleId: 3 }, body(RegisterDto)))
      .rejects.toThrow(BadRequestException);
  });

  it('rejects a short password', async () => {
    await expect(pipe.transform({ ...valid, password: 'short' }, body(RegisterDto)))
      .rejects.toThrow(BadRequestException);
  });

  it('allows an administrator to set roleId only through the admin user DTO', async () => {
    await expect(pipe.transform({ ...valid, roleId: 2 }, body(CreateUserDto)))
      .resolves.toMatchObject({ roleId: 2 });
  });
});
