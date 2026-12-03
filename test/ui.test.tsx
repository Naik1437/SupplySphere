// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ErrorText, State, Table } from '../app/components/shared';
afterEach(cleanup);
it('provides semantic table headers and a keyboard reachable scroll region',()=>{
  render(<Table rows={[{id:'lot-1',name:'Aluminium'}]} columns={[{title:'Material',cell:row=>row.name}]}/>);
  expect(screen.getByRole('columnheader',{name:'Material'}).getAttribute('scope')).toBe('col');
  expect(screen.getByRole('region').getAttribute('tabindex')).toBe('0');
  expect(screen.getByRole('cell',{name:'Aluminium'})).toBeTruthy();
});
it('renders errors, empty records, and a hold status with text',()=>{
  render(<><ErrorText error={new Error('Service unavailable')}/><Table rows={[]} columns={[]} /><State value="HOLD"/></>);
  expect(screen.getByRole('alert').textContent).toContain('Service unavailable');
  expect(screen.getByText('No matching records')).toBeTruthy();
  expect(screen.getByText('hold')).toBeTruthy();
});
