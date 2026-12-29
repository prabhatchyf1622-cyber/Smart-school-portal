import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SCREEN_REGISTRY } from '@smart-school/contracts';

describe('@smart-school/web route & contract alignment', () => {
  const appDir = path.resolve(__dirname, '../src/app');

  it('implements every approved Producer Admin/Director route (ADM-*)', () => {
    const adminScreens = Object.values(SCREEN_REGISTRY).filter((s) => s.id.startsWith('ADM-'));
    for (const screen of adminScreens) {
      const pageFile = path.join(appDir, screen.route, 'page.tsx');
      expect(fs.existsSync(pageFile), `Missing route page for ${screen.id}: ${screen.route}`).toBe(true);
    }
  });

  it('implements every Teacher workspace route (TCH-*)', () => {
    const teacherScreens = Object.values(SCREEN_REGISTRY).filter((s) => s.id.startsWith('TCH-'));
    for (const screen of teacherScreens) {
      const pageFile = path.join(appDir, screen.route, 'page.tsx');
      expect(fs.existsSync(pageFile), `Missing route page for ${screen.id}: ${screen.route}`).toBe(true);
    }
  });

  it('implements every Consumer Parent & Student route (CON-*)', () => {
    const consumerScreens = Object.values(SCREEN_REGISTRY).filter((s) => s.id.startsWith('CON-'));
    for (const screen of consumerScreens) {
      const pageFile = path.join(appDir, screen.route, 'page.tsx');
      expect(fs.existsSync(pageFile), `Missing route page for ${screen.id}: ${screen.route}`).toBe(true);
    }
  });
});
