'use client';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { Activity, ArrowRight, BarChart3, Boxes, ChevronRight, ClipboardCheck, ClipboardList, Factory, Layers3, LogOut, RefreshCw, ShoppingCart, Truck, Users, X } from 'lucide-react';
import { z } from 'zod';
import { api, ApiError, roleNames, type Catalog, type Role, type Session } from './client';
import { ActionForm, ErrorText, QueryView, useData, type ActionConfig, type Requester } from './shared';
import { Batches, Executive, Planning, Purchasing, Warehouse, WorkOrders, type Workspace } from './workspaces';

const views = [
  { id:'executive', label:'Executive', group:'Insights', icon:BarChart3, roles:['FINANCE'], title:'Operations overview', description:'Track supplier performance, inventory aging, production yield and fulfillment.' },
  { id:'procurement', label:'Procurement', group:'Supply chain', icon:ShoppingCart, roles:['PROCUREMENT','FINANCE'], title:'Procurement', description:'Manage suppliers and track purchase orders from draft to receipt.' },
  { id:'supplier', label:'Supplier portal', group:'Supply chain', icon:Users, roles:['SUPPLIER'], title:'Supplier portal', description:'Review and acknowledge purchase orders assigned to your account.' },
  { id:'warehouse', label:'Warehouse', group:'Supply chain', icon:Boxes, roles:['WAREHOUSE'], title:'Warehouse', description:'Receive raw materials and inspect lot balances, bins and stock movements.' },
  { id:'planning', label:'Production planning', group:'Manufacturing', icon:Layers3, roles:['PLANNER'], title:'Production planning', description:'Evaluate material shortages and capacity against released BOM revisions.' },
  { id:'work', label:'Work orders', group:'Manufacturing', icon:Factory, roles:['PLANNER','WAREHOUSE'], title:'Work orders', description:'Reserve, release and issue raw material before receiving finished output.' },
  { id:'quality', label:'Quality inspection', group:'Manufacturing', icon:ClipboardCheck, roles:['QUALITY'], title:'Quality inspection', description:'Inspect finished batches and record a hold or release decision.' },
  { id:'dispatch', label:'Dispatch', group:'Manufacturing', icon:Truck, roles:['WAREHOUSE'], title:'Dispatch', description:'Review batch traceability and dispatch goods released by quality.' }
] as const;
type View = typeof views[number];
const groups = ['Insights','Supply chain','Manufacturing'] as const;

