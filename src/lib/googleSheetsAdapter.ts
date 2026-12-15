import {
  type CleanedWhere,
  type CustomAdapter,
  type JoinConfig,
  createAdapterFactory,
} from 'better-auth/adapters';
import {
  appendSheetRow,
  deleteSheetRowsByIndices,
  getSheetRows,
  updateSheetRowByIndex,
  withTabLock,
} from './googleSheets';

function insensitiveCompare(a: unknown, b: unknown): boolean {
  if (typeof a === 'string' && typeof b === 'string') {
    return a.toLowerCase() === b.toLowerCase();
  }
  return a === b;
}

function insensitiveIn(recordVal: unknown, values: unknown[]): boolean {
  if (typeof recordVal !== 'string') return values.includes(recordVal);
  return values.some(
    (v) => typeof v === 'string' && recordVal.toLowerCase() === v.toLowerCase()
  );
}

function evalClause(record: Record<string, unknown>, clause: CleanedWhere): boolean {
  const { field, value, operator, mode = 'sensitive' } = clause;
  const recordVal = record[field];
  const isInsensitive =
    mode === 'insensitive' &&
    (typeof value === 'string' ||
      (Array.isArray(value) && value.every((v) => typeof v === 'string')));

  switch (operator) {
    case 'in':
      if (!Array.isArray(value)) return false;
      if (isInsensitive) return insensitiveIn(recordVal, value as unknown[]);
      return (value as unknown[]).includes(recordVal);
    case 'not_in':
      if (!Array.isArray(value)) return true;
      if (isInsensitive) return !insensitiveIn(recordVal, value as unknown[]);
      return !(value as unknown[]).includes(recordVal);
    case 'contains':
      if (typeof recordVal !== 'string' || typeof value !== 'string') return false;
      return isInsensitive
        ? recordVal.toLowerCase().includes(value.toLowerCase())
        : recordVal.includes(value);
    case 'starts_with':
      if (typeof recordVal !== 'string' || typeof value !== 'string') return false;
      return isInsensitive
        ? recordVal.toLowerCase().startsWith(value.toLowerCase())
        : recordVal.startsWith(value);
    case 'ends_with':
      if (typeof recordVal !== 'string' || typeof value !== 'string') return false;
      return isInsensitive
        ? recordVal.toLowerCase().endsWith(value.toLowerCase())
        : recordVal.endsWith(value);
    case 'ne':
      if (isInsensitive) return !insensitiveCompare(recordVal, value);
      if (value === null) return recordVal != null;
      return recordVal !== value;
    case 'gt':
      return value != null && recordVal != null && (recordVal as string | number) > (value as string | number);
    case 'gte':
      return value != null && recordVal != null && (recordVal as string | number) >= (value as string | number);
    case 'lt':
      return value != null && recordVal != null && (recordVal as string | number) < (value as string | number);
    case 'lte':
      return value != null && recordVal != null && (recordVal as string | number) <= (value as string | number);
    default:
      if (isInsensitive) return insensitiveCompare(recordVal, value);
      if (value === null) return recordVal == null;
      return recordVal === value;
  }
}

function matchesWhere(
  record: Record<string, unknown>,
  where?: CleanedWhere[]
): boolean {
  if (!where || where.length === 0) return true;
  let result = evalClause(record, where[0]);
  for (let i = 1; i < where.length; i++) {
    const clause = where[i];
    const clauseRes = evalClause(record, clause);
    if (clause.connector === 'OR') {
      result = result || clauseRes;
    } else {
      result = result && clauseRes;
    }
  }
  return result;
}

function applySelect(
  record: Record<string, unknown>,
  select: string[] | undefined,
  modelKey: string,
  getDefaultFieldName: (args: { model: string; field: string }) => string
): Record<string, unknown> {
  if (!select || select.length === 0) return record;
  return Object.fromEntries(
    Object.entries(record).filter(([key]) =>
      select.includes(getDefaultFieldName({ model: modelKey, field: key }))
    )
  );
}

async function attachJoins(
  records: Record<string, unknown>[],
  join: JoinConfig | undefined,
  getModelName: (model: string) => string
): Promise<Record<string, unknown>[]> {
  if (!join || Object.keys(join).length === 0 || records.length === 0) {
    return records;
  }

  const joinedEntries = await Promise.all(
    Object.entries(join).map(async ([joinModel, joinAttr]) => {
      const targetTable = getModelName(joinAttr.modelKey ?? joinModel);
      const { rows } = await getSheetRows<Record<string, unknown>>(targetTable);
      return {
        joinModel,
        joinAttr,
        rows: rows.map((r) => r.data),
      };
    })
  );

  return records.map((baseRecord) => {
    const withJoin: Record<string, unknown> = { ...baseRecord };
    for (const { joinModel, joinAttr, rows } of joinedEntries) {
      const matches = rows.filter(
        (jr) => jr[joinAttr.on.to] === baseRecord[joinAttr.on.from]
      );
      if (joinAttr.relation === 'one-to-one') {
        withJoin[joinModel] = matches[0] ?? null;
      } else {
        const limit = joinAttr.limit ?? 100;
        withJoin[joinModel] = matches.slice(0, limit);
      }
    }
    return withJoin;
  });
}

