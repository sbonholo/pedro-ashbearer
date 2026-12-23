// Plays the first-journey tutorial in a real browser: walk, look around, then strike in the first fight.
const step = page => page.evaluate(() => TutorialKit.step());
const click = (page, act) => page.locator(`.ab-screen [data-act="${act}"]`).first().click();
const toPlay = async (page, act) => {
  await page.waitForFunction(() => window.__ab && __ab.ready() && !document.querySelector('#ab-loading[data-boot]') && __ab.state().screen === 'title');
  await page.evaluate(() => __ab.setQuality('low')); // software drawing is slow: the game's own Low setting
  await page.waitForTimeout(600); await click(page, act);
  if (act === 'pick') { await page.waitForFunction(() => __ab.state().screen === 'pick'); await page.waitForTimeout(700); await click(page, 'random'); }
  await page.waitForFunction(() => ['actcard', 'play'].includes(__ab.state().screen)); await page.waitForTimeout(700);
  if (await page.evaluate(() => __ab.state().screen === 'actcard')) await click(page, 'skipcard');
  await page.waitForFunction(() => __ab.state().screen === 'play');
};
export default {
  name: 'Ashbearer', orient: 'both',
  start: async page => { await toPlay(page, 'pick'); await page.waitForFunction(() => { const v = document.querySelector('#tutorial-kit')?.shadowRoot.querySelector('.v'); return v && getComputedStyle(v).visibility === 'visible'; }); await page.waitForTimeout(4000); /* the bubble fades in: slow drawing here */ },
  startReturning: async page => { await page.waitForFunction(() => window.__ab && __ab.ready() && __ab.state().screen === 'title'); await page.waitForTimeout(500);
    await toPlay(page, await page.locator('.ab-screen [data-act="continue"]').count() ? 'continue' : 'pick'); },
  steps: [
    async (page, t) => { const v = page.viewportSize(), x = v.width * .24, y = v.height * .72; for (let i = 0; i < 12 && await step(page) === 1; i++) await t.drag(x, y, x, y - 60, 200, 2500); },
    async (page, t) => { const v = page.viewportSize(), y = v.height * .5; for (let i = 0; i < 6 && await step(page) === 2; i++) await t.drag(v.width * .6, y, v.width * .93, y, 500, 200);
      await page.waitForTimeout(900); await t.shot('2b-walking-on');
      await page.evaluate(() => { const p = __ab.level().pois.filter(p => p.type === 'battle').sort((a, b) => a.s - b.s)[0]; __ab.teleport(p.x, p.z); }); /* the walk to the first fight takes minutes here */ },
    async (page, t) => { const b = await page.locator('#ab-touch [data-t="attack"]').boundingBox(); for (let i = 0; i < 40 && await step(page) === 3; i++) { await t.tap(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(350); if (i === 1) await t.shot('3b-striking'); } },
  ],
  saves: { ashbearer_v3_hints: { move: 1, fight: 1, interact: 1 } },
  after: async (page, t) => { const s = await page.evaluate(() => ({ screen: __ab.state().screen, god: AB.state.god })); t.ok(s.screen === 'play', 'the journey goes on'); await page.waitForTimeout(800); t.ok(!(await page.evaluate(() => AB.state.god)), 'the safety is off again'); },
  replay: async page => { await toPlay(page, 'continue'); await page.waitForTimeout(500); await page.evaluate(() => AB.game.pause()); await page.waitForTimeout(800); await page.locator('.ab-screen [data-act="panel"][data-arg="help"]').click(); await page.waitForTimeout(600); await click(page, 'tutorial'); },
  wait: 120000, settle: 2500,
};
