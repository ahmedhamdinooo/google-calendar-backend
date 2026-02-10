import { Prisma } from '@prisma/client';
import { PaginationDto } from './pagination.dto';

export interface PaginateResult<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

/**
 * دالة عامة للـ pagination
 * @param modelCountFn function ترجع عدد العناصر الإجمالي
 * @param modelFindFn function ترجع عناصر الصفحة المطلوبة
 */
export async function paginate<T>(
  paginationDto: PaginationDto,
  modelCountFn: () => Promise<number>,
  modelFindFn: () => Promise<T[]>,
): Promise<PaginateResult<T>> {
  const { page = 1, limit = 10 } = paginationDto;
  const safePage = Math.max(page, 1);
  const safeLimit = Math.min(Math.max(limit, 1), 50);

  const [total, data] = await Promise.all([modelCountFn(), modelFindFn()]);

  return {
    data,
    meta: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit),
    },
  };
}

/**
 * دالة لإنشاء filter للـ Prisma based على search أو filter object
 */
export function buildPrismaFilters(
  search?: string,
  filter?: Record<string, any>,
  searchableFields: string[] = [],
): Prisma.EventWhereInput {
  const where: Prisma.EventWhereInput = {};

  if (search && searchableFields.length) {
    where.OR = searchableFields.map((field) => ({
      [field]: { contains: search, mode: 'insensitive' },
    }));
  }

  if (filter) {
    Object.assign(where, filter);
  }

  return where;
}

/**
 * دالة لترتيب النتائج
 */
export function buildPrismaSort(
  sortBy?: string,
  sortOrder?: 'asc' | 'desc',
): Record<string, 'asc' | 'desc'> {
  const order: Record<string, 'asc' | 'desc'> = {};
  order[sortBy ?? 'createdAt'] = sortOrder ?? 'desc';
  return order;
}
