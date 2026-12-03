import { expect, test, type Browser, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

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
  await mkdir('evidence/screenshots',{recursive:true});
  await page.screenshot({path:'evidence/screenshots/'+name+'.png',fullPage:true});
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
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await screenshot(page,'executive-mobile');
  await page.getByRole('button',{name:'Sign out'}).click();
  await expect(page.getByRole('heading',{name:'Sign in'})).toBeVisible();
});
test('six role UI journeys from purchase order through released dispatch',async({browser,baseURL})=>{
  const [procurement,supplier,warehouse,planner,quality,finance]=await Promise.all(roles.map(role=>account(browser,role,baseURL!)));
  const unexpected:string[]=[];
  for(const page of [procurement,supplier,warehouse,planner,quality,finance]) page.on('pageerror',error=>unexpected.push(error.message));
  await procurement.getByRole('button',{name:'New purchase order'}).click();
  const order=procurement.getByRole('dialog');
  await order.getByLabel('Supplier',{exact:true}).selectOption('NORTHSTAR');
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
  await warehouse.getByRole('dialog').getByLabel('Storage bin').selectOption('RAW-A1');
  await confirm(warehouse,'Receive BR-021');
  await expect(row(warehouse,ref).first()).toContainText(/received/i);
  await planner.getByLabel('BOM revision').selectOption('PUMP-BOM-2');
  await planner.getByRole('button',{name:'Calculate requirements'}).click();
  await expect(planner.getByText('Capacity shortfall',{exact:true})).toBeVisible();
  await screenshot(planner,'planning-desktop');
  await planner.getByRole('button',{name:'Work orders',exact:true}).click();
  await planner.getByRole('button',{name:'New work order'}).click();
  await planner.getByRole('dialog').getByLabel('BOM revision').selectOption('PUMP-BOM-2');
  await planner.getByRole('dialog').getByLabel('Planned quantity').fill('2');
  const workResponse=planner.waitForResponse(r=>r.url().endsWith('/api/v1/work-orders') && r.request().method()==='POST');
  await confirm(planner,'Create work order');
  const workRef=(await (await workResponse).json()).data.id as string;
  await row(planner,workRef).getByRole('button',{name:'Reserve',exact:true}).click();
  await confirm(planner,'Reserve material');
  await row(planner,workRef).getByRole('button',{name:'Release',exact:true}).click();
  await confirm(planner,'Release work order');
  await warehouse.getByRole('button',{name:'Work orders',exact:true}).click();
  await row(warehouse,workRef).getByRole('button',{name:'Issue materials',exact:true}).click();
  await confirm(warehouse,'Issue materials');
  await planner.getByRole('button',{name:'Refresh',exact:true}).click();
  await row(planner,workRef).getByRole('button',{name:'Receive output',exact:true}).click();
  await planner.getByRole('dialog').getByLabel('Storage bin').selectOption('FG-B1');
  const outputResponse=planner.waitForResponse(r=>r.url().endsWith('/output') && r.request().method()==='POST');
  await confirm(planner,'Receive output');
  await quality.getByRole('button',{name:'Refresh',exact:true}).click();
  const batchRef=(await (await outputResponse).json()).data.id as string;
  await expect(row(quality,batchRef)).toContainText(/hold/i);
  await warehouse.getByRole('button',{name:'Dispatch',exact:true}).click();
  await expect(row(warehouse,batchRef).getByRole('button',{name:'Dispatch',exact:true})).toHaveCount(0);
  await row(quality,batchRef).getByRole('button',{name:'Inspect',exact:true}).click();
  await quality.getByRole('dialog').getByLabel('Result').selectOption('PASS');
  await quality.getByRole('dialog').getByLabel('Inspection notes').fill('Synthetic fit and pressure inspection');
  await confirm(quality,'Record inspection');
  await row(quality,batchRef).getByRole('button',{name:'Release',exact:true}).click();
  await quality.getByRole('dialog').getByLabel('Reason').fill('Dimensions and pressure are within tolerance');
  await confirm(quality,'Release batch');
  await warehouse.getByRole('button',{name:'Refresh',exact:true}).click();
  await row(warehouse,batchRef).getByRole('button',{name:'Dispatch',exact:true}).click();
  await warehouse.getByRole('dialog').getByLabel('Destination or customer reference').fill('Synthetic customer, Pune');
  await confirm(warehouse,'Dispatch batch');
  await expect(row(warehouse,batchRef)).toContainText(/dispatched/i);
  await row(warehouse,batchRef).getByRole('button',{name:'Trace batch'}).click();
  await expect(row(warehouse,batchRef).locator('pre')).toContainText('CONSUMED');
  await screenshot(warehouse,'dispatch-desktop');
  expect(unexpected).toEqual([]);
});
