import {
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class ServicesService {
    constructor(private readonly prisma: PrismaService) { }

    // Récupérer la liste des services.
    async findAll() {
        return this.prisma.service.findMany({
            select: {
                id: true,
                name: true,
            },
            orderBy: {
                name: 'asc',
            },
        });
    }

    async assignSubstitute(
        chiefId: string,
        data: {
            substituteId: string;
            startDate: string;
            endDate: string;
        },
    ) {
        const chief = await this.prisma.user.findUnique({
            where: { id: chiefId },
        });

        if (!chief || chief.role !== 'SERVICE_CHIEF') {
            throw new ForbiddenException('Seul un chef de service peut désigner un remplaçant.');
        }

        if (chiefId === data.substituteId) {
            throw new BadRequestException('Vous ne pouvez pas vous désigner vous-même.');
        }

        const substitute = await this.prisma.user.findUnique({
            where: { id: data.substituteId },
        });

        if (
            !substitute ||
            !substitute.isActive ||
            substitute.serviceId !== chief.serviceId ||
            substitute.role !== 'AGENT'
        ) {
            throw new BadRequestException('Le remplaçant doit être un agent actif de votre service.');
        }

        const startDate = new Date(`${data.startDate}T00:00:00.000Z`);
        const endDate = new Date(`${data.endDate}T00:00:00.000Z`);

        if (
            Number.isNaN(startDate.getTime()) ||
            Number.isNaN(endDate.getTime()) ||
            startDate > endDate
        ) {
            throw new BadRequestException('Les dates du remplacement sont invalides.');
        }

        const existing = await this.prisma.substituteAssignment.findFirst({
            where: {
                chiefId,
                startDate: { lte: endDate },
                endDate: { gte: startDate },
            },
        });

        if (existing) {
            throw new BadRequestException('Un remplacement existe déjà sur cette période.');
        }

        return this.prisma.substituteAssignment.create({
            data: {
                chiefId,
                substituteId: data.substituteId,
                startDate,
                endDate,
            },
            include: {
                substitute: {
                    select: { id: true, firstName: true, lastName: true },
                },
            },
        });
    }

    async findMySubstitutes(chiefId: string) {
        return this.prisma.substituteAssignment.findMany({
            where: { chiefId },
            include: {
                substitute: {
                    select: { id: true, firstName: true, lastName: true },
                },
            },
            orderBy: { startDate: 'asc' },
        });
    }

    async findMyServiceAgents(chiefId: string) {
        const chief = await this.prisma.user.findUnique({
            where: { id: chiefId },
        });

        if (!chief || chief.role !== 'SERVICE_CHIEF') {
            throw new ForbiddenException(
                'Seul un chef de service peut consulter les agents de son service.',
            );
        }

        return this.prisma.user.findMany({
            where: {
                serviceId: chief.serviceId,
                role: 'AGENT',
                isActive: true,
            },
            select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
            },
            orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
        });
    }

}
