
import {
    Injectable,
    BadRequestException,
    ForbiddenException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { CreateCongeDto } from './dto/create-conge.dto.js';
import { DecisionCongeDto } from './dto/decision-conge.dto.js';

@Injectable()
export class CongesService {
    constructor(private readonly prisma: PrismaService) { }

    async create(body: CreateCongeDto, user: any) {
        const startDate = new Date(`${body.startDate}T00:00:00.000Z`);
        const endDate = new Date(`${body.endDate}T00:00:00.000Z`);

        // Vérification des dates
        if (
            isNaN(startDate.getTime()) ||
            isNaN(endDate.getTime()) ||
            startDate > endDate
        ) {
            throw new BadRequestException('Dates de congé invalides.');
        }

        // Une demande ne peut pas commencer dans le passé.
        const today = new Date();
        today.setUTCHours(0, 0, 0, 0);

        if (startDate < today) {
            throw new BadRequestException(
                'La date de début du congé ne peut pas être dans le passé.',
            );
        }

        // Les congés annuels doivent être demandés au moins
        // 5 jours ouvrés avant leur date de début.
        if (body.type === 'ANNUAL') {
            let workingDaysBefore = 0;
            const dateToCheck = new Date(today);

            while (dateToCheck < startDate) {
                dateToCheck.setUTCDate(dateToCheck.getUTCDate() + 1);

                if (dateToCheck >= startDate) {
                    break;
                }

                const day = dateToCheck.getUTCDay();

                if (day !== 0 && day !== 6) {
                    workingDaysBefore++;
                }
            }

            if (workingDaysBefore < 5) {
                throw new BadRequestException(
                    'Les congés annuels doivent être demandés au moins 5 jours ouvrés à l’avance.',
                );
            }
        }

        // Une demande doit rester dans la même année civile.
        if (startDate.getUTCFullYear() !== endDate.getUTCFullYear()) {
            throw new BadRequestException(
                'Une demande doit être comprise dans une seule année civile.',
            );
        }

        // Vérification des périodes pour une demande sur une seule journée.
        if (
            startDate.getTime() === endDate.getTime() &&
            body.startPeriod === 'AFTERNOON' &&
            body.endPeriod === 'MORNING'
        ) {
            throw new BadRequestException(
                'La période de fin ne peut pas précéder la période de début.',
            );
        }

        const totalHalfDays = this.calculateWorkingHalfDays(
            startDate,
            endDate,
            body.startPeriod,
            body.endPeriod,
        );

        if (totalHalfDays === 0) {
            throw new BadRequestException(
                'La période ne contient aucun jour ouvré.',
            );
        }

        // Vérification des demandes déjà présentes sur cette période.
        const overlappingRequest = await this.prisma.leaveRequest.findFirst({
            where: {
                userId: user.userId,
                status: {
                    in: ['PENDING_SERVICE', 'PENDING_HR', 'APPROVED'],
                },
                startDate: { lte: endDate },
                endDate: { gte: startDate },
            },
        });

        if (overlappingRequest) {
            throw new BadRequestException(
                'Vous avez déjà une demande sur cette période.',
            );
        }

        const year = startDate.getUTCFullYear();

        const balance = await this.getOrCreateBalanceForYear(user.userId, year);

        // Récupération des demandes qui consomment déjà le solde.
        const existingRequests = await this.prisma.leaveRequest.findMany({
            where: {
                userId: user.userId,
                type: body.type,
                status: {
                    in: [
                        'PENDING_SERVICE',
                        'PENDING_HR',
                        'APPROVED',
                        'INTERRUPTED',
                    ],
                },
                startDate: {
                    gte: new Date(`${year}-01-01T00:00:00.000Z`),
                    lt: new Date(`${year + 1}-01-01T00:00:00.000Z`),
                },
            },
            select: {
                totalHalfDays: true,
                startDate: true,
                endDate: true,
                startPeriod: true,
                endPeriod: true,
            },
        });

        const alreadyReserved = existingRequests.reduce(
            (total, request) => total + request.totalHalfDays,
            0,
        );

        if (body.type === 'ANNUAL') {
            const eligibleReserved = existingRequests.reduce(
                (total, request) =>
                    total +
                    this.calculateCarryoverConsumedHalfDays(request),
                0,
            );

            const carryoverUsed = Math.min(
                balance.carryoverHalfDays,
                eligibleReserved,
            );

            const annualReserved = alreadyReserved - carryoverUsed;

            const remainingAnnual =
                balance.annualHalfDays - annualReserved;

            const remainingCarryover =
                balance.carryoverHalfDays - carryoverUsed;

            const eligibleForNewRequest =
                this.calculateCarryoverEligibleHalfDays(
                    startDate,
                    endDate,
                    body.startPeriod,
                    body.endPeriod,
                );

            const carryoverForNewRequest = Math.min(
                eligibleForNewRequest,
                remainingCarryover,
            );

            const annualForNewRequest =
                totalHalfDays - carryoverForNewRequest;

            if (annualForNewRequest > remainingAnnual) {
                throw new BadRequestException(
                    'Solde de congés annuels insuffisant.',
                );
            }
        } else {
            const remainingHalfDays =
                balance.exceptionalHalfDays - alreadyReserved;

            if (totalHalfDays > remainingHalfDays) {
                throw new BadRequestException(
                    `Solde insuffisant. Il vous reste ${Math.max(0, remainingHalfDays) / 2} jour(s).`,
                );
            }
        }

        // Enregistrement de la demande.
        return this.prisma.leaveRequest.create({
            data: {
                type: body.type,
                status:
                    user.role === 'AGENT'
                        ? 'PENDING_SERVICE'
                        : 'PENDING_HR',
                startDate,
                endDate,
                startPeriod: body.startPeriod,
                endPeriod: body.endPeriod,
                reason: body.reason,
                totalHalfDays,
                userId: user.userId,
                requestedHalfDays: totalHalfDays,
            },
        });
    }

    calculateWorkingHalfDays(
        startDate: Date,
        endDate: Date,
        startPeriod: string,
        endPeriod: string,
    ): number {
        let totalHalfDays = 0;
        const currentDate = new Date(startDate);

        while (currentDate <= endDate) {
            const dayOfWeek = currentDate.getUTCDay();

            if (dayOfWeek !== 0 && dayOfWeek !== 6) {
                const isFirstDay =
                    currentDate.getTime() === startDate.getTime();

                const isLastDay =
                    currentDate.getTime() === endDate.getTime();

                if (isFirstDay && isLastDay) {
                    totalHalfDays +=
                        startPeriod === endPeriod ? 1 : 2;
                } else if (isFirstDay) {
                    totalHalfDays += startPeriod === 'AFTERNOON' ? 1 : 2;
                } else if (isLastDay) {
                    totalHalfDays += endPeriod === 'MORNING' ? 1 : 2;
                } else {
                    totalHalfDays += 2;
                }
            }

            currentDate.setUTCDate(currentDate.getUTCDate() + 1);
        }

        return totalHalfDays;
    }

    // Afficher les demandes de congé de l'agent connecté.
    async findMyRequests(userId: string) {
        return this.prisma.leaveRequest.findMany({
            where: { userId },
            orderBy: {
                createdAt: 'desc',
            },
        });
    }

    async findPendingForChief(user: any) {
        if (user.role !== 'SERVICE_CHIEF') {
            throw new ForbiddenException(
                'Seul un chef de service peut consulter ces demandes.',
            );
        }

        return this.prisma.leaveRequest.findMany({
            where: {
                status: 'PENDING_SERVICE',
                user: {
                    serviceId: user.serviceId,
                    isActive: true,
                },
            },
            include: {
                user: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        email: true,
                    },
                },
            },
            orderBy: { createdAt: 'asc' },
        });
    }

    async findPendingForHR(user: any) {
        if (user.role !== 'HR_MANAGER') {
            throw new ForbiddenException(
                'Seul un responsable RH peut consulter ces demandes.',
            );
        }

        return this.prisma.leaveRequest.findMany({
            where: { status: 'PENDING_HR' },
            include: {
                user: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        email: true,
                        service: { select: { id: true, name: true } },
                    },
                },
            },
            orderBy: { createdAt: 'asc' },
        });
    }

    async findApprovedForHR(user: any) {
        if (user.role !== 'HR_MANAGER') {
            throw new ForbiddenException(
                'Seul un responsable RH peut consulter ces demandes.',
            );
        }

        return this.prisma.leaveRequest.findMany({
            where: { status: 'APPROVED' },
            include: {
                user: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        email: true,
                        service: { select: { id: true, name: true } },
                    },
                },
            },
            orderBy: { startDate: 'asc' },
        });
    }

    async findDecisionHistoryForHR(user: any) {
        if (user.role !== 'HR_MANAGER') {
            throw new ForbiddenException(
                'Seul un responsable RH peut consulter cet historique.',
            );
        }

        return this.prisma.leaveApproval.findMany({
            include: {
                approver: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                    },
                },
                leaveRequest: {
                    include: {
                        user: {
                            select: {
                                firstName: true,
                                lastName: true,
                                service: { select: { name: true } },
                            },
                        },
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });
    }

    // Permettre à un agent d'annuler sa demande avant le début du congé.
    async cancelRequest(requestId: string, user: any) {
        const request = await this.prisma.leaveRequest.findUnique({
            where: { id: requestId },
        });

        if (!request) {
            throw new BadRequestException('Demande de congé introuvable.');
        }

        if (request.userId !== user.userId) {
            throw new BadRequestException(
                'Vous ne pouvez annuler que vos propres demandes.',
            );
        }

        if (
            request.status !== 'PENDING_SERVICE' &&
            request.status !== 'PENDING_HR' &&
            request.status !== 'APPROVED'
        ) {
            throw new BadRequestException(
                'Cette demande ne peut plus être annulée.',
            );
        }

        const today = new Date();
        today.setUTCHours(0, 0, 0, 0);

        if (request.startDate <= today) {
            throw new BadRequestException(
                'Vous ne pouvez plus annuler un congé déjà commencé.',
            );
        }

        return this.prisma.leaveRequest.update({
            where: { id: requestId },
            data: {
                status: 'CANCELLED',
            },
        });
    }

    // Le chef de service traite les demandes de son service.
    async decideByChief(
        requestId: string,
        body: DecisionCongeDto,
        user: any,
    ) {
        const request = await this.prisma.leaveRequest.findUnique({
            where: { id: requestId },
            include: {
                user: true,
            },
        });

        if (!request) {
            throw new BadRequestException('Demande de congé introuvable.');
        }

        if (request.status !== 'PENDING_SERVICE') {
            throw new BadRequestException(
                'Cette demande a déjà été traitée par le chef de service.',
            );
        }

        if (request.user.serviceId !== user.serviceId) {
            throw new BadRequestException(
                'Vous ne pouvez traiter que les demandes de votre service.',
            );
        }

        if (request.userId === user.userId) {
            throw new BadRequestException(
                'Vous ne pouvez pas valider votre propre demande.',
            );
        }

        if (user.role !== 'SERVICE_CHIEF') {
            throw new BadRequestException(
                'Seul le chef de service peut effectuer cette action.',
            );
        }
        if (body.action === 'REJECTED' && !body.comment?.trim()) {
            throw new BadRequestException(
                'Un motif est obligatoire pour refuser une demande.',
            );
        }

        return this.prisma.$transaction(async (tx) => {
            const updatedRequest = await tx.leaveRequest.update({
                where: { id: requestId },
                data: {
                    status:
                        body.action === 'APPROVED'
                            ? 'PENDING_HR'
                            : 'REJECTED',
                },
            });

            await tx.leaveApproval.create({
                data: {
                    action: body.action,
                    comment: body.comment,
                    step: 'SERVICE_CHIEF',
                    leaveRequestId: requestId,
                    approverId: user.userId,
                },
            });

            return updatedRequest;
        });
    }

    // Les RH effectuent la validation finale.
    async decideByHR(
        requestId: string,
        body: DecisionCongeDto,
        user: any,
    ) {
        const request = await this.prisma.leaveRequest.findUnique({
            where: { id: requestId },
            include: {
                user: true,
            },
        });

        if (!request) {
            throw new BadRequestException('Demande de congé introuvable.');
        }

        if (request.status !== 'PENDING_HR') {
            throw new BadRequestException(
                'Cette demande n’est pas en attente de validation RH.',
            );
        }

        if (request.userId === user.userId) {
            throw new BadRequestException(
                'Vous ne pouvez pas valider votre propre demande.',
            );
        }

        if (user.role !== 'HR_MANAGER') {
            throw new BadRequestException(
                'Seul un responsable RH peut effectuer cette action.',
            );
        }

        if (body.action === 'REJECTED' && !body.comment?.trim()) {
            throw new BadRequestException(
                'Un motif est obligatoire pour refuser une demande.',
            );
        }



        return this.prisma.$transaction(async (tx) => {
            // Verrouiller la demande pour empêcher deux décisions simultanées.
            await tx.$queryRaw`
                SELECT "id"
                FROM "LeaveRequest"
                WHERE "id" = ${requestId}
                FOR UPDATE`;

            // Vérifier à nouveau le statut après obtention du verrou.
            const currentRequest = await tx.leaveRequest.findUnique({
                where: { id: requestId },
            });

            if (!currentRequest || currentRequest.status !== 'PENDING_HR') {
                throw new BadRequestException(
                    'Cette demande a déjà été traitée ou n’est plus en attente de validation RH.',
                );
            }

            if (body.action === 'APPROVED') {
                // Verrouiller le service pour éviter les validations simultanées.
                await tx.$queryRaw`
                    SELECT "id"
                    FROM "Service"
                    WHERE "id" = ${request.user.serviceId}
                    FOR UPDATE
                `;

                // Recalculer les effectifs après avoir obtenu le verrou.
                const serviceUsers = await tx.user.findMany({
                    where: {
                        serviceId: request.user.serviceId,
                        isActive: true,
                    },
                    select: { id: true },
                });

                const maximumAbsent = Math.floor(serviceUsers.length / 2);

                if (maximumAbsent < 1) {
                    throw new BadRequestException(
                        'Ce service ne dispose pas d’effectif suffisant pour autoriser une absence.',
                    );
                }

                // Recharger les absences déjà approuvées.
                const serviceRequests = await tx.leaveRequest.findMany({
                    where: {
                        userId: { in: serviceUsers.map((agent) => agent.id) },
                        status: 'APPROVED',
                        startDate: { lte: request.endDate },
                        endDate: { gte: request.startDate },
                    },
                    select: {
                        userId: true,
                        startDate: true,
                        endDate: true,
                        startPeriod: true,
                        endPeriod: true,
                    },
                });

                // Vérifier les absences pour chaque demi-journée ouvrée.
                const currentDate = new Date(request.startDate);

                while (currentDate <= request.endDate) {
                    const day = currentDate.getUTCDay();

                    if (day !== 0 && day !== 6) {
                        const isFirstDay =
                            currentDate.getTime() === request.startDate.getTime();

                        const isLastDay =
                            currentDate.getTime() === request.endDate.getTime();

                        const requestedPeriods: string[] = [];

                        if (!isFirstDay || request.startPeriod === 'MORNING') {
                            requestedPeriods.push('MORNING');
                        }

                        if (!isLastDay || request.endPeriod === 'AFTERNOON') {
                            requestedPeriods.push('AFTERNOON');
                        }

                        for (const period of ['MORNING', 'AFTERNOON']) {
                            const absentIds = new Set(
                                serviceRequests
                                    .filter((leave) => {
                                        const isOnDate =
                                            leave.startDate <= currentDate &&
                                            leave.endDate >= currentDate;

                                        if (!isOnDate) {
                                            return false;
                                        }

                                        const firstDay =
                                            currentDate.getTime() ===
                                            leave.startDate.getTime();

                                        const lastDay =
                                            currentDate.getTime() ===
                                            leave.endDate.getTime();

                                        const morningAbsent =
                                            !firstDay ||
                                            leave.startPeriod === 'MORNING';

                                        const afternoonAbsent =
                                            !lastDay ||
                                            leave.endPeriod === 'AFTERNOON';

                                        return period === 'MORNING'
                                            ? morningAbsent
                                            : afternoonAbsent;
                                    })
                                    .map((leave) => leave.userId),
                            );

                            if (requestedPeriods.includes(period)) {
                                absentIds.add(request.userId);
                            }

                            if (absentIds.size > maximumAbsent) {
                                throw new BadRequestException(
                                    `La limite de 50 % d'absences serait dépassée le ${currentDate.toISOString().slice(0, 10)} (${period}).`,
                                );
                            }
                        }
                    }

                    currentDate.setUTCDate(currentDate.getUTCDate() + 1);
                }
            }

            const updatedRequest = await tx.leaveRequest.update({
                where: { id: requestId },
                data: {
                    status: body.action === 'APPROVED' ? 'APPROVED' : 'REJECTED',
                },
            });

            await tx.leaveApproval.create({
                data: {
                    action: body.action,
                    comment: body.comment,
                    step: 'HR_MANAGER',
                    leaveRequestId: requestId,
                    approverId: user.userId,
                },
            });

            return updatedRequest;
        });
    }

    // Permettre aux RH d'interrompre un congé en cours.
    async interruptRequest(
        requestId: string,
        comment: string,
        user: any,
    ) {
        if (user.role !== 'HR_MANAGER') {
            throw new BadRequestException(
                'Seul un responsable RH peut interrompre un congé.',
            );
        }

        if (!comment?.trim()) {
            throw new BadRequestException(
                'Un motif est obligatoire pour interrompre un congé.',
            );
        }

        const request = await this.prisma.leaveRequest.findUnique({
            where: { id: requestId },
        });

        if (!request) {
            throw new BadRequestException('Demande de congé introuvable.');
        }

        if (request.status !== 'APPROVED') {
            throw new BadRequestException(
                'Seul un congé approuvé peut être interrompu.',
            );
        }

        const today = new Date();
        today.setUTCHours(0, 0, 0, 0);

        if (request.startDate > today || request.endDate < today) {
            throw new BadRequestException(
                'Ce congé ne peut pas être interrompu car il n’est pas en cours.',
            );
        }

        // Calculer les demi-journées réellement prises avant aujourd'hui.
        let takenHalfDays = 0;
        const currentDate = new Date(request.startDate);

        while (currentDate < today) {
            const day = currentDate.getUTCDay();

            if (day !== 0 && day !== 6) {
                const isFirstDay =
                    currentDate.getTime() === request.startDate.getTime();

                takenHalfDays +=
                    isFirstDay && request.startPeriod === 'AFTERNOON' ? 1 : 2;
            }

            currentDate.setUTCDate(currentDate.getUTCDate() + 1);
        }

        // Ajouter la demi-journée du jour si elle a déjà été prise.
        const todayIsWorkingDay =
            today.getUTCDay() !== 0 && today.getUTCDay() !== 6;

        if (todayIsWorkingDay) {
            const isFirstDay =
                today.getTime() === request.startDate.getTime();

            if (isFirstDay) {
                if (request.startPeriod === 'MORNING') {
                    takenHalfDays += 1;
                }
            } else {
                takenHalfDays += 1;
            }
        }

        return this.prisma.$transaction(async (tx) => {
            const updatedRequest = await tx.leaveRequest.update({
                where: { id: requestId },
                data: {
                    status: 'INTERRUPTED',
                    totalHalfDays: takenHalfDays,
                },
            });

            await tx.leaveApproval.create({
                data: {
                    action: 'INTERRUPTED',
                    comment,
                    step: 'HR_MANAGER',
                    leaveRequestId: requestId,
                    approverId: user.userId,
                },
            });

            return updatedRequest;
        });
    }

    // Afficher le planning des absences du service.
    async getServicePlanning(user: any) {
        if (user.role !== 'SERVICE_CHIEF') {
            throw new ForbiddenException(
                'Seul le chef de service peut consulter ce planning.',
            );
        }

        const today = new Date();
        today.setUTCHours(0, 0, 0, 0);

        return this.prisma.leaveRequest.findMany({
            where: {
                user: {
                    serviceId: user.serviceId,
                    isActive: true,
                },
                status: {
                    in: ['PENDING_SERVICE', 'PENDING_HR', 'APPROVED'],
                },
                endDate: {
                    gte: today,
                },
            },
            select: {
                id: true,
                type: true,
                status: true,
                startDate: true,
                endDate: true,
                startPeriod: true,
                endPeriod: true,
                totalHalfDays: true,
                user: {
                    select: {
                        firstName: true,
                        lastName: true,
                        email: true,
                    },
                },
            },
            orderBy: {
                startDate: 'asc',
            },
        });
    }

    // Consulter le solde de congés de l'agent connecté.

    async getMyBalance(userId: string) {
        const today = new Date();
        const year = today.getUTCFullYear();

        const balance = await this.getOrCreateBalanceForYear(userId, year);

        const requests = await this.prisma.leaveRequest.findMany({
            where: {
                userId,
                status: {
                    in: [
                        'PENDING_SERVICE',
                        'PENDING_HR',
                        'APPROVED',
                        'INTERRUPTED',
                    ],
                },
                startDate: {
                    gte: new Date(`${year}-01-01T00:00:00.000Z`),
                    lt: new Date(`${year + 1}-01-01T00:00:00.000Z`),
                },
            },
            select: {
                type: true,
                totalHalfDays: true,
                startDate: true,
                endDate: true,
                startPeriod: true,
                endPeriod: true,
            },
        });

        const annualRequests = requests.filter(
            (request) => request.type === 'ANNUAL',
        );

        const exceptionalRequests = requests.filter(
            (request) => request.type === 'EXCEPTIONAL',
        );

        const annualReserved = annualRequests.reduce(
            (total, request) => total + request.totalHalfDays,
            0,
        );

        const eligibleReserved = annualRequests.reduce(
            (total, request) =>
                total +
                this.calculateCarryoverConsumedHalfDays(request),
            0,
        );

        const carryoverUsed = Math.min(
            balance.carryoverHalfDays,
            eligibleReserved,
        );

        const annualDaysReserved = annualReserved - carryoverUsed;

        const march31 = new Date(
            `${year}-03-31T00:00:00.000Z`,
        );

        const carryoverRemaining =
            today <= march31
                ? balance.carryoverHalfDays - carryoverUsed
                : 0;

        const annualRemaining = Math.max(
            0,
            balance.annualHalfDays - annualDaysReserved,
        );

        const exceptionalReserved = exceptionalRequests.reduce(
            (total, request) => total + request.totalHalfDays,
            0,
        );

        return {
            year,
            annual: {
                grantedDays: balance.annualHalfDays / 2,
                carryoverDays: balance.carryoverHalfDays / 2,
                carryoverUsedDays: carryoverUsed / 2,
                carryoverRemainingDays: carryoverRemaining / 2,
                reservedDays: annualDaysReserved / 2,
                remainingDays: (annualRemaining + carryoverRemaining) / 2,
            },
            exceptional: {
                grantedDays: balance.exceptionalHalfDays / 2,
                reservedDays: exceptionalReserved / 2,
                remainingDays: Math.max(
                    0,
                    balance.exceptionalHalfDays - exceptionalReserved,
                ) / 2,
            },
        };
    }

    private async getOrCreateBalanceForYear(userId: string, year: number) {
        const previousYear = year - 1;
        const previousBalance = await this.prisma.leaveBalance.findUnique({
            where: {
                userId_year: {
                    userId,
                    year: previousYear,
                },
            },
            select: {
                annualHalfDays: true,
                carryoverHalfDays: true,
            },
        });

        const previousYearRequests = await this.prisma.leaveRequest.findMany({
            where: {
                userId,
                type: 'ANNUAL',
                status: { in: ['APPROVED', 'INTERRUPTED'] },
                startDate: {
                    gte: new Date(`${previousYear}-01-01T00:00:00.000Z`),
                    lt: new Date(`${year}-01-01T00:00:00.000Z`),
                },
            },
            select: {
                totalHalfDays: true,
                startDate: true,
                endDate: true,
                startPeriod: true,
                endPeriod: true,
            },
        });

        const previousYearConsumed = previousYearRequests.reduce(
            (total, request) => total + request.totalHalfDays,
            0,
        );

        const eligiblePreviousYearConsumed = previousYearRequests.reduce(
            (total, request) =>
                total +
                this.calculateCarryoverConsumedHalfDays(request),
            0,
        );

        const previousCarryoverUsed = Math.min(
            previousBalance?.carryoverHalfDays ?? 0,
            eligiblePreviousYearConsumed,
        );
        const previousAnnualConsumed = Math.max(
            0,
            previousYearConsumed - previousCarryoverUsed,
        );
        const previousAnnualGranted =
            previousBalance?.annualHalfDays ?? 50;
        const carryoverHalfDays = Math.min(
            20,
            Math.max(0, previousAnnualGranted - previousAnnualConsumed),
        );

        return this.prisma.leaveBalance.upsert({
            where: {
                userId_year: { userId, year },
            },
            update: { carryoverHalfDays },
            create: {
                userId,
                year,
                annualHalfDays: 50,
                carryoverHalfDays,
                exceptionalHalfDays: 20,
            },
        });
    }

    private calculateCarryoverConsumedHalfDays(request: {
        totalHalfDays: number;
        startDate: Date;
        endDate: Date;
        startPeriod: string;
        endPeriod: string;
    }): number {
        return Math.min(
            request.totalHalfDays,
            this.calculateCarryoverEligibleHalfDays(
                request.startDate,
                request.endDate,
                request.startPeriod,
                request.endPeriod,
            ),
        );
    }

    private calculateCarryoverEligibleHalfDays(
        startDate: Date,
        endDate: Date,
        startPeriod: string,
        endPeriod: string,
    ): number {
        const march31 = new Date(
            `${startDate.getUTCFullYear()}-03-31T00:00:00.000Z`,
        );

        if (startDate > march31) {
            return 0;
        }

        const effectiveEndDate = endDate > march31 ? march31 : endDate;

        let total = 0;
        const currentDate = new Date(startDate);

        while (currentDate <= effectiveEndDate) {
            const day = currentDate.getUTCDay();

            if (day !== 0 && day !== 6) {
                const isFirstDay =
                    currentDate.getTime() === startDate.getTime();

                const isLastDay =
                    currentDate.getTime() === effectiveEndDate.getTime();

                if (isFirstDay && isLastDay) {
                    total += startPeriod === endPeriod ? 1 : 2;
                } else if (isFirstDay) {
                    total += startPeriod === 'AFTERNOON' ? 1 : 2;
                } else if (isLastDay) {
                    total += endPeriod === 'MORNING' ? 1 : 2;
                } else {
                    total += 2;
                }
            }

            currentDate.setUTCDate(currentDate.getUTCDate() + 1);
        }

        return total;
    }


}
