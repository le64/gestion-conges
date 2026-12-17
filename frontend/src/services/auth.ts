export interface StoredUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: 'AGENT' | 'SERVICE_CHIEF' | 'HR_MANAGER';
  serviceId: string;
}

export function readStoredUser(): StoredUser | null {
  const storedUser = localStorage.getItem('user');

  if (!storedUser) {
    return null;
  }

  try {
    const user: unknown = JSON.parse(storedUser);
    if (
      typeof user === 'object' &&
      user !== null &&
      'id' in user &&
      typeof user.id === 'string' &&
      'firstName' in user &&
      typeof user.firstName === 'string' &&
      'lastName' in user &&
      typeof user.lastName === 'string' &&
      'email' in user &&
      typeof user.email === 'string' &&
      'serviceId' in user &&
      typeof user.serviceId === 'string' &&
      'role' in user &&
      (user.role === 'AGENT' ||
        user.role === 'SERVICE_CHIEF' ||
        user.role === 'HR_MANAGER')
    ) {
      return {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        serviceId: user.serviceId,
      };
    }
  } catch {
    return null;
  }

  return null;
}
