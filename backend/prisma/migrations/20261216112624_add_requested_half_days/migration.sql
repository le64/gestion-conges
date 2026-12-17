/*
  Warnings:

  - Added the required column `requestedHalfDays` to the `LeaveRequest` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "LeaveRequest" ADD COLUMN     "requestedHalfDays" INTEGER NOT NULL;
