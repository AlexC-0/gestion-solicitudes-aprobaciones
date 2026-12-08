import type { Page } from '@playwright/test';
import { test, expect } from './fixtures.js';

async function presentation(page: Page) {
  await expect(page.getByRole('heading', {
    level: 1, name: 'Gestión de solicitudes y aprobaciones', exact: true,
  })).toHaveCount(1);
  await expect(page.getByRole('navigation', { name: 'Principal', exact: true })).toBeVisible();
  await expect(page.getByRole('contentinfo')).toHaveCount(0);
  await expect(page.getByRole('banner')).toHaveText(/^\s*Inicio\s*Mi cuenta\s*$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

for (const viewport of [
  { width: 1280, height: 900, name: 'escritorio' },
  { width: 390, height: 844, name: 'movil' },
]) {
  test(`identidad de la aplicación y navegación en ${viewport.name}`, async ({ browser, app }, info) => {
    const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height } });
    const errors: string[] = [];
    try {
      const page = await context.newPage();
      page.on('pageerror', () => errors.push('Error JavaScript de aplicación'));
      await page.goto(app.origin + '/acceso');
      await expect(page.getByRole('heading', { name: 'Acceder a tu cuenta' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Acceder', exact: true })).toBeEnabled();
      await presentation(page);
      await page.screenshot({ path: info.outputPath('acceso-' + viewport.name + '.png'), fullPage: true });

      const account = app.credentials[0]!;
      try {
        await page.getByLabel('Correo electrónico').fill(account.correo);
        await page.getByLabel('Contraseña', { exact: true }).fill(account.password);
        await page.getByRole('button', { name: 'Acceder', exact: true }).click();
        await expect(page.getByText(account.correo, { exact: true })).toBeVisible();
      } catch { throw new Error('No se pudo acceder con la cuenta ficticia; credenciales omitidas.'); }
      await presentation(page);
      await page.screenshot({ path: info.outputPath('cuenta-' + viewport.name + '.png'), fullPage: true });

      const mainNav = page.getByRole('navigation', { name: 'Principal', exact: true });
      await mainNav.getByRole('link', { name: 'Inicio', exact: true }).click();
      await expect(page.getByRole('status')).toContainText('Conexión correcta');
      await presentation(page);
      await mainNav.getByRole('link', { name: 'Mi cuenta', exact: true }).click();
      await expect(page.getByText(account.correo, { exact: true })).toBeVisible();
      await page.getByRole('link', { name: 'Mis solicitudes', exact: true }).click();
      await expect(page.getByText('No hay solicitudes en esta página.', { exact: true })).toBeVisible();
      await presentation(page);
      await page.getByRole('link', { name: 'Nuevo borrador' }).click();
      await expect(page.getByLabel('Tipo de solicitud').getByRole('option', { name: 'Formación', exact: true })).toHaveCount(1);
      await presentation(page);

      const otherTab = await context.newPage();
      await otherTab.goto(app.origin + '/cuenta');
      await expect(otherTab.getByText(account.correo, { exact: true })).toBeVisible();
      await mainNav.getByRole('link', { name: 'Mi cuenta', exact: true }).click();
      await page.getByRole('button', { name: 'Cerrar sesión' }).click();
      for (const tab of [page, otherTab]) {
        await expect(tab.getByRole('heading', { name: 'Acceder a tu cuenta' })).toBeVisible();
        await expect(tab.getByText(account.correo, { exact: true })).toHaveCount(0);
        await presentation(tab);
      }
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  });
}
