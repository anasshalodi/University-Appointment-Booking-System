import { FindOperator, ObjectLiteral, QueryFailedError, Repository } from 'typeorm';

/**
 * In-memory stand-in for TypeORM repositories and the EntityManager. Unit tests use it
 * so they run without PostgreSQL. It supports only the query shapes this project uses:
 * equality, LessThan, MoreThan and In, plus unique-column checks and hidden columns.
 */
type Entity = abstract new (...args: never[]) => object;
type Row = Record<string, any>;

const primaryKeyNames: Record<string, string> = { Appointment: 'appointment_id', StaffProfile: 'staff_id' };
const hiddenColumns: Record<string, string[]> = { User: ['passwordHash'] };
// Column defaults that the database applies when a value is not given.
const columnDefaults: Record<string, Row> = {
  User: { isActive: true },
  Appointment: { status: 'Pending' },
  UnavailablePeriod: { reason: '' },
};

const primaryKeyOf = (entity: Entity) => primaryKeyNames[entity.name] ?? 'id';

const compare = (a: unknown, b: unknown): number => {
  const x = (a instanceof Date ? a.getTime() : a) as number | string;
  const y = (b instanceof Date ? b.getTime() : b) as number | string;
  return x < y ? -1 : x > y ? 1 : 0;
};

const matchesCondition = (actual: unknown, condition: unknown): boolean => {
  if (condition instanceof FindOperator) {
    const value = condition.value as unknown;
    switch (condition.type) {
      case 'lessThan': return compare(actual, value) < 0;
      case 'moreThan': return compare(actual, value) > 0;
      case 'equal': return compare(actual, value) === 0;
      case 'in': return (value as unknown[]).some(item => compare(actual, item) === 0);
      default: throw new Error(`Fake database does not support the ${condition.type} operator`);
    }
  }
  if (condition !== null && typeof condition === 'object' && !(condition instanceof Date)) {
    throw new Error('Fake database does not support nested where clauses');
  }
  return compare(actual, condition) === 0;
};

const matches = (row: Row, where: Row) =>
  Object.entries(where).every(([key, condition]) => matchesCondition(row[key], condition));

const uniqueViolation = () =>
  new QueryFailedError('INSERT', [], Object.assign(new Error('duplicate key value'), { code: '23505' }));

export class FakeDatabase {
  private readonly tables = new Map<Entity, Row[]>();
  private readonly counters = new Map<Entity, number>();

  constructor(private readonly uniqueColumns: [Entity, string][] = []) {}

  // Repository-style API
  repository<T extends ObjectLiteral = any>(entity: Entity): Repository<T> {
    return new FakeRepository<T>(this, entity) as unknown as Repository<T>;
  }

  // EntityManager-style API used by services that run inside transactions
  get manager(): this { return this; }
  transaction<R>(work: (manager: this) => Promise<R>): Promise<R> { return work(this); }
  getRepository<T extends ObjectLiteral = any>(entity: Entity) { return this.repository<T>(entity); }
  findOne(entity: Entity, options: { where: Row }) { return this.repository(entity).findOneBy(options.where); }
  findBy(entity: Entity, where: Row) { return this.repository(entity).findBy(where); }
  existsBy(entity: Entity, where: Row) { return this.repository(entity).existsBy(where); }
  create(entity: Entity, data: Row) { return this.repository(entity).create(data); }
  save(instance: object) { return this.repository(instance.constructor as Entity).save(instance); }
  async query(_sql: string, _parameters?: unknown[]) { return []; }

  // Test helpers
  seed(entity: Entity, rows: Row[]) {
    rows.forEach(row => this.write(entity, row));
  }
  rows(entity: Entity): Row[] {
    return (this.tables.get(entity) ?? []).map(row => ({ ...row }));
  }

  /** @internal used by FakeRepository */
  select(entity: Entity, where: Row, order?: Record<string, 'ASC' | 'DESC'>, keepHidden = false): Row[] {
    let found = (this.tables.get(entity) ?? []).filter(row => matches(row, where));
    for (const [column, direction] of Object.entries(order ?? {}).reverse()) {
      found = [...found].sort((a, b) => compare(a[column], b[column]) * (direction === 'DESC' ? -1 : 1));
    }
    return found.map(row => this.visible(entity, row, keepHidden));
  }

