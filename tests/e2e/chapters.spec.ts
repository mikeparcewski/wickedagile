import { test, expect } from '@playwright/test';

const viewports = [[1440,900],[1280,660],[1920,1080],[768,1024],[390,844],[320,640]];
for (const [width,height] of viewports) for (const theme of ['dark','light']) {
  test(`one topic per viewport: ${width}x${height} ${theme}`, async ({page}) => {
    await page.setViewportSize({width,height});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.goto('/?theme='+theme);
    await expect(page.locator('[data-connection-room]')).toHaveAttribute('data-ready','true');
    const chapters=page.locator('.chapter');
    await expect(chapters).toHaveCount(5);
    for(let i=0;i<5;i++) {
      const chapter=chapters.nth(i);
      await chapter.evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
      await expect.poll(async()=>Math.abs((await chapter.boundingBox())!.y-56)).toBeLessThan(1);
      expect((await chapter.boundingBox())!.height).toBe(height-56);
      const visible=()=>page.locator('.chapter').evaluateAll(els=>els.flatMap((el,index)=>{
        const r=el.getBoundingClientRect();return r.bottom>57&&r.top<innerHeight-1?[index]:[];
      }));
      expect(await visible()).toEqual([i]);
      // Long content remains reachable inside the same full-height topic.
      await chapter.evaluate(el=>el.scrollTop=el.scrollHeight);
      expect(await visible()).toEqual([i]);
      const last=chapter.locator('a:visible').last();
      if(await last.count()){
        const bounds=(await last.boundingBox())!;
        expect(bounds.y).toBeGreaterThanOrEqual(56);
        expect(bounds.y+bounds.height).toBeLessThanOrEqual(height+1);
      }
      if(i===1){
        expect(await chapter.evaluate(el=>el.scrollHeight-el.clientHeight)).toBe(0);
        expect((await page.locator('.connection-canvas').boundingBox())!.height).toBeGreaterThan(140);
        await expect(page.getByRole('button',{name:'Follow this thought',exact:false})).toBeInViewport();
      }
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
      await chapter.evaluate(el=>el.scrollTop=0);
    }
  });
}

test('wheel and keyboard let a reader finish a topic and move to the next',async({page})=>{
  await page.setViewportSize({width:1440,height:900});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');
  await page.mouse.move(700,450);
  await page.mouse.wheel(0,650);
  const thinking=page.locator('#thinking');
  await expect.poll(async()=>Math.abs((await thinking.boundingBox())!.y-56)).toBeLessThan(1);
  await page.mouse.wheel(0,650);
  const writing=page.locator('#writing');
  await expect.poll(async()=>Math.abs((await writing.boundingBox())!.y-56)).toBeLessThan(1);
  await page.setViewportSize({width:390,height:640});await page.goto('/#writing');
  const outer=await page.evaluate(()=>scrollY);
  await writing.focus();await page.keyboard.press('End');
  await expect.poll(()=>writing.evaluate(el=>el.scrollTop)).toBeGreaterThan(50);
  expect(await page.evaluate(()=>scrollY)).toBe(outer);
  await page.keyboard.press('Home');await expect.poll(()=>writing.evaluate(el=>el.scrollTop)).toBe(0);
  await writing.evaluate(el=>el.scrollTop=el.scrollHeight);
  await page.mouse.move(190,350);await page.mouse.wheel(0,650);
  await expect.poll(async()=>Math.abs((await page.locator('#experiments').boundingBox())!.y-56)).toBeLessThan(1);
});

test('section links reopen the beginning of a previously scrolled topic',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/#writing');
  const writing=page.locator('#writing');
  await writing.evaluate(el=>el.scrollTop=el.scrollHeight);
  await page.locator('.intro-index').getByRole('link',{name:'Writing'}).click();
  await expect(page).toHaveURL(/#writing$/);
  await expect.poll(()=>writing.evaluate(el=>el.scrollTop)).toBe(0);
  await expect(page.locator('#writing-title')).toBeInViewport();
});
