import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { serve } from './serve.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const { server, url } = await serve();
let browser;
try {
  browser = await chromium.launch();
  const page = await browser.newPage();
  const response = await page.goto(`${url}/cv/`, { waitUntil: 'networkidle' });
  if (!response?.ok()) throw new Error(`Failed to load the CV for PDF generation: ${response?.status()}`);
  await page.emulateMedia({ media: 'print' });
  await page.pdf({
    path: path.join(root, 'dist', 'assets', 'Antonello_Paolino_CV.pdf'),
    format: 'A4',
    printBackground: true,
    preferCSSPageSize: true,
    tagged: true,
    outline: true,
  });
  console.log('Generated dist/assets/Antonello_Paolino_CV.pdf');
} finally {
  await browser?.close();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}
