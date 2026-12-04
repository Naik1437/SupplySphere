'use client';
import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { z } from 'zod';
import { Workflow, ScanLine, Activity, Truck, Clock3, Factory, Boxes, ArrowUpRight } from 'lucide-react';
import { date, money, number, type Analytics, type Batch, type Bom, type Catalog, type Job, type Ledger, type Lot, type Order, type Plan, type Receipt, type Session, type Supplier, type Work } from './client';
import { ActionForm, ErrorText, fields, Pager, Panel, positive, QueryView, State, Table, useData, usePage, value, type ActionConfig, type Field, type Requester } from './shared';
import { analyticsQuery, dueDate, issuePayload, outputPayload, parseBomLines, parsePurchaseLines } from './forms';

export interface Workspace {
  session: Session;
  request: Requester;
  catalog: Catalog;
  open: (action: ActionConfig) => void;
}
const actionButton = (label: string, onClick: () => void) => <button className="button small" onClick={onClick}>{label}</button>;
const primary = (label: string, onClick: () => void, disabled = false) => <button className="button primary" disabled={disabled} onClick={onClick}>{label}</button>;
const choices = (rows: {id:string;name:string}[]) => rows.map(row => ({id:row.id,label:row.name+' · '+row.id}));
const identifier = (id: string) => <span className="record-id" title={id}>{id.length > 26 ? id.slice(0, 8) + '…' : id}</span>;
const numField = (name:string,label:string,initial?:number,min=1):Field => ({ name,label,type:'number',min,initial });
const warehouseField = (catalog: Catalog):Field => ({name:'warehouseId',label:'Warehouse',options:choices(catalog.warehouses),initial:catalog.warehouses[0]?.id});
const binField = (catalog: Catalog, warehouseId: string):Field => ({name:'binId',label:'Storage bin',options:choices(catalog.warehouses.find(w => w.id === warehouseId)?.bins ?? [])});
const config = (title:string,path:string,fields:Field[] = [],payload?:ActionConfig['payload']):ActionConfig => ({ title,path,fields,payload });
const today = () => new Date().toISOString().slice(0,10);
const reasonField = { name:'reason',label:'Reason',type:'textarea' } as const;

