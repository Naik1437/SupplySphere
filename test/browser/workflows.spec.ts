import { expect, test, type Browser, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

const roles=['procurement','supplier','warehouse','planner','quality','finance'] as const;
type Role=typeof roles[number];
const password=process.env.DEMO_PASSWORD;
async function login(page:Page,role:Role) {
  if (!password) throw new Error('Configure the local demo password.');
  await page.goto('/');
  await page.getByLabel('Email').fill(role+'@demo.supplysphere.test');
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button',{name:'Sign in'}).click();
  await expect(page.getByRole('navigation',{name:'Workspaces'})).toBeVisible();
}
async function account(browser:Browser,role:Role,baseURL:string) {
  const context=await browser.newContext({baseURL,viewport:{width:1440,height:990}});
  const page=await context.newPage();
  await login(page,role);
  return page;
}
async function confirm(page:Page,button:string) {
  await page.getByRole('dialog').getByRole('button',{name:button,exact:true}).click();
  await expect(page.getByRole('dialog')).toBeHidden();
}
async function screenshot(page:Page,name:string) {
  const directory=process.env.BROWSER_EVIDENCE_DIR ?? 'evidence/screenshots';
  await mkdir(directory,{recursive:true});
  await page.screenshot({path:directory+'/'+name+'.png',fullPage:true});
}
test('auth errors, keyboard, and mobile operations dashboard',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await page.getByLabel('Email').focus();await page.keyboard.type('finance@demo.supplysphere.test');
  await page.keyboard.press('Tab');await page.keyboard.type('invalid-password-1');
  await page.keyboard.press('Tab');await page.keyboard.press('Enter');
  await expect(page.getByRole('alert').filter({hasText:'Email or password is incorrect'})).toBeVisible();
  await login(page,'finance');
  await expect(page.getByRole('heading',{name:'Operations overview'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Inventory aging'})).toBeVisible();
  let allowRequest!: () => void;
  const held = new Promise<void>(resolve => { allowRequest=resolve; });
  await page.route('**/api/v1/purchase-orders?**', async route => {
    await held;
    await route.continue();
  }, { times: 1 });
  await page.getByRole('button',{name:'Procurement',exact:true}).click();
  await page.getByRole('combobox',{name:'Filter status'}).selectOption('RECEIVED');
  await expect(page.getByText('Loading records…',{exact:true})).toBeVisible();
  allowRequest();
  await expect(page.getByRole('columnheader',{name:'Order',exact:true})).toBeVisible();
  await page.route('**/api/v1/analytics', route => route.abort('failed'), { times: 1 });
  await page.getByRole('button',{name:'Executive',exact:true}).click();
  await page.getByRole('button',{name:'Refresh',exact:true}).click();
  await expect(page.getByRole('alert').filter({hasText:/fetch|network/i})).toBeVisible();
  await page.getByRole('button',{name:'Retry',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Inventory aging'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await screenshot(page,'executive-mobile');
  await page.getByRole('button',{name:'Sign out'}).click();
  await expect(page.getByRole('heading',{name:'Sign in'})).toBeVisible();
});
test('all eight workspaces fit mobile and open through keyboard navigation', async ({ browser,baseURL }) => {
  const views = {
    procurement: [['Procurement','Procurement']],
    supplier: [['Supplier portal','Supplier portal']],
    warehouse: [['Warehouse','Warehouse'],['Work orders','Work orders'],['Dispatch','Dispatch']],
    planner: [['Production planning','Production planning'],['Work orders','Work orders']],
    quality: [['Quality inspection','Quality inspection']],
    finance: [['Executive','Operations overview']]
  } as const;
  for (const role of roles) {
    const context = await browser.newContext({baseURL,viewport:{width:390,height:844}});
    const page = await context.newPage();
    try {
      await login(page,role);
      for (const [label,heading] of views[role]) {
        const navigation = page.getByRole('navigation',{name:'Workspaces'}).getByRole('button',{name:label,exact:true});
        await navigation.focus();
        await expect(navigation).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(page.getByRole('heading',{name:heading,level:1})).toBeVisible();
        await expect(navigation).toHaveAttribute('aria-current','page');
        expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      }
    } finally {
      await context.close();
    }
  }
});

test('six role UI journeys from purchase order through released dispatch',async({browser,baseURL})=>{
  const [procurement,supplier,warehouse,planner,quality,finance]=await Promise.all(roles.map(role=>account(browser,role,baseURL!)));
  const unexpected:string[]=[];
  for(const page of [procurement,supplier,warehouse,planner,quality,finance]) {
    page.on('pageerror',error=>unexpected.push(error.message));
    page.on('console',message=>{ if (/Content Security Policy|Refused to/i.test(message.text())) unexpected.push(message.text()); });
  }
  await procurement.getByRole('button',{name:'New purchase order'}).click();
  const order=procurement.getByRole('dialog');
  await order.getByRole('combobox',{name:'Supplier',exact:true}).selectOption('NORTHSTAR');
  await order.getByLabel('Lines: item code, base quantity, unit price in ₹').fill('BR-021,-9,111.73');
  await order.getByRole('button',{name:'Create purchase order',exact:true}).click();
  await expect(order.getByRole('alert')).toBeVisible();
  await order.getByLabel('Lines: item code, base quantity, unit price in ₹').fill('BR-021,9,111.73');
  await confirm(procurement,'Create purchase order');
  const poRow=procurement.getByRole('row').filter({hasText:'₹1,005.57'}).first();
  await expect(poRow).toContainText(/draft/i);
  const ref=(await poRow.locator('.record-id').getAttribute('title'))!;
  const row=(page:Page,id:string)=>page.locator('tr').filter({has:page.locator('[title="'+id+'"]')});
  await finance.getByRole('button',{name:'Procurement',exact:true}).click();
  await finance.getByRole('button',{name:'Refresh',exact:true}).click();
  await row(finance,ref).getByRole('button',{name:'Approve',exact:true}).click();
  await confirm(finance,'Approve order');
  await supplier.getByRole('button',{name:'Refresh',exact:true}).click();
  await row(supplier,ref).getByRole('button',{name:'Acknowledge',exact:true}).click();
  await confirm(supplier,'Acknowledge order');
  await warehouse.getByRole('button',{name:'Refresh',exact:true}).click();
  await row(warehouse,ref).getByRole('button',{name:'Receive BR-021',exact:true}).click();
  await warehouse.getByRole('dialog').getByRole('combobox',{name:'Storage bin',exact:true}).selectOption('RAW-A1');
  await warehouse.getByRole('dialog').getByLabel('Delivery note reference').fill('BROWSER-'+ref);
  await confirm(warehouse,'Receive BR-021');
  await expect(row(warehouse,ref).first()).toContainText(/received/i);
  await planner.getByRole('combobox',{name:'BOM revision',exact:true}).selectOption('PUMP-BOM-2');
  await planner.getByRole('button',{name:'Calculate requirements'}).click();
  await expect(planner.getByText('Capacity shortfall',{exact:true})).toBeVisible();
  await screenshot(planner,'planning-desktop');
  await planner.getByRole('button',{name:'Work orders',exact:true}).click();
  await planner.getByRole('button',{name:'New work order'}).click();
  await planner.getByRole('dialog').getByRole('combobox',{name:'BOM revision',exact:true}).selectOption('PUMP-BOM-2');
  await planner.getByRole('dialog').getByLabel('Planned quantity').fill('2');
  const workResponse=planner.waitForResponse(r=>r.url().endsWith('/api/v1/work-orders') && r.request().method()==='POST');
  await confirm(planner,'Create work order');
  const workRef=(await (await workResponse).json()).data.id as string;
  await planner.getByRole('button',{name:'Production planning',exact:true}).click();
  await expect(row(planner,workRef)).toContainText('Not reserved');
  await row(planner,workRef).getByRole('button',{name:'Reserve material',exact:true}).click();
  await confirm(planner,'Reserve material');
  await expect(row(planner,workRef)).toContainText(/Held on \d+ lots?/);
  await screenshot(planner,'planning-reservations');
  await planner.getByRole('button',{name:'Work orders',exact:true}).click();
  await row(planner,workRef).getByRole('button',{name:'Release',exact:true}).click();
  await confirm(planner,'Release work order');
  await warehouse.getByRole('button',{name:'Work orders',exact:true}).click();
  await row(warehouse,workRef).getByRole('button',{name:'Issue materials',exact:true}).click();
  const issue=warehouse.getByRole('dialog');
  await issue.getByLabel(/Actual Aluminium billet used/).fill('1700');
  await issue.getByRole('button',{name:'Issue materials',exact:true}).click();
  await expect(issue.getByRole('alert')).toContainText('only 1600 is reserved');
  await issue.getByLabel(/Actual Aluminium billet used/).fill('1590');
  await confirm(warehouse,'Issue materials');
  await planner.getByRole('button',{name:'Refresh',exact:true}).click();
  await row(planner,workRef).getByRole('button',{name:'Receive output',exact:true}).click();
  const output=planner.getByRole('dialog');
  await output.getByRole('combobox',{name:'Storage bin',exact:true}).selectOption('FG-B1');
  await output.getByLabel('Good output units').fill('1');
  await output.getByLabel('Scrapped units').fill('1');
  await output.getByRole('button',{name:'Receive output',exact:true}).click();
  await expect(output.getByRole('alert')).toContainText('Explain why material was scrapped');
  await output.getByLabel(/Scrap reason/).fill('Synthetic tool wear');
  const outputResponse=planner.waitForResponse(r=>r.url().endsWith('/output') && r.request().method()==='POST');
  await confirm(planner,'Receive output');
  await quality.getByRole('button',{name:'Refresh',exact:true}).click();
  const batchRef=(await (await outputResponse).json()).data.id as string;
  await expect(row(quality,batchRef)).toContainText(/hold/i);
  await warehouse.getByRole('button',{name:'Dispatch',exact:true}).click();
  await expect(row(warehouse,batchRef).getByRole('button',{name:'Dispatch',exact:true})).toHaveCount(0);
  await row(quality,batchRef).getByRole('button',{name:'Inspect',exact:true}).click();
  await quality.getByRole('dialog').getByRole('combobox',{name:'Result',exact:true}).selectOption('PASS');
  await quality.getByRole('dialog').getByLabel('Inspection notes').fill('Synthetic fit and pressure inspection');
  await confirm(quality,'Record inspection');
  await row(quality,batchRef).getByRole('button',{name:'Release',exact:true}).click();
  await quality.getByRole('dialog').getByLabel('Reason').fill('Dimensions and pressure are within tolerance');
  await confirm(quality,'Release batch');
  await row(quality,batchRef).getByRole('button',{name:'Hold',exact:true}).click();
  await quality.getByRole('dialog').getByLabel('Reason').fill('Retest before dispatch');
  await confirm(quality,'Hold batch');
  await expect(row(quality,batchRef)).toContainText(/hold/i);
  await row(quality,batchRef).getByRole('button',{name:'Inspect',exact:true}).click();
  await quality.getByRole('dialog').getByRole('combobox',{name:'Result',exact:true}).selectOption('PASS');
  await quality.getByRole('dialog').getByLabel('Inspection notes').fill('Packaging retest passed');
  await confirm(quality,'Record inspection');
  await row(quality,batchRef).getByRole('button',{name:'Release',exact:true}).click();
  await quality.getByRole('dialog').getByLabel('Reason').fill('Retest accepted');
  await confirm(quality,'Release batch');
  await warehouse.getByRole('button',{name:'Refresh',exact:true}).click();
  await row(warehouse,batchRef).getByRole('button',{name:'Dispatch',exact:true}).click();
  await warehouse.getByRole('dialog').getByLabel('Destination or customer reference').fill('Synthetic customer, Pune');
  await confirm(warehouse,'Dispatch batch');
  await expect(row(warehouse,batchRef)).toContainText(/dispatched/i);
  await row(warehouse,batchRef).getByRole('button',{name:'Trace batch'}).click();
  await expect(row(warehouse,batchRef).locator('pre')).toContainText('CONSUMED');
  await expect(row(warehouse,batchRef).locator('pre')).toContainText('"consumed": 1590');
  await expect(row(warehouse,batchRef)).toContainText('1 (+1 scrap)');
  await finance.getByRole('button',{name:'Executive',exact:true}).click();
  await finance.getByLabel('From').fill('2020-01-01');
  await expect(finance.getByRole('heading',{name:'Downtime by reason'})).toBeVisible();
  await expect(finance.getByText(/\d+ scrap/).first()).toBeVisible();
  await screenshot(warehouse,'dispatch-desktop');
  expect(unexpected).toEqual([]);
});
test('supplier integration workspace and keyboard scanner resolve both formats',async({browser,baseURL})=>{
  const [procurement,warehouse]=await Promise.all([account(browser,'procurement',baseURL!),account(browser,'warehouse',baseURL!)]);
  const id='WEB-'+randomUUID().slice(0,8).toUpperCase();
  await procurement.getByRole('button',{name:'New supplier',exact:true}).click();
  const dialog=procurement.getByRole('dialog');
  await dialog.getByLabel('Supplier code').fill(id);
  await dialog.getByLabel('Supplier name').fill('Browser Castings');
  await dialog.getByLabel('Lead time in days').fill('6');
  await confirm(procurement,'Create supplier');
  const supplier=procurement.getByRole('row').filter({hasText:id});
  await supplier.getByRole('button',{name:'Rotate webhook key'}).click();
  await dialog.getByRole('button',{name:'Rotate webhook key',exact:true}).click();
  await expect(dialog.getByLabel('New webhook secret')).toHaveText(/^[a-f0-9]{64}$/);
  await dialog.getByRole('button',{name:'Close dialog'}).click();
  await supplier.getByRole('button',{name:'Check mock lead time'}).click();
  await expect(supplier.locator('pre')).toContainText('supplier-mock');
  await procurement.getByRole('button',{name:'Import',exact:true}).click();
  await dialog.getByLabel('File contents').fill('id,name,leadDays\n'+id+',Browser Metals,8');
  await confirm(procurement,'Import CSV');
  await expect(supplier).toContainText('Browser Metals');
  await procurement.getByRole('combobox',{name:'Exchange format',exact:true}).selectOption('edi');
  await procurement.getByRole('button',{name:'Import',exact:true}).click();
  await dialog.getByLabel('File contents').fill('SUP|'+id+'|Browser Extrusion|9');
  await confirm(procurement,'Import EDI');
  await expect(supplier).toContainText('Browser Extrusion');
  const exported=procurement.waitForEvent('download');
  await procurement.getByRole('button',{name:'Export',exact:true}).click();
  expect((await exported).suggestedFilename()).toBe('suppliers.edi');
  const scan=warehouse.getByLabel('Lot code');
  await scan.fill('LOT-AL-001-PUN-RAW');
  await scan.press('Enter');
  await expect(warehouse.getByRole('status').filter({hasText:'Aluminium billet'})).toContainText('on hand');
  await warehouse.getByRole('combobox',{name:'Format',exact:true}).selectOption('qr');
  await scan.fill('SS:LOT-AL-001-PUN-RAW');
  await scan.press('Enter');
  await expect(warehouse.getByRole('status').filter({hasText:'Aluminium billet'})).toContainText('on hand');
  const inventory = warehouse.getByRole('heading', { name: 'Inventory by lot', exact: true }).locator('xpath=../..');
  let stock=inventory.getByRole('row').filter({hasText:'LOT-AL-001-PUN-RAW'});
  while (await stock.count()===0) {
    const next=inventory.getByRole('button',{name:'Next page',exact:true});
    if (await next.isDisabled()) break;
    const loaded=warehouse.waitForResponse(response=>response.url().includes('/api/v1/inventory?'));
    await next.click();
    await loaded;
    await expect(inventory.getByRole('columnheader',{name:'Lot',exact:true})).toBeVisible();
    stock=inventory.getByRole('row').filter({hasText:'LOT-AL-001-PUN-RAW'});
  }
  await stock.getByRole('button',{name:'Adjust',exact:true}).click();
  await warehouse.getByRole('dialog').getByLabel('Quantity change').fill('1');
  await warehouse.getByRole('dialog').getByLabel('Reason').fill('Browser cycle count');
  await confirm(warehouse,'Adjust stock');
  await expect(warehouse.getByRole('row').filter({hasText:'Browser cycle count'}).first()).toContainText('ADJUSTMENT');
});
