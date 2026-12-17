import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const requiredPasswords = ['DEMO_PASSWORD_AGENT', 'DEMO_PASSWORD_CHIEF', 'DEMO_PASSWORD_HR'];
const missingPasswords = requiredPasswords.filter((name) => !process.env[name]?.trim());

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL est requis.');
}

if (missingPasswords.length > 0) {
  throw new Error(`Variables de mot de passe demo requises : ${missingPasswords.join(', ')}`);
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  const agentService = await prisma.service.upsert({
    where: { name: 'Direction Informatique' },
    update: {},
    create: { name: 'Direction Informatique' },
  });

  const rhService = await prisma.service.upsert({
    where: { name: 'Direction des Ressources Humaines' },
    update: {},
    create: { name: 'Direction des Ressources Humaines' },
  });

  const accounts = [
    {
      email: 'agent.demo@administration.test',
      firstName: 'Amadou',
      lastName: 'Diallo',
      role: 'AGENT',
      password: process.env.DEMO_PASSWORD_AGENT,
      serviceId: agentService.id,
    },
    {
      email: 'chef.demo@administration.test',
      firstName: 'Awa',
      lastName: 'Sow',
      role: 'SERVICE_CHIEF',
      password: process.env.DEMO_PASSWORD_CHIEF,
      serviceId: agentService.id,
    },
    {
      email: 'rh.demo@administration.test',
      firstName: 'Mamadou',
      lastName: 'Ba',
      role: 'HR_MANAGER',
      password: process.env.DEMO_PASSWORD_HR,
      serviceId: rhService.id,
    },
  ];

  for (const account of accounts) {
    const passwordHash = await bcrypt.hash(account.password, 10);
    const resetPassword = process.env.DEMO_RESET_PASSWORDS === 'true';

    await prisma.user.upsert({
      where: { email: account.email },
      update: resetPassword ? { passwordHash } : {},
      create: {
        email: account.email,
        firstName: account.firstName,
        lastName: account.lastName,
        role: account.role,
        passwordHash,
        serviceId: account.serviceId,
      },
    });
  }

  console.log('Comptes de demonstration prêts.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
