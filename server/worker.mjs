import { handle } from './api.mjs';
export default {
  fetch(request, env) {
    const db = {
      first: (sql, ...v) => env.DB.prepare(sql).bind(...v).first(),
      run: async (sql, ...v) => (await env.DB.prepare(sql).bind(...v).run()).meta.changes,
    };
    return handle(request, db, { origins: env.ORIGINS.split(','), ip: request.headers.get('cf-connecting-ip') ?? '' });
  },
};
