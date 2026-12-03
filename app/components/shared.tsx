'use client';
import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, ArrowRight, Box, LoaderCircle } from 'lucide-react';
import { z } from 'zod';
import { api, ApiError, type Session } from './client';
import { validationMessage } from './forms';

export type Requester = <T>(path: string, options?: Parameters<typeof api<T>>[1]) => Promise<T>;
export function useData<T>(request: Requester, session: Session, endpoint: string, enabled = true) {
  return useQuery({ queryKey: ['ops', session.user.id, endpoint], queryFn: ({ signal }) => request<T>(endpoint, { signal }), enabled });
}
export function ErrorText({ error }: { error: unknown }) {
  return <div role="alert" className="error"><AlertCircle size={17}/><span>{error instanceof Error ? error.message : 'The action could not be completed.'}{error instanceof ApiError && error.requestId ? <small>Request {error.requestId}</small> : null}</span></div>;
}
export function QueryView({ query, children }: { query: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown }; children: ReactNode }) {
  if (query.isPending) return <p className="placeholder" role="status"><LoaderCircle className="animate-spin" size={18}/> Loading records…</p>;
  if (query.isError) return <><ErrorText error={query.error}/><button type="button" className="button" onClick={() => query.refetch()}>Retry</button></>;
  return children;
}
export function State({ value }: {value:string}) {
  const tone = ['APPROVED','RELEASED','RECEIVED','DISPATCHED','DONE','PASS','COMPLETE'].includes(value) ? 'good' : ['HOLD','FAILED','FAIL','CANCELED'].includes(value) ? 'danger' : ['DRAFT','PARTIAL','PENDING'].includes(value) ? 'warn' : 'info';
  return <span className={'state '+tone}>{value.toLowerCase().replaceAll('_',' ')}</span>;
}
export function Panel({ title, children, extra }: {title:string;children:ReactNode;extra?:ReactNode}) {
  return <section className="panel"><div className="panel-head"><h2>{title}</h2>{extra}</div>{children}</section>;
}
export function Table<T>({ rows, columns, empty = 'No matching records' }: {rows:T[];columns:{ title:string; cell:(row:T)=>ReactNode }[];empty?:string}) {
  if (!rows.length) return <p className="placeholder"><Box size={18}/>{empty}</p>;
  return <div className="table-wrap" tabIndex={0} role="region" aria-label="Scrollable records"><table><thead><tr>{columns.map(c => <th key={c.title} scope="col">{c.title}</th>)}</tr></thead><tbody>{rows.map((row, idx) => <tr key={(row as {id?:string}).id ?? idx}>{columns.map(c => <td key={c.title}>{c.cell(row)}</td>)}</tr>)}</tbody></table></div>;
}
export function usePage(path: string) {
  const [offset, setOffset] = useState(0);
  const [filter, set] = useState('');
  const limit = 12;
  return {
    endpoint: path + '?limit=' + limit + '&offset=' + offset + (filter ? '&status=' + encodeURIComponent(filter) : ''),
    offset, limit, setOffset, filter,
    setFilter: (value: string) => { set(value); setOffset(0); }
  };
}
export function Pager({ page, count }: {page:ReturnType<typeof usePage>;count:number}) {
  return <div className="pager">
    <button className="button icon" aria-label="Previous page" disabled={!page.offset} onClick={() => page.setOffset(page.offset - page.limit)}><ArrowLeft size={16}/></button>
    <span>{count ? (page.offset+1) + '–' + (page.offset+count) : '0 records on this page'}</span>
    <button className="button icon" aria-label="Next page" disabled={count < page.limit} onClick={() => page.setOffset(page.offset + page.limit)}><ArrowRight size={16}/></button>
  </div>;
}
export type Field = { name: string; label: string; type?: 'number'|'date'|'password'|'email'|'textarea'; options?: { id:string; label:string }[]; lookup?: string; initial?: string|number; placeholder?: string; min?: number; step?: string; required?: boolean };
export interface ActionConfig {
  title: string; path: string; fields?: Field[];
  payload?: (data: Record<string,string>) => unknown;
  mutation?: boolean; render?: (value: unknown) => ReactNode;
}
export { positive, value } from './forms';
export function fields(schema: z.ZodType, form: Record<string,string>) { return schema.parse(form); }
function LookupField({ field, request }: {field: Field & {lookup:string};request:Requester}) {
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<{id:string;name:string}>();
  const limit = 20;
  const endpoint = field.lookup + (field.lookup.includes('?') ? '&' : '?') + 'limit=' + limit + '&offset=' + offset;
  const query = useQuery({ queryKey:['ops','lookup',endpoint], queryFn:({signal}) => request<{id:string;name:string}[]>(endpoint,{signal}) });
  const items = query.data ?? [];
  const options = selected && !items.some(item => item.id === selected.id) ? [selected, ...items] : items;
  return <div>
    <label>{field.label}<select required name={field.name} value={selected?.id ?? ''} onChange={e => setSelected(options.find(item => item.id === e.target.value))}>
      <option value="" disabled>Select {field.label.toLowerCase()}</option>
      {options.map(item => <option key={item.id} value={item.id}>{item.name} · {item.id}</option>)}
    </select></label>
    <QueryView query={query}><div className="pager">
      <button type="button" className="button icon" aria-label={'Previous ' + field.label + ' options'} disabled={offset === 0} onClick={() => setOffset(offset - limit)}><ArrowLeft size={16}/></button>
      <span>{items.length ? (offset + 1) + '–' + (offset + items.length) : 'No options on this page'}</span>
      <button type="button" className="button icon" aria-label={'Next ' + field.label + ' options'} disabled={items.length < limit} onClick={() => setOffset(offset + limit)}><ArrowRight size={16}/></button>
    </div></QueryView>
  </div>;
}
export function ActionForm({ action, request, done, cancel }: {action:ActionConfig;request:Requester;done?:()=>void;cancel?:()=>void}) {
  const client = useQueryClient();
  const [validation, setValidation] = useState<string>();
  const latestKey = useRef<{ fingerprint:string; key:string }|undefined>(undefined);
  const submit = useMutation({
    mutationFn: ({ body, operationId }: { body:unknown;operationId:string }) => request(action.path, { body, operationId, mutation: action.mutation !== false }),
    onSuccess: () => { if (action.mutation !== false) void client.invalidateQueries({ queryKey: ['ops'] }); if (!action.render) done?.(); }
  });
  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidation(undefined);
    try {
      const form = Object.fromEntries(new FormData(event.currentTarget)) as Record<string,string>;
      const body = action.payload?.(form) ?? {};
      const fingerprint = JSON.stringify(body);
      if (latestKey.current?.fingerprint !== fingerprint) latestKey.current = { fingerprint, key: crypto.randomUUID() };
      submit.mutate({ body, operationId: latestKey.current.key });
    } catch (error) {
      setValidation(validationMessage(error));
    }
  }
  return <form className="form" onSubmit={send}>
    {action.fields?.map(field => field.lookup ? <LookupField key={field.name} field={{ ...field, lookup:field.lookup }} request={request}/> : <label key={field.name}>{field.label}
      {field.options ? <select required name={field.name} defaultValue={field.initial ?? ''}><option value="" disabled>Select {field.label.toLowerCase()}</option>{field.options.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
        : field.type === 'textarea' ? <textarea name={field.name} rows={4} required={field.required !== false} defaultValue={field.initial} placeholder={field.placeholder}/>
        : <input required={field.required !== false} type={field.type ?? 'text'} name={field.name} defaultValue={field.initial} placeholder={field.placeholder} min={field.min} step={field.step} autoComplete={field.type === 'password' ? 'current-password' : undefined}/>}
    </label>)}
    {validation ? <ErrorText error={new Error(validation)}/> : null}
    {submit.error ? <ErrorText error={submit.error}/> : null}
    <div className="form-actions">{cancel ? <button className="button" type="button" onClick={cancel}>Cancel</button> : null}<button className="button primary" disabled={submit.isPending}>{submit.isPending ? 'Saving…' : action.title}</button></div>
    {submit.isSuccess && action.render ? action.render(submit.data) : null}
  </form>;
}
