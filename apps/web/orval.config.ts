import { defineConfig } from 'orval';

export default defineConfig({
  jobpilot: {
    input: 'http://localhost:3000/api/docs-json',
    output: {
      mode: 'tags-split',
      target: './src/api/generated',
      schemas: './src/api/generated/model',
      client: 'react-query',
      httpClient: 'axios',
      override: {
        mutator: {
          path: './src/api/http.ts',
          name: 'apiRequest',
        },
        query: {
          useQuery: true,
          useMutation: true,
        },
      },
    },
  },
});
