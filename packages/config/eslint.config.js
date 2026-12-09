// Configuração ESLint compartilhada (flat config) para a API e os pacotes Node.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['**/dist/**', '**/coverage/**', '**/drizzle/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      // Sem `consistent-type-imports`: o NestJS precisa de imports de valor nos construtores
      // para gerar a metadata de injeção de dependência (emitDecoratorMetadata).
      'no-console': 'error',
    },
  },
);
