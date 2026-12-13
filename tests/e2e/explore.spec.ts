import { test, expect } from '@playwright/test';

for (const width of [320,390,768,1100,1440]) for (const theme of ['dark','light']) {
  test(`thinking explorer: ${width}px ${theme}`, async ({ page }) => {
    await page.setViewportSize({width,height:900});
    await page.emulateMedia({reducedMotion:'reduce'});
    const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto('/explore/?theme='+theme);
    const room=page.locator('[data-connection-room]');
    await expect(room).toHaveAttribute('data-ready','true');
    await expect(page).toHaveTitle('Inside my head · Mike Parcewski');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://wickedagile.com/explore/');
    for(const [from,to] of [['confidence','factory'],['barefoot','estate'],['permission','studio'],['green','factory']]) {
      await page.getByLabel('Start of connection').selectOption(from);
      await page.getByLabel('End of connection').selectOption(to);
      await expect(page.locator('.connection-stops li').first()).toContainText(from==='confidence'?'Code is cheap':from==='barefoot'?'People who go barefoot':from==='permission'?'Passing':'All green');
      const path=(await room.getAttribute('data-path'))!.split(',');
      expect(path[0]).toBe(from);expect(path.at(-1)).toBe(to);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBe(0);
      const outside=await page.locator('.connection-node:visible').evaluateAll(bs=>bs.filter(b=>{const r=b.getBoundingClientRect(),s=b.closest('.connection-canvas')!.getBoundingClientRect();return r.left<s.left-1||r.right>s.right+1||r.bottom>s.bottom+1}).map(b=>b.textContent));
      expect(outside).toEqual([]);
    }
    expect(errors).toEqual([]);
    await page.screenshot({path:`test-results/explore-${width}-${theme}.png`,fullPage:true});
  });
}

test('a path can be changed, walked, shared by URL, and followed into the work',async({page})=>{
  await page.goto('/explore/?from=confidence&to=factory');
  const room=page.locator('[data-connection-room]');await expect(room).toHaveAttribute('data-ready','true');
  const first=await room.getAttribute('data-path');
  await page.getByRole('button',{name:'Take another path'}).click();
  await expect(room).not.toHaveAttribute('data-path',first!);
  const shared=page.url(),path=await room.getAttribute('data-path');
  await page.reload();await expect(room).toHaveAttribute('data-path',path!);expect(page.url()).toBe(shared);
  const stops=page.locator('.connection-stops button');
  await stops.last().click();await expect(page.locator('#connection-story-title')).toHaveText('The Work: the one-shift factory');
  await expect(page.getByRole('link',{name:'Play the full factory'})).toHaveAttribute('target','_blank');
  await page.getByRole('button',{name:'Walk this path again'}).click();await expect(stops.first()).toHaveAttribute('aria-current','step');
  await page.getByRole('button',{name:'Send a pulse'}).click();await expect(page.locator('[data-pulse-layer] path')).not.toHaveCount(0);
  await page.getByRole('link',{name:'Wicked Agile, home',exact:true}).click();await expect(page).toHaveURL(/\/$/);
});

test('map points support keyboard selection and direct manipulation',async({page})=>{
  await page.setViewportSize({width:1440,height:1000});await page.goto('/explore/');
  const room=page.locator('[data-connection-room]');await expect(room).toHaveAttribute('data-ready','true');
  const button=page.locator('[data-node="estate"]');await button.focus();await page.keyboard.press('Enter');
  await expect(page.getByLabel('End of connection')).toHaveValue('estate');
  await page.waitForTimeout(750);
  const box=(await button.boundingBox())!;
  await page.mouse.move(box.x+box.width/2,box.y+28);await page.mouse.down();await page.mouse.move(box.x+box.width/2-40,box.y+75,{steps:8});await page.mouse.up();
  await expect(page.getByRole('status')).toContainText('moved');
  await expect(page.getByLabel('End of connection')).toHaveValue('estate');
  await page.getByRole('link',{name:'From people to systems',exact:false}).click();await expect(page.getByLabel('Start of connection')).toHaveValue('barefoot');
});

test('the source material is available without JavaScript',async({browser,baseURL})=>{
  const context=await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:844}});
  const page=await context.newPage();await page.goto(baseURL+'/explore/');
  await expect(page.locator('.explore-fallback')).toBeVisible();await expect(page.locator('.explore-fallback a')).toHaveCount(11);
  await expect(page.locator('.connection-interface')).toBeHidden();await context.close();
});
