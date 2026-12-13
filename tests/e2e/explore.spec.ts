import { test, expect } from '@playwright/test';

for (const width of [320,390,768,950,1100,1440]) for (const theme of ['dark','light']) {
  test(`thinking explorer: ${width}px ${theme}`, async ({ page }) => {
    await page.setViewportSize({width,height:900});
    await page.emulateMedia({reducedMotion:'reduce'});
    const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto('/?theme='+theme+'#thinking');
    const room=page.locator('[data-connection-room]');
    await expect(room).toHaveAttribute('data-ready','true');
    await expect(page).toHaveTitle('Mike Parcewski · Wicked Agile');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href','https://wickedagile.com/');
    for(const [index,from,to] of [[0,'confidence','factory'],[1,'barefoot','estate'],[2,'permission','studio']] as const) {
      await page.locator(`[data-journey="${index}"]`).click();
      await expect(page.locator('.connection-stops li').first()).toContainText(from==='confidence'?'Code is cheap':from==='barefoot'?'People who go barefoot':from==='permission'?'Passing':'All green');
      const path=(await room.getAttribute('data-path'))!.split(',');
      expect(path[0]).toBe(from);expect(path.at(-1)).toBe(to);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBe(0);
      const outside=await page.locator('.connection-node:visible').evaluateAll(bs=>bs.filter(b=>{const r=b.getBoundingClientRect(),s=b.closest('.connection-canvas')!.getBoundingClientRect();return r.left<s.left-1||r.right>s.right+1||r.bottom>s.bottom+1}).map(b=>b.textContent));
      expect(outside).toEqual([]);
      if(await page.locator('.connection-node:visible').count()<16)await expect(page.getByRole('button',{name:'More ideas'})).toBeVisible();
    }
    expect(errors).toEqual([]);
    await page.screenshot({path:`test-results/explore-${width}-${theme}.png`,fullPage:true});
  });
}

test('a path can be changed, walked, shared by URL, and followed into the work',async({page})=>{
  await page.goto('/?from=confidence&to=factory#thinking');
  const room=page.locator('[data-connection-room]');await expect(room).toHaveAttribute('data-ready','true');
  const first=await room.getAttribute('data-path');
  await page.getByRole('button',{name:'Another path'}).click();
  await expect(room).not.toHaveAttribute('data-path',first!);
  const shared=page.url(),path=await room.getAttribute('data-path');
  await page.reload();await expect(room).toHaveAttribute('data-path',path!);expect(page.url()).toBe(shared);
  await page.getByRole('button',{name:'Follow this thought',exact:false}).click();
  const stops=page.locator('.connection-stops button');
  await stops.last().click();await expect(page.locator('#connection-story-title')).toHaveText('The Work: the one-shift factory');
  await expect(page.getByRole('link',{name:'Play the full factory'})).toHaveAttribute('target','_blank');
  await page.getByRole('button',{name:'Walk this path again'}).click();await expect(stops.first()).toHaveAttribute('aria-current','step');
  await page.getByRole('button',{name:'Close connection details'}).click();
  await page.getByRole('button',{name:'Send a pulse'}).click();await expect(page.locator('[data-pulse-layer] path')).not.toHaveCount(0);
  await page.getByRole('link',{name:'Wicked Agile, home',exact:true}).click();await expect(page).toHaveURL(/#top$/);
  await expect(page.locator('h1')).toBeInViewport();
});

test('map points support keyboard selection and direct manipulation',async({page})=>{
  await page.setViewportSize({width:1440,height:1000});await page.goto('/#thinking');
  const room=page.locator('[data-connection-room]');await expect(room).toHaveAttribute('data-ready','true');
  const button=page.locator('[data-node="estate"]');await button.focus();await page.keyboard.press('Enter');
  await expect(room).toHaveAttribute('data-to','estate');
  await page.waitForTimeout(750);
  const box=(await button.boundingBox())!;
  await page.mouse.move(box.x+box.width/2,box.y+28);await page.mouse.down();await page.mouse.move(box.x+box.width/2-40,box.y+75,{steps:8});await page.mouse.up();
  await expect(page.getByRole('status')).toContainText('moved');
  await expect(room).toHaveAttribute('data-to','estate');
  await page.getByRole('button',{name:'People & systems',exact:true}).click();await expect(room).toHaveAttribute('data-from','barefoot');
});

test('the source material is available without JavaScript',async({browser,baseURL})=>{
  const context=await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:844}});
  const page=await context.newPage();await page.goto(baseURL+'/#thinking');
  await expect(page.locator('.explore-fallback')).toBeVisible();await expect(page.locator('.explore-fallback a')).toHaveCount(3);
  await expect(page.locator('.connection-interface')).toBeHidden();await context.close();
});


