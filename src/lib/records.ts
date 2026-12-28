import { z } from 'zod';

const id = z.string().min(1).max(256);
const number = z.number().int().positive();

const verse = z.object({
  id,
  number,
  modernMalay: z.string(),
  classicalMalay: z.string(),
  arabicText: z.string().optional(),
});

function uniqueIds(records: { id: string }[]) {
  return new Set(records.map(record => record.id)).size === records.length;
}

export const surahRecords = z.array(z.object({
  id,
  number,
  nameMalay: z.string().min(1),
  nameArabicRumi: z.string().min(1),
  nameMeaningMalay: z.string().trim().min(1).optional(),
  arabicEdition: z.literal('kfgqpc-hafs-v3').optional(),
  bismillah: z.string().optional(),
  verses: z.array(verse).refine(uniqueIds),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
})).refine(uniqueIds);

export const snapshotSchema = z.object({
  surahs: surahRecords,
  revision: z.number().int().nonnegative(),
});

export const sessionSnapshotSchema = snapshotSchema.extend({ isAdmin: z.boolean() });
