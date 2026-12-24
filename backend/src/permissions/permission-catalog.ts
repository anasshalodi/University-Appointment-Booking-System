import { RoleNames } from '../users/role.entity';

export const PermissionNames = {
  BROWSE_STAFF: 'staff.browse',
  BOOK: 'appointments.book',
  CANCEL: 'appointments.cancel',
  DECIDE: 'appointments.decide',
  MANAGE_AVAILABILITY: 'availability.manage',
  MANAGE_USERS: 'users.manage',
  MANAGE_STAFF: 'staff.manage',
  MANAGE_ROLES: 'roles.manage',
  MANAGE_SETTINGS: 'settings.manage',
} as const;

/**
 * Every permission, and the roles it can be given to. @Roles still decides which role may
 * reach an endpoint, so a permission can switch a feature off for a role but can never
 * give a role access to another role's features.
 */
export const permissionCatalog: { name: string; description: string; roles: string[] }[] = [
  { name: PermissionNames.BROWSE_STAFF, description: 'Search staff and see their open times', roles: [RoleNames.STUDENT] },
  { name: PermissionNames.BOOK, description: 'Request appointments', roles: [RoleNames.STUDENT] },
  { name: PermissionNames.CANCEL, description: 'Cancel their own appointments', roles: [RoleNames.STUDENT, RoleNames.STAFF] },
  { name: PermissionNames.DECIDE, description: 'Accept or reject appointment requests', roles: [RoleNames.STAFF] },
  { name: PermissionNames.MANAGE_AVAILABILITY, description: 'Change working hours and unavailable periods', roles: [RoleNames.STAFF] },
  { name: PermissionNames.MANAGE_USERS, description: 'Manage user accounts and their roles', roles: [RoleNames.ADMIN] },
  { name: PermissionNames.MANAGE_STAFF, description: 'Manage staff information', roles: [RoleNames.ADMIN] },
  { name: PermissionNames.MANAGE_ROLES, description: 'Change what each role can do', roles: [RoleNames.ADMIN] },
  { name: PermissionNames.MANAGE_SETTINGS, description: 'Change system settings', roles: [RoleNames.ADMIN] },
];
