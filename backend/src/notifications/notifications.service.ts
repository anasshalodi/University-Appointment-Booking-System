import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Notification } from './notification.entity';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private notifications: Repository<Notification>,
  ) {}

  // Create a notification
  create(recipient_id: number, appointment_id: number, message: string) {
    const notification = this.notifications.create({
      recipient_id,
      appointment_id,
      message,
    });

    return this.notifications.save(notification);
  }

  // Get all notifications for a specific user
  findAll(recipient_id: number) {
    return this.notifications.find({
      where: { recipient_id },
      order: { created_at: 'DESC' },
    });
  }

  // Mark a notification as read
  async markAsRead(id: number, recipient_id: number) {
    const notification = await this.notifications.findOne({
      where: { id, recipient_id },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    notification.is_read = true;
    return this.notifications.save(notification);
  }
}