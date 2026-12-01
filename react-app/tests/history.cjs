const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { browser, device, stats } = require('./fixture.cjs');
(async () => {
  const b = await browser();
  try {
    const widths = [320, 375, 390, 430, 768, 1024, 1440],
      directory = path.resolve('test-results/history');
    fs.mkdirSync(directory, { recursive: true });
    const reports = [];
    const semantic = async (locator) =>
      locator.evaluate((element) => {
        const copy = element.cloneNode(true);
        copy.querySelectorAll('mat-icon,.mat-icon,.icon').forEach((icon) => icon.remove());
        return copy.textContent.replace(/\s+/g, ' ').trim();
      });
    for (const [appIndex, baseURL] of [
      process.env.ANGULAR_TEST_URL || 'http://127.0.0.1:4200',
      process.env.COUPON_TEST_URL || 'http://127.0.0.1:5173',
    ].entries()) {
      const base = baseURL.replace(/\/$/, '');
      const d = await device(b),
        { page } = d,
        react = appIndex === 1,
        label = react ? 'react' : 'angular';
      await page.goto(base + '/tabell');
      await page.getByRole('heading', { name: 'Stryktipstabellen 2026/27', exact: true }).waitFor();
      await page.waitForFunction(
        () => document.querySelectorAll('.desktop-table-scroll tbody tr').length === 4,
      );
      const standing = await semantic(page.locator('.desktop-table-scroll tbody'));
      const standingCells = await page
        .locator('.desktop-table-scroll tbody tr')
        .evaluateAll((rows) =>
          rows.map((row) =>
            [...row.cells].slice(0, 4).map((cell) => cell.textContent.replace(/\s/g, '')),
          ),
        );
      reports.push({ label, standing, standingCells });
      for (const p of stats())
        assert.ok(standing.includes(p.name) && standing.includes(String(p.score)));
      const tableNames = () =>
        page.locator('.desktop-table-scroll tbody tr td:first-child').allTextContents();
      await page.getByRole('columnheader', { name: 'Namn', exact: true }).click();
      assert.deepEqual(
        (await tableNames()).map((x) => x.trim()),
        ['Adrian', 'Danne', 'Ompen', 'Sillen'],
      );
      await page.getByRole('columnheader', { name: 'Namn', exact: true }).click();
      assert.deepEqual(
        (await tableNames()).map((x) => x.trim()),
        ['Sillen', 'Ompen', 'Danne', 'Adrian'],
      );
      await page.getByRole('columnheader', { name: 'Namn', exact: true }).click();
      assert.deepEqual(
        (await tableNames()).map((x) => x.trim()),
        stats().map((p) => p.name),
      );
      await page.getByRole('button', { name: 'Visa alla omgångar', exact: true }).click();
      await page.waitForFunction(() => document.querySelectorAll('.round-card').length === 6);
      assert.equal(await page.locator('.round-card').count(), 6);
      await page.getByRole('button', { name: 'Visa senaste 3', exact: true }).click();
      await page.waitForFunction(() => document.querySelectorAll('.round-card').length === 3);
      assert.equal(await page.locator('.round-card').count(), 3);
      for (const width of widths) {
        await page.setViewportSize({ width, height: 1000 });
        if (react)
          assert.equal(
            await page.evaluate(() => document.documentElement.scrollWidth),
            width,
            `${label} standings overflow ${width}`,
          );
        await page.screenshot({ path: path.join(directory, `${label}-table-${width}.png`) });
      }
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.locator('.desktop-table-scroll tbody tr').filter({ hasText: 'Ompen' }).click();
      const profile = page.getByRole('dialog');
      await profile.getByText('Säsongshistorik', { exact: true }).waitFor();
      assert.ok((await profile.innerText()).includes('Placering och omgångssegrar'));
      assert.ok((await profile.innerText()).toLowerCase().includes('totalt alla säsonger'));
      const profileText = await semantic(profile);
      reports.at(-1).profile = profileText;
      for (const width of widths) {
        await page.setViewportSize({ width, height: 1000 });
        assert.ok(
          await profile.evaluate((el) => el.scrollWidth <= el.clientWidth),
          `${label} profile overflow ${width}`,
        );
      }
      await profile.getByRole('button', { name: 'Stäng', exact: true }).click();
      await page.goto(base + '/data');
      if (react) await page.getByText('Ligan i siffror', { exact: true }).click();
      await page.getByText('Jämför säsonger', { exact: true }).waitFor();
      await page.getByText('Senaste 4-läggaren', { exact: true }).waitFor();
      await page.locator('app-data,.view-DataView').locator('.comparison').waitFor();
      reports.at(-1).data = await semantic(page.locator('app-data,.view-DataView'));
      await page.getByText('Spelare och form', { exact: true }).click();
      await page.locator('.performance-card').nth(3).waitFor();
      reports.at(-1).performance = await semantic(page.locator('.performance-grid'));
      await page.getByRole('button', { name: 'Ingen', exact: true }).click();
      assert.equal(await page.locator('.performance-card').count(), 0);
      await page
        .locator('.player-picker')
        .getByRole('button', { name: 'Alla', exact: true })
        .click();
      assert.equal(await page.locator('.performance-card').count(), 4);
      await page.getByText('Placeringar', { exact: true }).click();
      await page.getByText('Placering över tid · 2026/27', { exact: false }).waitFor();
      await page.locator('app-data,.view-DataView').getByText('2025/26', { exact: true }).click();
      for (const width of widths) {
        await page.setViewportSize({ width, height: 1000 });
        if (react)
          assert.equal(
            await page.evaluate(() => document.documentElement.scrollWidth),
            width,
            `${label} data overflow ${width}`,
          );
        await page.screenshot({ path: path.join(directory, `${label}-data-${width}.png`) });
      }
      await page.goto(base + '/admin');
      await page.getByRole('heading', { name: 'Administrera ligan', exact: true }).waitFor();
      await page.getByRole('button', { name: 'Flytta ned Ompen', exact: true }).click();
      await page.getByRole('button', { name: 'Spara ordningen', exact: true }).click();
      await page.getByText('Ordningen sparad', { exact: true }).waitFor();
      assert.deepEqual(d.state.rotation, [2, 1, 3, 4]);
      await page.getByRole('button', { name: 'Adrian · skapa inbjudan', exact: true }).click();
      await page.getByLabel('Personlig länk').waitFor();
      assert.ok(
        (await page.getByLabel('Personlig länk').inputValue()).endsWith('/join/mock-invite-token'),
      );
      await page.getByRole('button', { name: 'Kopiera länken', exact: true }).click();
      await page.getByText('Länken kopierad', { exact: true }).waitFor();
      for (const width of widths) {
        await page.setViewportSize({ width, height: 1000 });
        if (react)
          assert.equal(
            await page.evaluate(() => document.documentElement.scrollWidth),
            width,
            `${label} admin overflow ${width}`,
          );
      }
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.goto(base + '/tabell');
      if (react) {
        assert.equal(
          await page.getByRole('button', { name: 'Lägg till omgång', exact: true }).count(),
          0,
        );
        await page
          .locator('.round-card')
          .first()
          .getByRole('button', { name: 'Omgångsbild', exact: true })
          .click();
      } else {
        await page.getByRole('button', { name: 'Lägg till omgång', exact: true }).click();
        const form = page.getByRole('dialog');
        await page.waitForTimeout(100);
        assert.equal(await form.getByLabel('Omgång', { exact: true }).inputValue(), '7');
        assert.equal(await form.getByLabel('Namn', { exact: true }).count(), 4);
        await form.getByLabel('Antal rätt', { exact: true }).first().fill('3');
        await form.getByRole('button', { name: 'Spara', exact: true }).click();
      }
      const images = page.getByRole('dialog');
      await images.getByRole('heading', { name: 'Omgångsbild', exact: true }).waitFor();
      const canvases = images.locator('canvas');
      assert.equal(await canvases.count(), 2);
      assert.ok(
        await canvases.evaluateAll((cs) => cs.every((c) => c.width === 1080 && c.height === 1350)),
      );
      for (const name of ['Ladda ner omgången', 'Ladda ner säsongsläget']) {
        const downloadPromise = page.waitForEvent('download');
        await images.getByRole('button', { name, exact: true }).click();
        const download = await downloadPromise;
        assert.ok(download.suggestedFilename().endsWith(`${react ? 6 : 7}.png`));
        await download.saveAs(path.join(directory, label + '-' + download.suggestedFilename()));
      }
      await images.getByRole('button', { name: 'Stäng', exact: true }).click();
      d.assertClean();
      await d.context.close();
    }
    assert.deepEqual(
      reports[1].standingCells,
      reports[0].standingCells,
      'standings metrics match Angular despite the new layout',
    );
    assert.equal(
      reports[1].profile,
      reports[0].profile,
      'all player profile metrics and history match Angular',
    );
    assert.equal(
      reports[1].data,
      reports[0].data,
      'all existing Data labels and values match Angular',
    );
    assert.equal(
      reports[1].performance,
      reports[0].performance,
      'player form comparisons match Angular',
    );
    fs.writeFileSync(path.join(directory, 'parity.json'), JSON.stringify(reports, null, 2));
    console.log(
      'History parity passed: 7 widths, standings/profile/Data metrics, filters, placements, admin rotation/invite, retired React round creation, two 1080x1350 PNG downloads.',
    );
  } finally {
    await b.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
