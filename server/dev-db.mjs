// 개발용: Cloudflare D1 과 같은 SQLite 를 Node 에서 쓴다
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
export function openDb(file = ':memory:') {
  const d = new DatabaseSync(file); d.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  return { first: async (sql, ...v) => d.prepare(sql).get(...v) ?? null, run: async (sql, ...v) => Number(d.prepare(sql).run(...v).changes), raw: d };
}
