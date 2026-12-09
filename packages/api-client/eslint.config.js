import baseConfig from '@meurole/config/eslint';

// schema.ts é gerado pelo openapi-typescript.
export default [{ ignores: ['src/schema.ts'] }, ...baseConfig];
