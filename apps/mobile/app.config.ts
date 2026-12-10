/// <reference types="node" />
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ConfigContext, ExpoConfig } from 'expo/config';

// O monorepo tem um único .env na raiz; o Expo só lê o da pasta do app.
const rootEnvFile = resolve(__dirname, '../../.env');
if (existsSync(rootEnvFile)) process.loadEnvFile(rootEnvFile);

export default ({ config }: ConfigContext): ExpoConfig => config as ExpoConfig;
