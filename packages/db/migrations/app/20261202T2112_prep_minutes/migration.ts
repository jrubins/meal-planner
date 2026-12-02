#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/4ed002d1f3993ac1c40f58ca1442a789ef36c504e681652b5c56da03147b2355/contract';
import startContract from '../../snapshots/4ed002d1f3993ac1c40f58ca1442a789ef36c504e681652b5c56da03147b2355/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/891243ddb21d025669ed3df97f4544bb9a63b968e10a7d0ce2deab157ab3e089/contract';
import endContract from '../../snapshots/891243ddb21d025669ed3df97f4544bb9a63b968e10a7d0ce2deab157ab3e089/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Dinner',
        column: col('prepMinutes', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