export function googleSheetsAdapter() {
  return createAdapterFactory({
    config: {
      adapterId: 'google-sheets',
      adapterName: 'Google Sheets Adapter',
      usePlural: true,
      supportsDates: false,
      supportsBooleans: true,
      supportsJSON: false,
      supportsArrays: false,
      supportsNumericIds: false,
    },
    adapter: ({ getFieldName, getDefaultFieldName, getModelName }): CustomAdapter => {
      return {
        create: async ({ model, data }) => {
          await appendSheetRow(model, data as Record<string, unknown>);
          return data;
        },

        findOne: async <T,>({
          model,
          modelKey = model,
          where,
          select,
          join,
        }: {
          model: string;
          modelKey?: string;
          where: CleanedWhere[];
          select?: string[];
          join?: JoinConfig;
        }): Promise<T | null> => {
          const { rows } = await getSheetRows<Record<string, unknown>>(model);
          const match = rows.find((entry) => matchesWhere(entry.data, where));
          if (!match) return null;

          const selected = applySelect(match.data, select, modelKey, getDefaultFieldName);
          const [joined] = await attachJoins([selected], join, getModelName);
          return joined as T;
        },

        findMany: async <T,>({
          model,
          modelKey = model,
          where,
          limit,
          select,
          sortBy,
          offset,
          join,
        }: {
          model: string;
          modelKey?: string;
          where?: CleanedWhere[];
          limit: number;
          select?: string[];
          sortBy?: { field: string; direction: 'asc' | 'desc' };
          offset?: number;
          join?: JoinConfig;
        }): Promise<T[]> => {
          const { rows } = await getSheetRows<Record<string, unknown>>(model);
          let matched = rows
            .map((r) => r.data)
            .filter((record) => matchesWhere(record, where));

          if (sortBy) {
            const sortField = getFieldName({ model: modelKey, field: sortBy.field });
            matched = [...matched].sort((a, b) => {
              const av = a[sortField];
              const bv = b[sortField];
              let cmp = 0;
              if (av == null && bv == null) cmp = 0;
              else if (av == null) cmp = -1;
              else if (bv == null) cmp = 1;
              else if (typeof av === 'number' && typeof bv === 'number') cmp = av - bv;
              else if (typeof av === 'boolean' && typeof bv === 'boolean') {
                cmp = av === bv ? 0 : av ? 1 : -1;
              } else {
                cmp = String(av).localeCompare(String(bv));
              }
              return sortBy.direction === 'asc' ? cmp : -cmp;
            });
          }

          if (offset !== undefined) matched = matched.slice(offset);
          if (limit !== undefined) matched = matched.slice(0, limit);

          const selected = matched.map((r) =>
            applySelect(r, select, modelKey, getDefaultFieldName)
          );
          const joined = await attachJoins(selected, join, getModelName);
          return joined as T[];
        },

        count: async ({ model, where }) => {
          const { rows } = await getSheetRows<Record<string, unknown>>(model);
          if (!where || where.length === 0) return rows.length;
          return rows.filter((entry) => matchesWhere(entry.data, where)).length;
        },

        update: async <T,>({
          model,
          where,
          update,
        }: {
          model: string;
          where: CleanedWhere[];
          update: T;
        }): Promise<T | null> => {
          if (!where || where.length === 0) return null;
          return withTabLock(model, async () => {
            const { headers, rows } = await getSheetRows<Record<string, unknown>>(model);
            const match = rows.find((entry) => matchesWhere(entry.data, where));
            if (!match) return null;

            const updated = {
              ...match.data,
              ...(update as Record<string, unknown>),
            };
            await updateSheetRowByIndex(model, match.rowIndex, updated, headers);
            return updated as T;
          });
        },

        updateMany: async ({ model, where, update }) => {
          return withTabLock(model, async () => {
            const { headers, rows } = await getSheetRows<Record<string, unknown>>(model);
            const matches = rows.filter((entry) => matchesWhere(entry.data, where));
            for (const entry of matches) {
              const updated = { ...entry.data, ...update };
              await updateSheetRowByIndex(model, entry.rowIndex, updated, headers);
            }
            return matches.length;
          });
        },

        delete: async ({ model, where }) => {
          if (!where || where.length === 0) return;
          await withTabLock(model, async () => {
            const { rows } = await getSheetRows<Record<string, unknown>>(model);
            const match = rows.find((entry) => matchesWhere(entry.data, where));
            if (match) {
              await deleteSheetRowsByIndices(model, [match.rowIndex]);
            }
          });
        },

        deleteMany: async ({ model, where }) => {
          return withTabLock(model, async () => {
            const { rows } = await getSheetRows<Record<string, unknown>>(model);
            const matchingIndices = rows
              .filter((entry) => matchesWhere(entry.data, where))
              .map((entry) => entry.rowIndex);
            await deleteSheetRowsByIndices(model, matchingIndices);
            return matchingIndices.length;
          });
        },

        consumeOne: async <T,>({
          model,
          where,
        }: {
          model: string;
          where: CleanedWhere[];
        }): Promise<T | null> => {
          return withTabLock(model, async () => {
            const { rows } = await getSheetRows<Record<string, unknown>>(model);
            const match = rows.find((entry) => matchesWhere(entry.data, where));
            if (!match) return null;
            await deleteSheetRowsByIndices(model, [match.rowIndex]);
            return match.data as T;
          });
        },
      };
    },
  });
}
