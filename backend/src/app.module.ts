import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { databaseOptions } from './database.config';
import { HealthController } from './health.controller';
import { UsersModule } from './users/users.module';
import { StaffModule } from './staff/staff.module';
import { AppointmentsModule } from './appointments/appointments.module';
import { PermissionsModule } from './permissions/permissions.module';
import { SettingsModule } from './settings/settings.module';
import { NotificationsModule } from './notifications/notifications.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        ...databaseOptions(name => config.get<string>(name)),
        autoLoadEntities: true,
      }),
    }),
    AuthModule,
    UsersModule,
    StaffModule,
    AppointmentsModule,
    NotificationsModule,
    PermissionsModule,
    SettingsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