test('the former explorer address preserves a shared thought on the homepage',async({page})=>{
  await page.goto('/explore/?from=permission&to=studio&route=1');
  await expect(page).toHaveURL(/\/\?from=permission&to=studio&route=1#thinking$/);
  await expect(page.locator('[data-connection-room]')).toHaveAttribute('data-from','permission');
  await expect(page.locator('[data-connection-room]')).toHaveAttribute('data-to','studio');
  await expect(page.locator('[data-path-count]')).toContainText('2 of');
  await expect(page.locator('#thinking-title')).toBeInViewport();
});

test('copying a connection targets the homepage thinking section',async({page,context})=>{
  await context.grantPermissions(['clipboard-read','clipboard-write']);
  await page.goto('/');
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole('button',{name:'People & systems',exact:true}).click();
  await page.getByRole('button',{name:'Follow this thought',exact:false}).click();
  await page.getByRole('button',{name:'Copy this connection'}).click();
  const shared=await page.evaluate(()=>navigator.clipboard.readText());
  const url=new URL(shared);expect(url.pathname).toBe('/');expect(url.hash).toBe('#thinking');expect(url.searchParams.get('from')).toBe('barefoot');
  await page.getByRole('button',{name:'Close connection details'}).click();
  await page.goto(shared);await expect(page.locator('#thinking-title')).toBeInViewport();
  await expect(page.locator('[data-connection-room]')).toHaveAttribute('data-from','barefoot');
});


for(const width of [390,1440])test(`thinking layers open on demand and return focus: ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:844});await page.goto('/#thinking');
  const follow=page.getByRole('button',{name:'Follow this thought',exact:false});
  await follow.click();
  const story=page.getByRole('dialog',{name:'Follow this thought.'});
  await expect(story).toBeVisible();
  await expect(page.getByRole('button',{name:'Close connection details'})).toBeFocused();
  await story.getByRole('button',{name:'Follow it',exact:false}).click();
  await expect(story.getByRole('status')).toContainText('Stop 2');
  await page.getByRole('button',{name:'Close connection details'}).focus();
  for(let i=0;i<8;i++){
    await page.keyboard.press('Tab');
    expect(await page.evaluate(()=>!!document.activeElement?.closest('dialog'))).toBe(true);
  }
  await page.keyboard.press('Escape');await expect(story).toBeHidden();await expect(follow).toBeFocused();
  const more=page.getByRole('button',{name:'More ideas'});await more.click();
  const picker=page.getByRole('dialog',{name:'Pull in another idea.'});await expect(picker).toBeVisible();
  await picker.getByRole('button',{name:'Start',exact:true}).click();
  await picker.getByRole('button',{name:'Know the real system',exact:true}).click();
  await expect(picker).toBeHidden();await expect(more).toBeFocused();
  await expect(page.locator('[data-connection-room]')).toHaveAttribute('data-from','context');
});

test('a six-stop thought fits a small phone with visible connecting lines',async({page})=>{
  await page.setViewportSize({width:320,height:640});await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/?from=authority&to=permission&route=4#thinking');
  const room=page.locator('[data-connection-room]');await expect(room).toHaveAttribute('data-ready','true');
  await expect(page.locator('.connection-node:visible')).toHaveCount(6);
  expect(await room.evaluate(el=>el.scrollHeight-el.clientHeight)).toBe(0);
  const outside=await page.locator('.connection-node:visible').evaluateAll(nodes=>nodes.filter(n=>{const a=n.getBoundingClientRect(),b=n.closest('.connection-canvas')!.getBoundingClientRect();return a.top<b.top||a.bottom>b.bottom||a.left<b.left||a.right>b.right;}).map(n=>n.textContent));
  expect(outside).toEqual([]);
  expect(await page.locator('.connection-edge.is-path').evaluateAll(lines=>lines.every(line=>{const id=line.getAttribute('stroke')!.slice(5,-1),g=document.getElementById(id)!;return g.getAttribute('gradientUnits')==='userSpaceOnUse'&&(g.getAttribute('x1')!==g.getAttribute('x2')||g.getAttribute('y1')!==g.getAttribute('y2'));}))).toBe(true);
});
