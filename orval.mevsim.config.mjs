// Only the generation script may supply a staging directory.
import { join } from 'node:path';
const stage = process.env.MEVSIM_ORVAL_STAGE;
if (!stage) throw new Error('Use npm run api:generate or npm run api:sync.');
export default {
  mevsim: {
    input: { target: join(stage, 'mevsim.gateway.json') },
    output: {
      target: join(stage, 'generated/endpoints/mevsim.ts'),
      schemas: join(stage, 'generated/models'),
      mode: 'tags-split',
      client: 'fetch',
      baseUrl: 'https://gateway.megriva.com',
      mock: false,
    },
  },
};
