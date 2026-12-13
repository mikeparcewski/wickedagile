import { test, expect } from '@playwright/test';

for (const width of [320, 390, 768, 1440]) for (const theme of ['dark', 'light']) {
  test(`personal home: ${width}px ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors: string[] = [], external: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', r => {
      if (!new URL(r.request().url()).hostname.match(/127\.0\.0\.1|localhost/)) { external.push(r.request().url()); return r.abort(); }
      return r.continue();
    });
    await page.goto('/?theme=' + theme);
    await expect(page).toHaveTitle('Mike Parcewski · Wicked Agile');
    await expect(page.locator('h1')).toContainText('I build software.');
    await expect(page.locator('.experiment')).toHaveCount(2);
    await expect(page.locator('.essay-row')).toHaveCount(3);
    expect(await page.locator('.essay-row h3 a').evaluateAll(as => as.every(a => a.getAttribute('href')?.startsWith('https://medium.com/@mike.parcewski/')))).toBe(true);
    for (const question of ['authority', 'evidence', 'reality']) {
      const b = page.locator(`[data-question="${question}"]`);
      await b.click();
      await expect(b).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('[data-thread]:visible')).toHaveCount(1);
      await expect(page.locator(`[data-thread="${question}"] a`)).toHaveCount(3);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    // Check layout bounds as well as document width (overflow-x:clip must not hide errors).
    const clipped = await page.locator('main a:visible,main button:visible,main h1,main h2,main h3').evaluateAll(els => els.filter(e => { const r=e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth+1; }).map(e=>e.textContent));
    expect(clipped).toEqual([]);
    expect(errors).toEqual([]); expect(external).toEqual([]);
    await page.goto('/?theme=' + theme);
    await page.screenshot({ path: `test-results/personal-${width}-${theme}.png`, fullPage: true });
  });
}

test('keyboard selection, skip link, and theme persistence', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip-link')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
  const button = page.getByRole('button', { name: 'What counts as proof?' });
  await button.focus(); await page.keyboard.press('Enter');
  await expect(page.locator('#thread-evidence')).toBeVisible();
  await expect(page.getByRole('status')).toContainText('What counts as proof?');
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('all content and destinations remain available without JavaScript', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await context.newPage(); await page.goto(baseURL!);
  await expect(page.locator('[data-thread]:visible')).toHaveCount(3);
  await expect(page.locator('.question-controls')).toBeHidden();
  await expect(page.getByRole('link', { name: 'Explore Wicked Labs' })).toHaveAttribute('href', 'https://wickedlabs.ai/');
  await expect(page.getByRole('link', { name: 'Explore Wicked Bits', exact: false })).toHaveAttribute('href', 'https://bits.wickedagile.com/');
  await context.close();
});

test('the map and legacy shared links stay usable', async ({ page }) => {
  await page.goto('/?thread=checks&step=2#graph');
  await expect(page).toHaveURL(/\/connections\/\?thread=checks&step=2#graph/);
  await expect(page.locator('#graph')).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://wickedagile.com/connections/');
  await page.getByRole('link', { name: 'Back to Mike’s home' }).click();
  await expect(page.locator('h1')).toContainText('I build software.');
});
