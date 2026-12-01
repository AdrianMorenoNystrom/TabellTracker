const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { browser, device, players, stats } = require('./fixture.cjs');

(async () => {
  const b = await browser();
  const dir = path.resolve('test-results/ux-review');
  fs.mkdirSync(dir, { recursive: true });
  const base = (process.env.COUPON_TEST_URL || 'http://127.0.0.1:5173').replace(/\/$/, '');
  try {
    const d = await device(b);
    const { page } = d;
    await page.goto(base + '/tabell');
    await page.getByRole('heading', { name: 'Stryktipstabellen 2026/27', exact: true }).waitFor();
    await page.waitForFunction(
      () => document.querySelectorAll('.player-table tbody tr').length === 4,
    );
    assert.equal(await page.getByRole('button', { name: /Ta bort spelare/ }).count(), 0);
    assert.equal(await page.locator('.player-table').getAttribute('data-slot'), 'table');
    assert.equal(await page.locator('.standings-card').getAttribute('data-slot'), 'card');
    assert.equal(
      await page.getByRole('button', { name: 'Lägg till omgång', exact: true }).count(),
      0,
    );
    for (const p of stats())
      assert.ok((await page.locator('.player-table tbody').textContent()).includes(p.name));
    await page.getByRole('button', { name: 'Namn', exact: true }).focus();
    await page.keyboard.press('Enter');
    assert.deepEqual(
      (await page.locator('.name-cell').allTextContents()).map((x) => x.trim()),
      ['Adrian', 'Danne', 'Ompen', 'Sillen'],
    );
    await page.getByRole('button', { name: 'Namn', exact: true }).click();
    await page.getByRole('button', { name: 'Namn', exact: true }).click();
    for (const width of [320, 375, 430, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
        `standings overflow at ${width}`,
      );
      assert.ok(
        await page.locator('.standings-card').evaluate((el) => el.scrollWidth <= el.clientWidth),
      );
      await page.screenshot({ path: path.join(dir, `table-${width}.png`), fullPage: true });
    }
    await page.setViewportSize({ width: 375, height: 900 });
    await page.locator('.mobile-player-card').first().focus();
    await page.keyboard.press('Enter');
    const profile = page.getByRole('dialog');
    await profile.getByText('Säsongshistorik', { exact: true }).waitFor();
    await profile.getByRole('button', { name: 'Stäng', exact: true }).click();
    await page.goto(base + '/dev/kupong');
    await page.getByRole('button', { name: 'Simulera nästa kupong', exact: true }).click();
    await page.getByText('Omgång 28 är öppen', { exact: true }).waitFor();
    for (const width of [320, 375, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      const title = await page.locator('.coupon-title-row h1').boundingBox();
      const overview = await page
        .getByRole('button', { name: 'Översikt', exact: true })
        .boundingBox();
      assert.ok(
        Math.abs(title.y + title.height / 2 - overview.y - overview.height / 2) < 1,
        `heading alignment at ${width}`,
      );
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      await page.screenshot({ path: path.join(dir, `coupon-${width}.png`) });
    }
    assert.equal(
      await page.locator('.draw-meta select').evaluate((el) => getComputedStyle(el).borderRadius),
      '4px',
    );
    await page.goto(base + '/data');
    await page.getByText('Ligan i siffror', { exact: true }).click();
    await page.getByText('Spelare och form', { exact: true }).click();
    assert.equal(
      await page.locator('.view-toggle .toggle-group').getAttribute('data-slot'),
      'toggle-group',
    );
    assert.equal(
      await page.locator('.player-picker .toggle-group').getAttribute('data-slot'),
      'toggle-group',
    );
    await page.locator('.performance-card').nth(3).waitFor();
    await page.getByRole('button', { name: 'Ingen', exact: true }).click();
    assert.equal(await page.locator('.performance-card').count(), 0);
    await page.locator('.player-picker').getByRole('button', { name: 'Alla', exact: true }).click();
    assert.equal(await page.locator('.performance-card').count(), 4);
    for (const width of [320, 375, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
        `picker overflow at ${width}`,
      );
      assert.ok(
        await page
          .locator('.toggle-group button')
          .evaluateAll((bs) => bs.every((b) => b.getBoundingClientRect().height >= 44)),
      );
      await page.screenshot({ path: path.join(dir, `pickers-${width}.png`) });
    }
    // Only mock traffic: cancellation, the existing FK constraint, then successful removal.
    let archived = true,
      deletes = 0;
    await d.context.route('**/rest/v1/players*', async (route) => {
      if (route.request().method() === 'DELETE') {
        deletes++;
        assert.equal(new URL(route.request().url()).searchParams.get('id'), 'eq.5');
        if (deletes === 1)
          return route.fulfill({
            status: 409,
            json: { code: '23503', message: 'foreign key constraint' },
          });
        archived = false;
        return route.fulfill({ status: 200, json: null });
      }
      return route.fulfill({
        status: 200,
        json: [...players, ...(archived ? [{ id: 5, name: 'Testspelare' }] : [])],
      });
    });
    await page.goto(base + '/admin');
    const remove = page.getByRole('button', { name: 'Ta bort spelare Testspelare', exact: true });
    await remove.waitFor();
    page.once('dialog', (dialog) => dialog.dismiss());
    await remove.click();
    assert.equal(deletes, 0);
    page.once('dialog', (dialog) => dialog.accept());
    await remove.click();
    await page.getByRole('alert').waitFor();
    assert.ok((await page.getByRole('alert').innerText()).includes('kan inte tas bort'));
    page.once('dialog', (dialog) => dialog.accept());
    await remove.click();
    await page.getByText('Testspelare har tagits bort', { exact: true }).waitFor();
    assert.equal(await remove.count(), 0);
    assert.equal(deletes, 2);
    await page.setViewportSize({ width: 375, height: 1000 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 375);
    await page.screenshot({ path: path.join(dir, 'admin-375.png'), fullPage: true });
    d.assertClean();
    await d.context.close();
    const member = await device(b, { admin: false });
    await member.page.goto(base + '/tabell');
    await member.page
      .getByRole('heading', { name: 'Stryktipstabellen 2026/27', exact: true })
      .waitFor();
    assert.equal(
      await member.page.getByRole('button', { name: /Ta bort spelare|Lägg till omgång/ }).count(),
      0,
    );
    await member.page.goto(base + '/admin');
    await member.page.getByRole('heading', { name: 'Logga in som admin', exact: true }).waitFor();
    assert.equal(await member.page.getByRole('button', { name: /Ta bort spelare/ }).count(), 0);
    member.assertClean();
    await member.context.close();
    console.log(
      'UX review passed: responsive standings, keyboard profiles/sort, heading alignment, shared pickers, retired round button, admin-only player removal and error/cancel handling.',
    );
  } finally {
    await b.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