let rotation: Promise<Session> | undefined;
function rotate() {
  if (!rotation) rotation = api<Session>('/auth/refresh',{method:'POST'}).finally(() => { rotation=undefined; });
  return rotation;
}
function Brand() {
  return <div className="brand"><span><Layers3 size={20}/></span><strong>SupplySphere</strong></div>;
}
function SignIn({ onLogin }: {onLogin:(session:Session)=>void}) {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState<unknown>();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();setBusy(true);setError(undefined);
    try {
      const credentials=z.object({email:z.email(),password:z.string().min(8,'Enter at least eight characters.')}).safeParse(Object.fromEntries(new FormData(e.currentTarget)));
      if (!credentials.success) throw new Error(credentials.error.issues[0].message);
      onLogin(await api<Session>('/auth/login',{body:credentials.data}));
    } catch(err) {setError(err);} finally {setBusy(false);}
  }
  return <main className="login">
    <section className="login-hero"><Brand/><div><span className="hero-label"><Factory size={18}/> Manufacturing operations</span>
      <h1>From purchase order<br/>to finished goods.</h1>
      <p>Coordinate suppliers, inventory, production, quality and dispatch in one workspace.</p>
    </div><div className="process" aria-hidden="true"><ShoppingCart/><span/><Boxes/><span/><Factory/><span/><ClipboardCheck/><span/><Truck/></div></section>
    <section className="login-main"><form className="form login-form" onSubmit={submit}><div><h2>Sign in</h2><p>Use your SupplySphere work account.</p></div>
      <label>Email<input name="email" type="email" autoComplete="username" required placeholder="name@company.com"/></label>
      <label>Password<input name="password" type="password" autoComplete="current-password" required/></label>
      {error?<ErrorText error={error}/>:null}<button className="button primary" disabled={busy}>{busy?'Signing in…':'Sign in'}<ArrowRight size={17}/></button>
    </form></section>
  </main>;
}
function ActionDialog({action,request,close,saved}: {action:ActionConfig;request:Requester;close:()=>void;saved:()=>void}) {
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{ dialog.current?.showModal(); },[]);
  return <dialog ref={dialog} onCancel={close} aria-labelledby="action-title"><div className="dialog-heading"><h2 id="action-title">{action.title}</h2><button className="button icon" aria-label="Close dialog" onClick={close}><X size={18}/></button></div>
    <ActionForm action={action} request={request} cancel={close} done={saved}/>
  </dialog>;
}
function ViewBody({ view, workspace }: {view:View;workspace:Workspace}) {
  switch(view.id) {
    case 'executive': return <Executive {...workspace}/>;
    case 'procurement': case 'supplier': return <Purchasing {...workspace}/>;
    case 'warehouse': return <Warehouse {...workspace}/>;
    case 'planning': return <Planning {...workspace}/>;
    case 'work': return <WorkOrders {...workspace}/>;
    case 'quality': return <Batches workspace={workspace} mode="quality"/>;
    case 'dispatch': return <Batches workspace={workspace} mode="dispatch"/>;
  }
}
function Dashboard({ session, request, signOut }: { session:Session;request:Requester;signOut:()=>Promise<void> }) {
  const role: Role = session.user.role;
  const visible=views.filter(v => (v.roles as readonly Role[]).includes(role));
  const [selected,setSelected]=useState(visible[0].id);
  const [action,setAction]=useState<ActionConfig>();
  const [notice,setNotice]=useState('');
  const [error,setError]=useState<unknown>();
  const catalog=useData<Catalog>(request,session,'/catalog');
  const client=useQueryClient();
  const view=visible.find(v=>v.id===selected)??visible[0];
  async function leave() {setError(undefined);try{await signOut();}catch(err){setError(err);}}
  return <div className="shell">
    <a href="#main" className="skip">Skip to content</a>
    <aside className="rail">
      <Brand/><div className="workspace-label"><div className="workspace-icon"><Factory size={17}/></div><div><strong>{catalog.data?.plantId ?? 'Operations'}</strong><small>{catalog.data?.departmentId ?? 'Plant workspace'}</small></div></div>
      <nav aria-label="Workspaces">{groups.map(group=>{
        const items=visible.filter(v=>v.group===group);
        return items.length?<div key={group} className="nav-group"><p>{group}</p>{items.map(item=><button key={item.id} type="button" aria-current={selected===item.id?'page':undefined} onClick={()=>{setSelected(item.id);setNotice('');}}>
          <item.icon size={17}/><span>{item.label}</span>{selected===item.id?<ChevronRight className="nav-arrow" size={15}/>:null}
        </button>)}</div>:null;
      })}</nav>
      <div className="profile"><span className="avatar">{session.user.name.split(/\s+/).slice(0,2).map(n=>n[0]).join('')}</span><div><strong>{session.user.name}</strong><small>{roleNames[role]}</small></div><button aria-label="Sign out" title="Sign out" onClick={leave}><LogOut size={17}/></button></div>
    </aside>
    <main className="main" id="main" tabIndex={-1}>
      <header className="top"><div className="crumb"><span>Operations</span><ChevronRight size={14}/><strong>{view.label}</strong></div>
        <button className="button small" onClick={()=>void client.invalidateQueries({queryKey:['ops']})}><RefreshCw size={14}/> Refresh</button>
      </header>
      <div className="content">
        <div className="page-head"><div className="page-icon"><view.icon size={26}/></div><div><h1>{view.title}</h1><p>{view.description}</p></div><span className="live"><Activity size={16}/> {catalog.isSuccess?'Connected':'Workspace'}</span></div>
        {notice?<p role="status" className="notice"><ClipboardList size={18}/>{notice}</p>:null}
        {error?<ErrorText error={error}/>:null}
        <QueryView query={catalog}>{catalog.data?<ViewBody key={view.id} view={view} workspace={{session,request,catalog:catalog.data,open:setAction}}/>:null}</QueryView>
      </div>
    </main>
    {action?<ActionDialog action={action} request={request} close={()=>setAction(undefined)} saved={()=>{setNotice(action.title+' completed.');setAction(undefined);}}/>:null}
  </div>;
}
function AuthenticatedApp() {
  const [session,setSession]=useState<Session|null>();
  const sessionRef=useRef<Session|null>(null);
  const client=useQueryClient();
  const update=useCallback((value:Session|null)=>{sessionRef.current=value;setSession(value);},[]);
  useEffect(()=>{
    let active=true;
    void rotate().then(next=>{if(active)update(next);}).catch(()=>{if(active)update(null);});
    return ()=>{active=false;};
  },[update]);
  const request:Requester=async <T,>(path:string,options:Parameters<typeof api<T>>[1]={})=>{
    const current=sessionRef.current;
    const operationId=options.mutation?(options.operationId??crypto.randomUUID()):undefined;
    try {return await api<T>(path,{...options,operationId,token:current?.accessToken});}
    catch(error) {
      if (!(error instanceof ApiError) || error.status!==401) throw error;
      let active=sessionRef.current;
      if (active===current) {
        try {active=await rotate();update(active);}
        catch(refreshError){client.clear();update(null);throw refreshError;}
      }
      return api<T>(path,{...options,operationId,token:active?.accessToken});
    }
  };
  if (session===undefined) return <p role="status" className="placeholder splash">Opening SupplySphere…</p>;
  if (!session) return <SignIn onLogin={update}/>;
  return <Dashboard key={session.user.id} session={session} request={request} signOut={async ()=>{
    await api('/auth/logout',{method:'POST'});client.clear();update(null);
  }}/>;
}
export function Operations() {
  const [client]=useState(()=>new QueryClient({defaultOptions:{queries:{staleTime:15_000,retry:false}}}));
  return <QueryClientProvider client={client}><AuthenticatedApp/></QueryClientProvider>;
}
