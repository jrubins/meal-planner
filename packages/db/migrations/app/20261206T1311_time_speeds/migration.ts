#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/891243ddb21d025669ed3df97f4544bb9a63b968e10a7d0ce2deab157ab3e089/contract';
import startContract from '../../snapshots/891243ddb21d025669ed3df97f4544bb9a63b968e10a7d0ce2deab157ab3e089/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/a7c117f1fa84f2615abcf7f22ca8f2cd3aee886e80a320eee0543b9ea0a89383/contract';
import endContract from '../../snapshots/a7c117f1fa84f2615abcf7f22ca8f2cd3aee886e80a320eee0543b9ea0a89383/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Dinner',
        column: col('cookSpeed', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Dinner',
        column: col('prepSpeed', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
