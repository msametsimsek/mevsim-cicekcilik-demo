// Mevsim API: generated from the validated gateway contract.
export default {
  mevsim: {
    input: { target: './docs/openapi/mevsim.gateway.json' },
    output: {
      target: './src/api/generated/mevsim.ts',
      schemas: './src/api/generated/models',
      mode: 'split',
      client: 'fetch',
      baseUrl: 'https://gateway.megriva.com',
      mock: false,
    },
  },
};
