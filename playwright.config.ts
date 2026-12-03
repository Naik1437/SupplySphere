import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

if (existsSync('.env')) process.loadEnvFile();
export default defineConfig({
  testDir:'./test/browser',workers:1,timeout:90000,expect:{timeout:10000},
  reporter:'list',
  use:{ baseURL:process.env.BASE_URL??'http://127.0.0.1:8115',headless:true,actionTimeout:14000,
    ...(process.platform==='win32' && !process.env.PLAYWRIGHT_CHROMIUM ? {channel:'msedge'} : {}),
    viewport:{width:1440,height:1000},trace:'off',video:'off',screenshot:'off'
  }
});
