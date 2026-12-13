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
    await expect(page.locator('h1')).toContainText('I put AI to work.');
    await expect(page.locator('.experiment')).toHaveCount(2);
    await expect(page.locator('.essay-row')).toHaveCount(3);
    expect(await page.locator('.essay-row h3 a').evaluateAll(as => as.every(a => a.getAttribute('href')?.startsWith('https://medium.com/@mike.parcewski/')))).toBe(true);
    await expect(page.locator('[data-connection-room]')).toHaveAttribute('data-ready', 'true');
    expect(await page.locator('main > section').evaluateAll(sections => sections.map(s => s.id))).toEqual(['top','thinking','writing','experiments','about']);
    await expect(page.locator('#writing-title')).toHaveText('What I’m writing.');
    await expect(page.locator('#experiments-title')).toContainText('What I’m putting');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    // Check layout bounds as well as document width (overflow-x:clip must not hide errors).
    const clipped = await page.locator('main a:visible,main button:visible,main h1,main h2,main h3,footer a:visible').evaluateAll(els => els.filter(e => { if(e.closest('.connection-nearby,.connection-stops')) return false; const r=e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth+1; }).map(e=>e.textContent));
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
  const button = page.getByRole('button', { name: 'People & systems', exact: true });
  await button.focus(); await page.keyboard.press('Enter');
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-connection-room]')).toHaveAttribute('data-from', 'barefoot');
  await expect(page.getByRole('status')).toContainText('People Who Go Barefoot');
  await page.locator('#themeBtn').click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('all content and destinations remain available without JavaScript', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await context.newPage(); await page.goto(baseURL!);
  await expect(page.locator('.explore-fallback')).toBeVisible();
  await expect(page.locator('.connection-interface')).toBeHidden();
  await expect(page.locator('.essay-row')).toHaveCount(3);
  await expect(page.getByRole('link', { name: 'Explore Wicked Labs' })).toHaveAttribute('href', 'https://wickedlabs.ai/');
  await expect(page.getByRole('link', { name: 'Explore Wicked Bits', exact: false })).toHaveAttribute('href', 'https://bits.wickedagile.com/');
  await context.close();
});

test('the shared header and full footer keep the family destinations within reach', async ({ page }) => {
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    if (width < 1024) await page.getByRole('button', { name: 'Menu', exact: true }).click();
    const nav = page.getByRole('navigation', { name: 'Main' });
    for (const name of ['Wicked Labs', 'Media: wicked bits (opens in a new tab)', 'Medium (opens in a new tab)', 'GitHub (opens in a new tab)']) {
      await expect(nav.getByRole('link', { name, exact: true })).toBeVisible();
    }
    if (width < 1024) {
      await page.keyboard.press('Escape');
      await expect(page.getByRole('button', { name: 'Menu', exact: true })).toHaveAttribute('aria-expanded', 'false');
    }
    const footer = page.locator('footer.footer');
    await footer.scrollIntoViewIfNeeded();
    for (const name of ['Wicked Agile', 'Wicked Labs', 'Wicked Bits']) await expect(footer.locator('.footer-group-title', { hasText: name })).toBeVisible();
    await expect(footer.locator('.footer-projects a')).toHaveCount(4);
    await expect(footer.locator('.footer-bits > p')).toHaveText('Telling stories a different way.');
    await expect(footer.locator('.footer-promo')).toHaveAttribute('href', 'https://bits.wickedagile.com/the-work-factory/');
    expect(await footer.locator('a').evaluateAll(as => as.every(a => { const r=a.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }))).toBe(true);
  }
});

test('the map and legacy shared links stay usable', async ({ page }) => {
  await page.goto('/');
  const origin = new URL(page.url()).origin;
  await page.locator('footer').getByRole('link', { name: 'About Mike' }).click();
  await expect(page).toHaveURL(origin + '/#about');
  await page.locator('footer').getByRole('link', { name: 'How I think' }).click();
  await expect(page).toHaveURL(origin + '/#thinking');
  await expect(page).toHaveTitle('Mike Parcewski · Wicked Agile');
  await expect(page.locator('#thinking-title')).toBeInViewport();
  await expect(page.locator('[data-connection-room]')).toHaveAttribute('data-ready', 'true');
  await page.goto('/?thread=checks&step=2#graph');
  await expect(page).toHaveURL(/\/connections\/\?thread=checks&step=2#graph/);
  await expect(page.locator('#graph')).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://wickedagile.com/connections/');
  await page.getByRole('link', { name: 'Back to Mike’s home' }).click();
  await expect(page.locator('h1')).toContainText('I put AI to work.');
});