function StatusFilter({ p, values }: {p:ReturnType<typeof usePage>;values:string[]}) {
  return <select aria-label="Filter status" className="filter" value={p.filter} onChange={e => p.setFilter(e.target.value)}>
    <option value="">All statuses</option>{values.map(v => <option key={v} value={v}>{v.toLowerCase()}</option>)}
  </select>;
}
function Paginated<T>({ workspace, path, title, actions, statuses, columns }: {workspace:Workspace;path:string;title:string;actions?:ReactNode;statuses?:string[];columns:Parameters<typeof Table<T>>[0]['columns']}) {
  const p = usePage(path);
  const query = useData<T[]>(workspace.request, workspace.session, p.endpoint);
  return <Panel title={title} extra={<>{statuses ? <StatusFilter p={p} values={statuses}/> : null}{actions}</>}>
    <QueryView query={query}><Table rows={query.data ?? []} columns={columns}/><Pager page={p} count={query.data?.length ?? 0}/></QueryView>
  </Panel>;
}
export function Purchasing(workspace: Workspace) {
  const { session, request, catalog, open } = workspace;
  const role = session.user.role;
  const supplierPage = usePage('/suppliers');
  const suppliers = useData<Supplier[]>(request, session, supplierPage.endpoint, role === 'PROCUREMENT' || role === 'SUPPLIER');
  const newSupplier = (s?:Supplier) => open(config(s ? 'Update supplier' : 'Create supplier','/suppliers',[
    {name:'id',label:'Supplier code',initial:s?.id,placeholder:'SUP-104'},
    {name:'name',label:'Supplier name',initial:s?.name},numField('leadDays','Lead time in days',s?.leadDays,0)
  ], v => fields(z.object({ id:z.string().regex(/^[A-Z0-9-]{1,60}$/,'Use capital letters, digits and hyphens only.'), name:value.refine(n=>!/^[=+@-]/.test(n)&&!/[\r\n|]/.test(n),'Avoid a leading = + @ - and the characters | or line breaks.').max(160), leadDays:z.coerce.number().int().min(0).max(365) }),v)));
  const newPurchase = () => open(config('Create purchase order','/purchase-orders',[
    {name:'supplierId',label:'Supplier',lookup:'/suppliers'}, warehouseField(catalog),
    {name:'dueAt',label:'Expected receipt date',type:'date',initial:today()},
    {name:'lines',label:'Lines: item code, base quantity, unit price in ₹',type:'textarea',placeholder:'AL-001,10000,0.12\nBR-021,20,120'}
  ], v => ({
    ...fields(z.object({ supplierId:value,warehouseId:value }),v) as object,
    dueAt: dueDate(v.dueAt),
    lines: parsePurchaseLines(v.lines)
  })));
  function receiptFields(order: Order, line: Order['lines'][number]) {
    const title = 'Receive ' + line.itemId;
    return config(title, '/receipts', [
      {name:'deliveryReference',label:'Delivery note reference',placeholder:'ASN-1042'},
      binField(catalog,order.warehouseId), numField('quantity','Quantity in ' + line.item.baseUnit,line.quantity-line.received),
      {name:'accepted',label:'Condition',initial:'yes',options:[{id:'yes',label:'Accepted'},{id:'no',label:'Rejected'}]}
    ], v => ({orderId:order.id,lineId:line.id,quantity:positive.parse(v.quantity),binId:value.parse(v.binId),deliveryReference:value.toUpperCase().regex(/^[A-Z0-9][A-Z0-9._/-]{0,79}$/, 'Enter a delivery note reference using letters, digits, . _ / or -.').parse(v.deliveryReference),accepted:v.accepted==='yes'}));
  }
  return <>
    <Paginated<Order> workspace={workspace} path="/purchase-orders" title={role === 'SUPPLIER' ? 'Your orders' : 'Purchase orders'}
      statuses={['DRAFT','APPROVED','ACKNOWLEDGED','PARTIAL','RECEIVED']} actions={role === 'PROCUREMENT' ? primary('New purchase order',newPurchase) : undefined}
      columns={[
        { title:'Order',cell:r=>identifier(r.id) },{ title:'Supplier',cell:r=>r.supplier.name },
        {title:'Delivery due',cell:r=><>{date(r.dueAt)}{+new Date(r.dueAt)<Date.now() && r.status!=='RECEIVED' ? <small className="late">Overdue</small> : null}</>},
        {title:'Total',cell:r=>money(r.lines.reduce((sum,l)=>sum+l.quantity*l.unitCostPaise,0))},
        {title:'Items and receipts',cell:r=>r.lines.map(l=><div key={l.id} className="line-item">{l.itemId} · {number(l.received)} / {number(l.quantity)} {l.item.baseUnit}</div>)},
        {title:'Status',cell:r=><State value={r.status}/>},
        {title:'Actions',cell:r=><div className="row-actions">
          {role === 'FINANCE' && r.status === 'DRAFT' ? actionButton('Approve',()=>open(config('Approve order','/purchase-orders/'+r.id+'/approve'))) : null}
          {role === 'SUPPLIER' && r.status === 'APPROVED' ? actionButton('Acknowledge',()=>open(config('Acknowledge order','/purchase-orders/'+r.id+'/acknowledge'))) : null}
          {role === 'WAREHOUSE' && ['ACKNOWLEDGED','PARTIAL'].includes(r.status) ? r.lines.filter(l=>l.received<l.quantity).map(l=><span key={l.id}>{actionButton('Receive '+l.itemId,()=>open(receiptFields(r,l)))}</span>) : null}
        </div>}
      ]}/>
    {role === 'PROCUREMENT' || role === 'SUPPLIER' ? <Panel title="Supplier directory" extra={role === 'PROCUREMENT' ? primary('New supplier',()=>newSupplier()) : undefined}>
      <QueryView query={suppliers}><Table rows={suppliers.data ?? []} columns={[
        {title:'Supplier',cell:s=>s.name},{title:'Code',cell:s=>identifier(s.id)},{title:'Lead time',cell:s=>s.leadDays+' days'},
        {title:'Actions',cell:s=>role==='PROCUREMENT'? <div className="row-actions">{actionButton('Edit',()=>newSupplier(s))}{actionButton('Rotate webhook key',()=>open(rotateKey(s)))}<OneLookup request={request} path={'/integrations/supplier-mock/'+encodeURIComponent(s.id)} label="Check mock lead time"/></div> : null}
      ]}/><Pager page={supplierPage} count={suppliers.data?.length ?? 0}/></QueryView>
    </Panel> : null}
    {role === 'PROCUREMENT' ? <SupplierExchange workspace={workspace}/> : null}
  </>;
}
const rotateKey = (s: Supplier): ActionConfig => ({
  title: 'Rotate webhook key', path: '/suppliers/' + encodeURIComponent(s.id) + '/webhook-key/rotate', mutation: false,
  render: data => { const key = data as { version: number; secret: string };
    return <div role="status" className="notice"><p>New signing secret for {s.name} (version {key.version}). Copy it now and share it only over a secure channel. The previous secret stops working immediately.</p><pre className="raw" aria-label="New webhook secret">{key.secret}</pre></div>; }
});
function OneLookup({ request,path,label,paged }: {request:Requester;path:string;label:string;paged?:boolean}) {
  const [output,setOutput] = useState<unknown>();
  const [error,setError] = useState<unknown>();
  const [busy,setBusy] = useState(false);
  async function lookup(offset = 0) {
    setBusy(true);
    setError(undefined);
    setOutput(undefined);
    try { setOutput(await request(paged ? path + '?offset=' + offset : path)); } catch (err) { setError(err); } finally { setBusy(false); }
  }
  const tracePage = (output as {tracePage?:{offset:number;limit:number;hasMore:boolean}}|undefined)?.tracePage;
  return <div><button className="button small" disabled={busy} onClick={()=>void lookup()}>{busy?'Checking…':label}</button>
    {error ? <ErrorText error={error}/> : null}{output ? <details open><summary>Response</summary><pre className="raw">{JSON.stringify(output,null,2)}</pre>{tracePage?<div className="pager">
      <button className="button small" disabled={!tracePage.offset} onClick={()=>void lookup(tracePage.offset-tracePage.limit)}>Previous trace page</button>
      <button className="button small" disabled={!tracePage.hasMore} onClick={()=>void lookup(tracePage.offset+tracePage.limit)}>Next trace page</button>
    </div>:null}</details>:null}</div>;
}
function SupplierExchange({workspace}: {workspace:Workspace}) {
  const { request,open }=workspace;
  const [format,setFormat]=useState('csv');
  const [error,setError]=useState<unknown>();
  async function download() {
    setError(undefined);
    try {
      const data=await request<{content:string}>('/integrations/suppliers/export?format='+format);
      const url=URL.createObjectURL(new Blob([data.content], {type:'text/plain'}));
      const link=document.createElement('a');link.href=url;link.download='suppliers.'+format;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    } catch(err) { setError(err); }
  }
  return <Panel title="Supplier data exchange" extra={<><select className="filter" aria-label="Exchange format" value={format} onChange={e=>setFormat(e.target.value)}><option value="csv">CSV</option><option value="edi">EDI segments</option></select>
    {actionButton('Export',download)}{actionButton('Import',()=>open(config('Import '+format.toUpperCase(),'/integrations/suppliers/import',[
      {name:'content',label:'File contents',type:'textarea',placeholder:format==='csv'?'id,name,leadDays\nSUP-104,Example Castings,8':'SUP|SUP-104|Example Castings|8'}
    ], v=>({format,content:value.parse(v.content)}))))}</>}>
    {error?<ErrorText error={error}/>:null}<p className="panel-note">Import validates the whole file before applying supplier changes. Export contains suppliers from your plant.</p>
  </Panel>;
}
type BrowserDetector = new (options:{formats:string[]}) => {detect: (bitmap:ImageBitmap) => Promise<{rawValue:string;format:string}[]>};
function Scanner({ request }: {request:Requester}) {
  const [result,setResult] = useState<Lot>();
  const [error,setError] = useState<unknown>();
  const [busy,setBusy] = useState(false);
  const [code,setCode] = useState('');
  const [format,setFormat] = useState('barcode');
  const file = useRef<HTMLInputElement>(null);
  async function scan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();setError(undefined);setResult(undefined);setBusy(true);
    try {
      const parsed=value.parse(code);
      setResult(await request('/integrations/scan?format='+format+'&code='+encodeURIComponent(parsed)));
    } catch(err) {setError(err);} finally {setBusy(false);}
  }
  async function readImage() {
    const image=file.current?.files?.[0];if(!image)return;
    setError(undefined);
    const Decoder=(window as Window & {BarcodeDetector?:BrowserDetector}).BarcodeDetector;
    if (!Decoder) {setError(new Error('This browser does not support image decoding. Use a keyboard scanner or enter the code.'));return;}
    try {
      const bitmap=await createImageBitmap(image);
      try {
        const decoded=(await new Decoder({formats:['qr_code','code_128','ean_13','code_39']}).detect(bitmap))[0];
        if(!decoded)throw new Error('No supported barcode or QR code found.');
        setCode(decoded.rawValue);setFormat(decoded.format==='qr_code'?'qr':'barcode');
      } finally {bitmap.close();}
    } catch(err) {setError(err);}
  }
  return <Panel title="Scan a lot" extra={<ScanLine size={19}/>}>
    <form className="form inline-form" onSubmit={scan}>
      <label>Format<select value={format} onChange={e=>setFormat(e.target.value)}><option value="barcode">Barcode</option><option value="qr">QR code</option></select></label>
      <label>Lot code<input required value={code} onChange={e=>setCode(e.target.value)} placeholder="Scan or enter a lot ID"/></label>
      <button className="button primary" disabled={busy}>Look up lot</button>
      <label className="button file-label">Decode image<input ref={file} type="file" accept="image/*" onChange={readImage}/></label>
    </form>{error?<ErrorText error={error}/>:null}
    {result?<p className="panel-note" role="status">{result.item.name} · {result.bin.name} · {number(result.onHand)} {result.item.baseUnit} on hand</p>:null}
  </Panel>;
}
export function Warehouse(workspace: Workspace) {
  const { request, open } = workspace;
  return <><Purchasing {...workspace}/>
    <Paginated<Receipt> workspace={workspace} path="/receipts" title="Goods receipts" columns={[
      {title:'Receipt',cell:r=>identifier(r.id)},{title:'Purchase order',cell:r=>identifier(r.orderId)},{title:'Item',cell:r=>r.line.item.name},
      {title:'Received',cell:r=>number(r.quantity)+' '+r.line.item.baseUnit},{title:'Condition',cell:r=><State value={r.accepted?'PASS':'FAIL'}/>},{title:'Date',cell:r=>date(r.receivedAt)}
    ]}/>
    <Paginated<Lot> workspace={workspace} path="/inventory" title="Inventory by lot" columns={[
      {title:'Lot',cell:l=>identifier(l.id)},{title:'Item',cell:l=>l.item.name},{title:'Bin',cell:l=>l.bin.name},
      {title:'On hand',cell:l=>number(l.onHand)+' '+l.item.baseUnit},{title:'Reserved',cell:l=>number(l.reserved)},
      {title:'Available',cell:l=>l.batch?.status==='HOLD'?'On quality hold':number(l.onHand-l.reserved)},
      {title:'Action',cell:l=>l.item.kind==='RAW'?actionButton('Adjust',()=>open(config('Adjust stock','/inventory/adjustments',[numField('delta','Quantity change',undefined,-1000000),reasonField],
        v=>({lotId:l.id,quantityDelta:z.coerce.number().int().refine(n=>n!==0).parse(v.delta),reason:value.parse(v.reason)})))):null}
    ]}/>
    <Paginated<Ledger> workspace={workspace} path="/ledger" title="Stock ledger" columns={[
      {title:'Lot',cell:l=>identifier(l.lotId)},{title:'Movement',cell:l=>l.type},{title:'On hand change',cell:l=>l.quantityDelta},
      {title:'Reservation change',cell:l=>l.reservedDelta},{title:'Reason',cell:l=>l.reason??'—'},{title:'Date',cell:l=>date(l.createdAt)}
    ]}/>
    <Panel title="Stock reconciliation"><div className="panel-body"><OneLookup request={request} path="/inventory/reconciliation" label="Check ledger versus balance"/></div></Panel>
    <Scanner request={request}/>
  </>;
}
export function Planning(workspace: Workspace) {
  const { catalog, request, session, open } = workspace;
  const boms=useData<Bom[]>(request,session,'/boms?limit=100');
  const newBom=()=>open(config('Create BOM revision','/boms',[
    {name:'itemId',label:'Finished item',lookup:'/items?status=FINISHED'},numField('version','Revision'),numField('minutesPerUnit','Minutes per unit'),
    {name:'lines',label:'Components: item code, quantity, unit',type:'textarea',placeholder:'AL-001,0.8,kg\nBR-021,2,ea'}
  ], v=>({
    itemId:value.parse(v.itemId),version:positive.parse(v.version),minutesPerUnit:positive.parse(v.minutesPerUnit),
    lines:parseBomLines(v.lines)
  })));
  const planAction:ActionConfig = { ...config('Calculate requirements','/planning',[
    {name:'bomId',label:'BOM revision',options:(boms.data??[]).map(b=>({id:b.id,label:b.item.name+' · v'+b.version}))},
    warehouseField(catalog),numField('units','Finished units',24),numField('availableMinutes','Available line minutes',480,0),numField('needByDay','Needed in how many days',0,0)
  ], v=>fields(z.object({bomId:value,warehouseId:value,units:positive.max(1_000_000),availableMinutes:z.coerce.number().int().min(0).max(1_000_000),needByDay:z.coerce.number().int().min(0).max(30)}),v)),mutation:false,render:data=><PlanResult result={data as Plan}/> };
  return <>
    <Panel title="Material requirements" extra={<Workflow size={18}/>}>
      <QueryView query={boms}><div className="panel-body"><ActionForm action={planAction} request={request}/></div></QueryView>
    </Panel>
    <Paginated<Work> workspace={workspace} path="/work-orders" title="Material reservations" statuses={['DRAFT','RESERVED','RELEASED']} columns={[
      {title:'Work order',cell:w=>identifier(w.id)},{title:'Product',cell:w=>w.bom.item.name+' · v'+w.bom.version},{title:'Quantity',cell:w=>number(w.quantity)},
      {title:'Material required',cell:w=>w.bom.lines.map(l=><div key={l.item.id} className="line-item">{l.item.name} · {number(l.basePerUnit*w.quantity)} {l.item.baseUnit}</div>)},
      {title:'Reservation',cell:reservationSummary},{title:'Status',cell:w=><State value={w.status}/>},
      {title:'Actions',cell:w=><div className="row-actions">
        {w.status==='DRAFT'?actionButton('Reserve material',()=>open(config('Reserve material','/work-orders/'+w.id+'/reserve'))):null}
        {w.status==='RESERVED'?actionButton('Cancel and return material',()=>open(config('Cancel work order','/work-orders/'+w.id+'/cancel'))):null}
      </div>}
    ]}/>
    <Paginated<Bom> workspace={workspace} path="/boms" title="Bills of materials" actions={primary('New BOM revision',newBom)} columns={[
      {title:'Product',cell:b=>b.item.name},{title:'Version',cell:b=>'v'+b.version},{title:'Line cycle',cell:b=>b.minutesPerUnit+' min / unit'},
      {title:'Components',cell:b=>b.lines.map(l=><div key={l.item.id} className="line-item">{l.item.name} · {l.quantity} {l.unit} ({number(l.basePerUnit)} {l.item.baseUnit})</div>)}
    ]}/>
  </>;
}
function reservationSummary(w:Work) {
  const rows=w.reservations??[];
  const held=rows.filter(r=>r.status==='HELD');
  if (held.length) return 'Held on '+held.length+(held.length===1?' lot':' lots');
  if (rows.some(r=>r.status==='CONSUMED')) return 'Issued to production';
  return w.status==='DRAFT'?'Not reserved':'None held';
}
export function PlanResult({result}: {result:Plan}) {
  const orders=result.materials.filter(m=>m.suggestedOrder);
  return <div className="plan-result" role="status"><div className="stats">
    <Metric label="Forecast next week" value={result.nextPeriodForecast===null?'—':number(result.nextPeriodForecast)} icon={<Factory size={17}/>}/>
    <Metric label="Required capacity" value={number(result.requiredMinutes)+' min'+(result.capacityUtilizationPercent===null?'':' · '+number(result.capacityUtilizationPercent)+'%')} icon={<Clock3 size={17}/>}/>
    <Metric label="Capacity shortfall" value={number(result.capacityShortfallMinutes)+' min'} icon={<Activity size={17}/>}/>
  </div><Table rows={result.materials} columns={[
    {title:'Material',cell:r=>r.itemId},{title:'Gross',cell:r=>number(r.gross)},{title:'Available',cell:r=>number(r.available)},
    {title:'Incoming',cell:r=>number(r.incoming)},{title:'Short by need date',cell:r=>number(r.needByShortage)},
    {title:'Covered by day',cell:r=>r.firstCoveredDay===null?'Not within 30 days':'Day '+r.firstCoveredDay},
    {title:'Reorder point',cell:r=>number(r.reorderPoint)+(r.belowReorderPoint?' · below':'')}
  ]}/>
  {orders.length?<><h3>Suggested orders</h3><Table rows={orders} columns={[
    {title:'Material',cell:r=>r.itemId},{title:'Order quantity',cell:r=>number(r.suggestedOrder!.quantity)},
    {title:'Order by',cell:r=>'Day '+r.suggestedOrder!.orderByDay},
    {title:'Timing',cell:r=>r.suggestedOrder!.lateByDays?<span className="late">{r.suggestedOrder!.lateByDays} days late</span>:'On time'}
  ]}/></>:<p className="panel-note">No additional purchases are needed within the planning horizon.</p>}
  {result.materials.some(m=>m.needByShortage > m.shortage) ? <p className="notice">Scheduled receipts arrive after the need date. Expedite inbound or revise the production date.</p> : null}
  <p className="panel-note">Forecast trend {result.forecast.trendValue===null?'unavailable':number(result.forecast.trendValue)}{result.forecast.backtestMapePercent===null?'':' · backtest error '+number(result.forecast.backtestMapePercent)+'%'}</p>
  <details><summary>Planning assumptions</summary><ul>{result.assumptions.map(a=><li key={a}>{a}</li>)}</ul></details></div>;
}
export function WorkOrders(workspace: Workspace) {
  const { catalog, request, session, open } = workspace;
  const planner=session.user.role==='PLANNER';
  const boms=useData<Bom[]>(request,session,'/boms?limit=100',planner);
  const newOrder=()=>open(config('Create work order','/work-orders',[
    {name:'bomId',label:'BOM revision',options:(boms.data??[]).map(b=>({id:b.id,label:b.item.name+' · v'+b.version}))},warehouseField(catalog),numField('quantity','Planned quantity',12)
  ],v=>fields(z.object({bomId:value,warehouseId:value,quantity:positive}),v)));
  function actions(w:Work) {
    const route='/work-orders/'+w.id+'/';
    return <div className="row-actions">
      {planner && w.status==='DRAFT'?actionButton('Reserve',()=>open(config('Reserve material',route+'reserve'))):null}
      {planner && w.status==='RESERVED'?actionButton('Release',()=>open(config('Release work order',route+'release'))):null}
      {planner && (['DRAFT','RESERVED','RELEASED'].includes(w.status) ||
        (w.status==='CONSUMED' && w.reservations?.every(row=>row.consumed===0)))?actionButton('Cancel order',()=>open(config('Cancel work order',route+'cancel'))):null}
      {!planner && w.status==='RELEASED' ?actionButton('Issue materials',()=>{
        const components=w.bom.lines.map(l=>({itemId:l.item.id,reserved:l.basePerUnit*w.quantity,name:l.item.name,unit:l.item.baseUnit}));
        open(config('Issue materials',route+'consume',components.map(c=>numField('actual:'+c.itemId,'Actual '+c.name+' used ('+number(c.reserved)+' '+c.unit+' reserved)',c.reserved,0)),v=>issuePayload(v,components)));
      }):null}
      {planner && w.status==='CONSUMED'?actionButton('Receive output',()=>open(config('Receive output',route+'output',[
        binField(catalog,w.warehouseId),numField('quantity','Good output units',w.quantity),
        {...numField('scrap','Scrapped units',0,0),required:false},{name:'scrapReason',label:'Scrap reason (required when scrap is above zero)',type:'textarea',required:false}
      ],v=>outputPayload(v,w.quantity)))):null}
      {planner && ['RELEASED','CONSUMED'].includes(w.status)?actionButton('Log downtime',()=>open(config('Log downtime',route+'downtime',[numField('minutes','Minutes'),reasonField],v=>fields(z.object({minutes:positive,reason:value}),v)))):null}
    </div>;
  }
  return <Paginated<Work> workspace={workspace} path="/work-orders" title={planner?'Production schedule':'Material issue queue'} actions={planner?primary('New work order',newOrder,!(boms.data?.length)):undefined}
    statuses={['DRAFT','RESERVED','RELEASED','CONSUMED','COMPLETE','CANCELED']} columns={[
      {title:'Work order',cell:w=>identifier(w.id)},{title:'Product',cell:w=>w.bom.item.name},{title:'Revision',cell:w=>'v'+w.bom.version},
      {title:'Quantity',cell:w=>number(w.quantity)},{title:'Downtime',cell:w=>w.downtimeMin?number(w.downtimeMin)+' min':'—'},{title:'Status',cell:w=><State value={w.status}/>},{title:'Actions',cell:actions}
    ]}/>;
}
export function Batches({workspace,mode}: {workspace:Workspace;mode:'quality'|'dispatch'}) {
  const { open, request }=workspace;
  const quality=mode==='quality';
  const canInspect=workspace.session.user.role==='QUALITY';
  const canDispatch=workspace.session.user.role==='WAREHOUSE';
  return <>
    <Paginated<Batch> workspace={workspace} path="/batches" title={quality?'Inspection queue':'Finished goods and dispatch readiness'} statuses={['HOLD','RELEASED','DISPATCHED']} columns={[
      {title:'Batch',cell:b=>identifier(b.id)},{title:'Product',cell:b=>b.order.bom.item.name},{title:'Units',cell:b=>number(b.quantity)+(b.scrap?' (+'+number(b.scrap)+' scrap)':'')},
      {title:'Latest inspection',cell:b=>b.inspections[0]?<State value={b.inspections[0].result}/>: 'Awaiting inspection'},
      {title:'Status',cell:b=><State value={b.status}/>},{title:'Actions',cell:b=>{
        const path='/batches/'+b.id+'/';
        return <div className="row-actions">
          {quality && canInspect && b.status!=='DISPATCHED'?<>
            {actionButton('Inspect',()=>open(config('Record inspection',path+'inspections',[
              {name:'result',label:'Result',options:[{id:'PASS',label:'Pass'},{id:'FAIL',label:'Fail'}]},{name:'notes',label:'Inspection notes',type:'textarea'}
            ],v=>fields(z.object({result:z.enum(['PASS','FAIL']),notes:value}),v))))}
            {b.status==='RELEASED' ? actionButton('Hold',()=>open(config('Hold batch',path+'hold',[reasonField],v=>({reason:value.parse(v.reason)})))) : null}
            {b.status==='HOLD' && b.inspections[0]?.result==='PASS' ? actionButton('Release',()=>open(config('Release batch',path+'release',[reasonField],v=>({reason:value.parse(v.reason)})))) : null}
          </>:null}
          {!quality && canDispatch && b.status==='RELEASED'?actionButton('Dispatch',()=>open(config('Dispatch batch',path+'dispatch',[
            {name:'destination',label:'Destination or customer reference'}
          ],v=>({destination:value.parse(v.destination)})))):null}
          <OneLookup request={request} path={path+'trace'} label="Trace batch" paged/>
        </div>;
      }}
    ]}/>
    {!quality && canDispatch?<ShippingLookup request={request}/>:null}
  </>;
}
function ShippingLookup({request}: {request:Requester}) {
  const [tracker,setTracker]=useState('');
  return <Panel title="Shipping sandbox"><div className="panel-body"><label className="form single">Test tracker ID (EasyPost or Shippo)<input value={tracker} onChange={e=>setTracker(e.target.value)} placeholder="trk_… or SHIPPO_TRANSIT"/></label>
    {/^[a-zA-Z0-9_]+$/.test(tracker)?<OneLookup key={tracker} request={request} path={'/integrations/shipping-sandbox/'+tracker} label="Check test tracker"/>:null}
  </div></Panel>;
}
function Metric({ label,value,icon }: {label:string;value:string;icon:ReactNode}) {
  return <article className="metric"><div><span>{label}</span><span className="metric-icon">{icon}</span></div><strong>{value}</strong></article>;
}
export function Executive(workspace: Workspace) {
  const { request, session, open }=workspace;
  const [range,setRange]=useState({from:'',to:''});
  let suffix='';
  let rangeError:string|undefined;
  try { suffix=analyticsQuery(range.from,range.to); } catch(err) { rangeError=(err as Error).message; }
  const query=useData<Analytics>(request,session,'/analytics'+suffix,!rangeError);
  const percent=(v:number|null)=>v===null?'—':number(v)+'%';
  const data=query.data;
  const change=(key:'from'|'to',value:string)=>setRange(r=>({...r,[key]:value}));
  return <>
    <Panel title="Reporting window"><form className="form inline-form" onSubmit={e=>e.preventDefault()}>
      <label>From<input type="date" value={range.from} max={range.to||undefined} onChange={e=>change('from',e.target.value)}/></label>
      <label>To<input type="date" value={range.to} min={range.from||undefined} onChange={e=>change('to',e.target.value)}/></label>
      <button type="button" className="button" onClick={()=>setRange({from:'',to:''})}>All time</button>
    </form>{rangeError?<ErrorText error={new Error(rangeError)}/>:null}</Panel>
    <QueryView query={query}>{data?<>
    {data.scope.truncated?<p role="alert" className="error">Results were limited to the newest {number(data.scope.maxRecordsPerMetric)} records per metric. Narrow the reporting window for exact totals.</p>:null}
    <div className="stats">
      <Metric label="Production yield" value={percent(data.productionYield.yieldPercent)+(data.productionYield.scrap?' · '+number(data.productionYield.scrap)+' scrap':'')} icon={<Factory size={18}/>}/>
      <Metric label="Production orders dispatched" value={percent(data.fulfillment.fulfillmentPercent)+' · '+number(data.fulfillment.open)+' open'} icon={<Truck size={18}/>}/>
      <Metric label="Recorded downtime" value={number(data.downtime.downtimeMinutes)+' min'} icon={<Clock3 size={18}/>}/>
      <Metric label="Suppliers measured" value={number(data.supplierPerformance.length)} icon={<Activity size={18}/>}/>
    </div><div className="paired">
      <Panel title="Supplier performance" extra={<ArrowUpRight size={17}/>}><Table rows={data.supplierPerformance} columns={[
        {title:'Supplier',cell:r=>r.supplierId},{title:'Received',cell:r=>number(r.receivedUnits)},
        {title:'On time',cell:r=>percent(r.onTimePercent)},{title:'Avg delay',cell:r=>number(r.averageDelayDays)+' d'},{title:'Accepted',cell:r=>percent(r.acceptedPercent)}
      ]}/></Panel>
      <Panel title="Inventory aging" extra={<Boxes size={18}/>}>{data.inventoryAging.length ? data.inventoryAging.map(({unit,buckets})=><div className="aging" key={unit}>
        {Object.entries(buckets).map(([bucket,units])=><div className="aging-row" key={bucket}>
          <span>{bucket} days</span><progress aria-label={bucket+' days in '+unit} max={Math.max(1,...Object.values(buckets))} value={units}/><strong>{number(units)} {unit}</strong>
        </div>)}
      </div>):<p className="placeholder">No stock at the reporting date.</p>}</Panel>
    </div>
    <Panel title="Downtime by reason"><Table rows={data.downtime.byReason.map(r=>({...r,id:r.reason}))} empty="No itemised downtime in this window" columns={[
      {title:'Reason',cell:r=>r.reason},{title:'Minutes',cell:r=>number(r.minutes)},{title:'Events',cell:r=>number(r.events)}
    ]}/></Panel></>:null}</QueryView>
    <Purchasing {...workspace}/>
    <Paginated<Job> workspace={workspace} path="/jobs" title="Background processing" statuses={['PENDING','RETRY','DONE','FAILED']} columns={[
      {title:'Event',cell:j=>j.kind.replaceAll('-',' ')},{title:'ID',cell:j=>identifier(j.id)},{title:'Date',cell:j=>date(j.createdAt)},
      {title:'Status',cell:j=><State value={j.status}/>},{title:'Action',cell:j=>j.status==='FAILED'?actionButton('Retry',()=>open(config('Retry background job','/jobs/'+j.id+'/retry'))):null}
    ]}/>
  </>;
}
