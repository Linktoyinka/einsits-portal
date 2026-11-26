import { expect, test, type Page } from '@playwright/test';

async function signInAs(page: Page, name: string) {
  await page.goto('/sign-in');
  await page.getByRole('button', { name: new RegExp(name) }).click();
  await expect(page).toHaveURL(/\/tickets$/);
  await expect(page.getByRole('heading', { name: 'Tickets', level: 1 })).toBeVisible();
}

test('client admin sees only their company and never internal notes', async ({ page }) => {
  await signInAs(page, 'Marit Halvorsen');
  await expect(page.getByRole('link', { name: /Fortinet VPN drops at Warman office/ })).toBeVisible();
  await expect(page.getByText(/gift cards/)).toHaveCount(0);

  await page.getByLabel('Priority').selectOption('P2');
  const rows = page.locator('.tickets-grid tbody tr');
  await expect(rows).toHaveCount(3);

  await page.getByRole('link', { name: /Fortinet VPN drops/ }).click();
  await expect(page.getByRole('heading', { name: 'Fortinet VPN drops at Warman office' })).toBeVisible();
  await expect(page.getByText('vpn-disconnect-1042.png')).toBeVisible();
  await expect(page.getByText(/Phase 2 key lifetime/)).toHaveCount(0);
  await expect(page.getByRole('radio', { name: /Internal note/ })).toHaveCount(0);

  // The API refuses another client's ticket even if the URL is typed in.
  const res = await page.request.get('/api/tickets?companyId=dfl');
  expect((await res.json()).length).toBe(0);
});

test('client staff raise a ticket after fixing validation errors @mobile', async ({ page }) => {
  await signInAs(page, 'Dustin Kowalchuk');
  await page.getByRole('link', { name: 'New ticket' }).click();
  await page.getByRole('button', { name: 'Raise ticket' }).click();
  await expect(page.getByText('Add a short summary of the problem.')).toBeVisible();
  await expect(page.getByLabel('Summary')).toBeFocused();

  await page.getByLabel('Summary').fill('Docking station drops the second monitor');
  await page.getByLabel('Category').selectOption('Hardware');
  await page.getByLabel('Affected device').selectOption('HGM-WAR-LT01');
  await page.getByRole('radio', { name: /P3 Medium/ }).check();
  await page.getByLabel('What happened?').fill('Since Monday the second screen goes black when I undock and dock again.');
  await page.getByRole('button', { name: 'Raise ticket' }).click();

  await expect(page.getByRole('heading', { name: 'Docking station drops the second monitor' })).toBeVisible();
  await expect(page.getByText(/raised\. The service desk has it/)).toBeVisible();
  await page.getByRole('link', { name: 'Tickets' }).first().click();
  await expect(page.getByRole('link', { name: 'Docking station drops the second monitor' })).toBeVisible();
});

test('technician assigns, notes, escalates and resolves', async ({ page }) => {
  await signInAs(page, 'Priya Raman');
  await page.getByRole('link', { name: /Printer queue stuck/ }).click();

  await page.getByRole('button', { name: 'Take it' }).click();
  await expect(page.getByLabel('Assignee')).toHaveValue('tech-priya');
  await expect(page.getByLabel('Status')).toHaveValue('open');

  await page.getByRole('radio', { name: /Internal note/ }).check();
  await page.getByRole('textbox', { name: 'Internal note' }).fill('Print spooler hung. Cleared the queue and restarted the service.');
  await page.getByRole('button', { name: 'Add note' }).click();
  await expect(page.getByText('Only EinsITS staff can see this note.').last()).toBeVisible();

  await page.getByRole('button', { name: 'Escalate' }).click();
  await expect(page.getByLabel('Priority')).toHaveValue('P2');

  await page.getByRole('button', { name: 'Resolve' }).click();
  await expect(page.getByLabel('Status')).toHaveValue('resolved');
  await expect(page.getByRole('button', { name: 'Reopen' })).toBeVisible();
});

test('devices link to their tickets and the dashboard draws the month', async ({ page }) => {
  await signInAs(page, 'Priya Raman');
  await page.getByRole('link', { name: 'Devices' }).click();
  await page.getByLabel('Patches').selectOption('overdue');
  await expect(page.getByRole('link', { name: 'HGM-WAR-FW01' })).toBeVisible();
  await page.getByRole('link', { name: 'HGM-WAR-FW01' }).click();
  await expect(page.getByText(/Needs attention/)).toBeVisible();
  await page.getByRole('link', { name: 'Fortinet VPN drops at Warman office' }).click();
  await expect(page).toHaveURL(/\/tickets\/\d+$/);

  await page.getByRole('link', { name: 'Service dashboard' }).click();
  await expect(page.getByText('First response this month')).toBeVisible();
  await expect(page.locator('.chart-svg rect.bar-resolved').first()).toBeVisible();
  await page.getByLabel('Client', { exact: true }).selectOption({ label: 'Halvorsen Grain' });
  await expect(page.getByText(/Halvorsen Grain$/).first()).toBeVisible();
});

test('command palette jumps to a device from the keyboard', async ({ page }) => {
  await signInAs(page, 'Priya Raman');
  await page.keyboard.press('Control+k');
  const input = page.getByRole('combobox', { name: 'Search tickets and devices' });
  await expect(input).toBeFocused();
  await input.fill('HGM-SRV01');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/devices\/HGM-SRV01$/);
  await expect(page.getByRole('heading', { name: 'HGM-SRV01' })).toBeVisible();
});

test('client staff cannot open the dashboard, even directly', async ({ page }) => {
  await signInAs(page, 'Dustin Kowalchuk');
  await expect(page.getByRole('link', { name: 'Service dashboard' })).toHaveCount(0);
  const res = await page.request.get('/api/dashboard');
  expect(res.status()).toBe(403);
});
