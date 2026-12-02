#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/2a84debc6917cb874ce4e912fda7f3c5d6002cd3334484c3a3b1100b6aad580a/contract';
import startContract from '../../snapshots/2a84debc6917cb874ce4e912fda7f3c5d6002cd3334484c3a3b1100b6aad580a/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/4ed002d1f3993ac1c40f58ca1442a789ef36c504e681652b5c56da03147b2355/contract';
import endContract from '../../snapshots/4ed002d1f3993ac1c40f58ca1442a789ef36c504e681652b5c56da03147b2355/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Dinner',
        column: col('cookMinutes', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
