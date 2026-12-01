const assert = require('node:assert/strict');
const { browser, device } = require('./fixture.cjs');
(async () => {
  const b = await browser();
  try {
    const base = new URL('/', process.env.COUPON_TEST_URL || 'http://127.0.0.1:5173/').href;
    const d = await device(b, { seed: false, admin: false });
    const { page } = d;
    await page.goto(base);
    await page.getByRole('heading', { name: 'Välkommen till Stryktipstabellen' }).waitFor();
    assert.equal(d.requests.filter((r) => r.endpoint === 'signup').length, 0);
    await page.goto(base + 'ligakampen');
    await page.getByRole('heading', { name: 'Välkommen till Stryktipstabellen' }).waitFor();
    assert.equal(
      await page.locator('#ligakampen').count(),
      0,
      'league history requires membership',
    );
    await page.goto(base + 'join/personal-invite');
    await page
      .getByText('Din personliga inbjudan aktiverar den här webbläsaren.', { exact: true })
      .waitFor();
    assert.ok(
      page.url().endsWith('/join/personal-invite'),
      'initial guards retain the personal token',
    );
    assert.equal(d.requests.filter((r) => r.endpoint === 'signup').length, 0);
    d.state.fail = 'live_redeem_invite';
    await page.getByRole('button', { name: 'Aktivera den här enheten' }).click();
    await page.getByRole('alert').waitFor();
    assert.equal(d.requests.filter((r) => r.endpoint === 'signup').length, 1);
    d.state.fail = null;
    await page.getByRole('button', { name: 'Aktivera den här enheten' }).click();
    await page.getByText('Ingen kupong ännu.', { exact: true }).waitFor();
    assert.equal(
      d.requests.filter((r) => r.endpoint === 'signup').length,
      1,
      'retry reuses the anonymous session',
    );
    assert.equal(
      d.requests.filter((r) => r.endpoint === 'live_redeem_invite').at(-1).body.p_token,
      'personal-invite',
    );
    await page.goto(base + 'admin');
    await page.getByRole('heading', { name: 'Logga in som admin', exact: true }).waitFor();
    await page.getByLabel('E-post', { exact: true }).fill('admin@example.invalid');
    await page.getByLabel('Lösenord', { exact: true }).fill('fixture-password');
    d.state.fail = 'token';
    await page.getByRole('button', { name: 'Logga in', exact: true }).click();
    await page.getByRole('alert').waitFor();
    assert.ok(
      (await page.getByRole('alert').innerText()).includes('Kontrollera e-post och lösenord'),
    );
    d.state.fail = null;
    d.state.admin = true;
    await page.getByRole('button', { name: 'Logga in', exact: true }).click();
    await page.getByRole('heading', { name: 'Administrera ligan', exact: true }).waitFor();
    await page.getByRole('button', { name: 'A', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Logga ut', exact: true }).click();
    await page.getByRole('heading', { name: 'Välkommen till Stryktipstabellen' }).waitFor();
    assert.equal(
      await page.evaluate(() =>
        localStorage.getItem('sb-stryktipstabellen-ywamyalehanpsnvskgfl.supabase.co-auth'),
      ),
      null,
    );
    d.assertClean();
    await d.context.close();
    console.log(
      'Access passed: guards, invite-token retention, no implicit signup, failed invite/retry keeps identity, separate admin login failure/success, logout and session removal.',
    );
  } finally {
    await b.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
