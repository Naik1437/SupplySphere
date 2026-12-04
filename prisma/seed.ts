import { Role, type Prisma } from '@prisma/client';
import { passwordHash } from '../api/auth';
import { db } from '../api/core';

const now = Date.now();
const day = 86400_000;
const password = process.env.DEMO_PASSWORD;
if (!password || password.length < 12 || process.env.ALLOW_DEMO_SEED !== 'true') throw new Error('Demo seed requires an explicit local opt-in and a password of at least 12 characters.');
const account = passwordHash(password);
const users: [string, string, Role, string, string, string[], string?, number?][] = [
  ['procurement','Priya Raman','PROCUREMENT','PUNE','OPS',['PUN-RAW']],
  ['supplier','Northstar Metals','SUPPLIER','PUNE','OPS',['PUN-RAW'],'NORTHSTAR'],
  ['warehouse','Dev Malik','WAREHOUSE','PUNE','OPS',['PUN-RAW']],
  ['planner','Anika Desai','PLANNER','PUNE','OPS',['PUN-RAW']],
  ['quality','Mira Shah','QUALITY','PUNE','OPS',['PUN-RAW']],
  ['finance','Arjun Mehta','FINANCE','PUNE','OPS',['PUN-RAW'],undefined,5_000_000],
  ['supplier-alt','Meridian Components','SUPPLIER','PUNE','OPS',['PUN-RAW'],'MERIDIAN'],
  ['warehouse-alt','South warehouse','WAREHOUSE','SURAT','SOUTH',['SUR-RAW']],
  ['finance-alt','Maintenance finance','FINANCE','PUNE','MAINT',['PUN-RAW'],undefined,1000]
];
async function seed(tx: Prisma.TransactionClient) {
  for (const [id,name] of [['PUNE','Pune Manufacturing'],['SURAT','Surat Manufacturing']]) await tx.plant.upsert({ where: { id }, create: { id,name }, update: {} });
  for (const [id,plantId,name] of [['OPS','PUNE','Operations'],['MAINT','PUNE','Maintenance'],['SOUTH','SURAT','Operations']]) await tx.department.upsert({ where: { id }, create: { id,plantId,name }, update: {} });
  for (const [id,plantId,name] of [['PUN-RAW','PUNE','Pune warehouse'],['PUN-AUX','PUNE','Pune overflow'],['SUR-RAW','SURAT','Surat warehouse']]) await tx.warehouse.upsert({ where: { id }, create: { id,plantId,name }, update: {} });
  for (const [id,warehouseId,name] of [['RAW-A1','PUN-RAW','Raw materials · A1'],['FG-B1','PUN-RAW','Finished goods · B1'],['AUX-A1','PUN-AUX','Overflow · A1'],['SUR-A1','SUR-RAW','Raw materials · A1']]) await tx.bin.upsert({ where: { id }, create: { id,warehouseId,name }, update: {} });
  for (const [id,name,baseUnit,kind,safetyStock] of [
    ['AL-001','Aluminium billet','g','RAW',5000],
    ['BR-021','Bearing assembly','ea','RAW',20],
    ['SE-010','Seal kit','ea','RAW',10],
    ['PUMP-02','Flow pump Gen 2','ea','FINISHED',5]
  ] as const) {
    await tx.item.upsert({ where: { id }, create: { id,name,baseUnit,kind,safetyStock }, update: {} });
    await tx.unitConversion.upsert({ where: { itemId_unit: { itemId: id, unit: baseUnit } }, create: { itemId: id, unit: baseUnit, multiplier: 1 }, update: {} });
  }
  await tx.unitConversion.upsert({ where: { itemId_unit: { itemId: 'AL-001', unit: 'kg' } }, create: { itemId: 'AL-001', unit: 'kg', multiplier: 1000 }, update: {} });
  for (const [id,plantId,name,leadDays] of [['NORTHSTAR','PUNE','Northstar Metals',5],['MERIDIAN','PUNE','Meridian Components',8],['SOUTHSTEEL','SURAT','South Steel',4]] as const) await tx.supplier.upsert({ where: { id }, create: { id,plantId,name,leadDays }, update: {} });
  for (const [key,name,role,plantId,departmentId,warehouseIds,supplierId,approvalLimit] of users) {
    const email = key + '@demo.supplysphere.test';
    await tx.user.upsert({ where: { email }, create: { email,name,role,plantId,departmentId,warehouseIds,supplierId,approvalLimit,passwordHash: account }, update: {} });
  }
  for (const version of [1,2]) {
    const id = 'PUMP-BOM-' + version;
    await tx.bomVersion.upsert({ where: { id }, create: { id,itemId:'PUMP-02',plantId:'PUNE',departmentId:'OPS',version,minutesPerUnit:18,lines:{create:[
      {itemId:'AL-001',quantity:version === 1 ? 0.75 : 0.8,unit:'kg',basePerUnit:version === 1 ? 750 : 800},
      {itemId:'BR-021',quantity:2,unit:'ea',basePerUnit:2}
    ]}},update:{} });
  }
  const seeds = [
    { id:'PO-DEMO-METAL', supplierId:'NORTHSTAR', warehouseId:'PUN-RAW', departmentId:'OPS', itemId:'AL-001', quantity:60000, unitCostPaise:12, binId:'RAW-A1', age:45 },
    { id:'PO-DEMO-BEARINGS', supplierId:'MERIDIAN', warehouseId:'PUN-RAW', departmentId:'OPS', itemId:'BR-021', quantity:90, unitCostPaise:12000, binId:'RAW-A1', age:12 },
    { id:'PO-DEMO-SURAT', supplierId:'SOUTHSTEEL', warehouseId:'SUR-RAW', departmentId:'SOUTH', itemId:'AL-001', quantity:15000, unitCostPaise:14, binId:'SUR-A1', age:92 },
    { id:'PO-DEMO-OVERFLOW', supplierId:'NORTHSTAR', warehouseId:'PUN-AUX', departmentId:'OPS', itemId:'AL-001', quantity:7000, unitCostPaise:14, binId:'AUX-A1', age:20 }
  ];
  for (const entry of seeds) {
    if (await tx.purchaseOrder.findUnique({ where: { id: entry.id } })) continue;
    const { id,supplierId,warehouseId,departmentId,itemId,quantity,unitCostPaise,binId,age } = entry;
    const receivedAt = new Date(now - day*age);
    const order = await tx.purchaseOrder.create({ data: { id,supplierId,warehouseId,departmentId,createdAt:new Date(+receivedAt-7*day),dueAt:new Date(+receivedAt+(age===12?-2:1)*day),status:'RECEIVED',lines:{create:{itemId,quantity,received:quantity,unitCostPaise}} }, include: { lines: true } });
    const receipt = await tx.receipt.create({ data: { orderId:id,lineId:order.lines[0].id,quantity,receivedAt,deliveryReference:'DEMO-'+id.toUpperCase(),receivedBinId:binId } });
    const lot = await tx.lot.create({ data: { id:'LOT-'+itemId+'-'+warehouseId,itemId,binId,onHand:0,receiptId:receipt.id,createdAt:receivedAt } });
    await tx.ledger.create({ data: { lotId:lot.id,type:'RECEIPT',quantityDelta:quantity,reservedDelta:0,ref:receipt.id,actorId:'demo-seed',createdAt:receivedAt } });
  }
  for (const [id,supplierId,status,itemId,unitCostPaise,quantity] of [
    ['PO-DEMO-OPEN','NORTHSTAR','ACKNOWLEDGED','AL-001',13,12000],
    ['PO-DEMO-DRAFT','MERIDIAN','DRAFT','BR-021',12000,25],
    ['PO-DEMO-APPROVED','NORTHSTAR','APPROVED','AL-001',13,6000]
  ] as const) await tx.purchaseOrder.upsert({ where: { id }, create: { id,supplierId,warehouseId:'PUN-RAW',departmentId:'OPS',status,dueAt:new Date(now+4*day),lines:{create:{itemId,quantity,unitCostPaise}} }, update: {} });
  for (const [id,quantity] of [['WO-DEMO-18',18],['WO-DEMO-11',11]] as const) await tx.workOrder.upsert({ where: { id }, create: { id,quantity,bomId:'PUMP-BOM-2',warehouseId:'PUN-RAW',departmentId:'OPS' }, update: {} });
}
let code = 0;
try { await db.$transaction(seed, { timeout: 30000 }); console.log('Synthetic SupplySphere data seeded'); }
catch (error) { console.error(JSON.stringify({ event: 'seed_failed', type: (error as Error).name })); code = 1; }
finally { await db.$disconnect(); }
// A CLI script must end when its work ends. In a fresh production-like stack tsx kept the process alive after the seed
// had finished and the database connection was closed (no sockets open), so exit explicitly.
process.exit(code);