  /** @internal */
  write(entity: Entity, data: Row): Row {
    const table = this.tableFor(entity);
    const key = primaryKeyOf(entity);
    const row: Row = { ...data };
    for (const [column, value] of Object.entries(columnDefaults[entity.name] ?? {})) {
      if (row[column] === undefined) row[column] = value;
    }
    const current = this.counters.get(entity) ?? 0;
    if (row[key] === undefined || row[key] === null) {
      this.counters.set(entity, current + 1);
      row[key] = current + 1;
    } else if (typeof row[key] === 'number' && row[key] > current) {
      this.counters.set(entity, row[key]); // keep generated IDs ahead of seeded ones, as a sequence does
    }
    for (const [uniqueEntity, column] of this.uniqueColumns) {
      if (uniqueEntity !== entity || row[column] === undefined) continue;
      if (table.some(other => other[key] !== row[key] && compare(other[column], row[column]) === 0)) {
        throw uniqueViolation();
      }
    }
    const index = table.findIndex(other => other[key] === row[key]);
    if (index >= 0) table[index] = { ...table[index], ...row };
    else table.push(row);
    return this.visible(entity, row, true);
  }

  /** @internal */
  update(entity: Entity, where: Row, patch: Row): { affected: number } {
    const table = this.tableFor(entity);
    const targets = table.filter(row => matches(row, where));
    targets.forEach(row => Object.assign(row, patch));
    return { affected: targets.length };
  }

  /** @internal */
  remove(entity: Entity, where: Row): { affected: number } {
    const table = this.tableFor(entity);
    const keep = table.filter(row => !matches(row, where));
    const affected = table.length - keep.length;
    this.tables.set(entity, keep);
    return { affected };
  }

  private tableFor(entity: Entity): Row[] {
    if (!this.tables.has(entity)) this.tables.set(entity, []);
    return this.tables.get(entity)!;
  }

  private visible(entity: Entity, row: Row, keepHidden: boolean): Row {
    const copy = { ...row };
    if (!keepHidden) for (const column of hiddenColumns[entity.name] ?? []) delete copy[column];
    return copy;
  }
}

class FakeRepository<T extends ObjectLiteral> {
  constructor(private readonly db: FakeDatabase, private readonly entity: Entity) {}

  get manager(): FakeDatabase { return this.db; }

  create(data: Record<string, unknown> = {}): T {
    return Object.assign(new (this.entity as new () => object)(), data) as T;
  }

  // Like TypeORM, copy generated values (such as the ID) back onto the object that was saved.
  async save(input: T): Promise<T> {
    Object.assign(input, this.db.write(this.entity, input as Record<string, any>));
    return input;
  }

  async findBy(where: Record<string, unknown>): Promise<T[]> {
    return this.db.select(this.entity, where) as T[];
  }

  async find(options: { where?: Record<string, unknown>; order?: Record<string, 'ASC' | 'DESC'> } = {}): Promise<T[]> {
    return this.db.select(this.entity, options.where ?? {}, options.order) as T[];
  }

  async findOneBy(where: Record<string, unknown>): Promise<T | null> {
    return (this.db.select(this.entity, where, undefined, false)[0] ?? null) as T | null;
  }

  async findOne(options: { where: Record<string, unknown> }): Promise<T | null> {
    return this.findOneBy(options.where);
  }

  async findOneByOrFail(where: Record<string, unknown>): Promise<T> {
    const row = await this.findOneBy(where);
    if (!row) throw new Error(`${this.entity.name} not found`);
    return row;
  }

  async existsBy(where: Record<string, unknown>): Promise<boolean> {
    return this.db.select(this.entity, where).length > 0;
  }

  async update(where: Record<string, unknown>, patch: Record<string, unknown>) {
    return this.db.update(this.entity, where, patch);
  }

  // Like TypeORM, a bare number means the primary key.
  async delete(criteria: number | Record<string, unknown>) {
    const where = typeof criteria === 'number' ? { [primaryKeyOf(this.entity)]: criteria } : criteria;
    return this.db.remove(this.entity, where);
  }

  // Supports only the login lookup used by AuthService.
  createQueryBuilder(_alias: string) {
    let email = '';
    const builder = {
      leftJoinAndSelect: () => builder,
      addSelect: () => builder,
      where: (sql: string, parameters: { email: string }) => {
        if (!sql.includes('LOWER(user.email) = LOWER(:email)')) {
          throw new Error('Fake query builder supports only the login lookup');
        }
        email = parameters.email.toLowerCase();
        return builder;
      },
      getOne: async () => {
        const row = this.db.select(this.entity, {}, undefined, true)
          .find(candidate => String(candidate.email).toLowerCase() === email);
        return (row ?? null) as T | null;
      },
    };
    return builder;
  }
}
