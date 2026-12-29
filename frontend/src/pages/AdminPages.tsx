import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { LoadingState, ErrorState } from '../components/UIStates';

// 15. Employee Management
export function EmployeeManagementPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['employees'],
    queryFn: async () => (await api.get('/employees')).data.data,
  });

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState message="Failed to load employees." />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Employee Management</h1>
      <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-100 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b text-xs uppercase text-slate-500">
            <tr>
              <th className="py-2">ID</th>
              <th className="py-2">Name</th>
              <th className="py-2">Email</th>
              <th className="py-2">Role</th>
              <th className="py-2">Department</th>
              <th className="py-2">Capacity</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {(data || []).map((e: any) => (
              <tr key={e._id}>
                <td className="py-2.5 font-mono text-xs">{e.employeeId}</td>
                <td className="py-2.5 font-medium">{e.name}</td>
                <td className="py-2.5 text-slate-600">{e.email}</td>
                <td className="py-2.5">{e.role}</td>
                <td className="py-2.5">{e.departmentId?.name}</td>
                <td className="py-2.5">{e.weeklyCapacityHours}h/wk</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// 16. Department Management
export function DepartmentManagementPage() {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const { data, isLoading } = useQuery({
    queryKey: ['departments'],
    queryFn: async () => (await api.get('/departments')).data.data,
  });

  const createMutation = useMutation({
    mutationFn: () => api.post('/departments', { name, code }),
    onSuccess: () => {
      setName('');
      setCode('');
      queryClient.invalidateQueries({ queryKey: ['departments'] });
    },
  });

  if (isLoading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Department Management</h1>
      <div className="flex flex-wrap gap-3 rounded-xl bg-white p-5 shadow-sm border border-slate-100">
        <input placeholder="Department Name" value={name} onChange={(e) => setName(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <input placeholder="Code (e.g. HR)" value={code} onChange={(e) => setCode(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <button onClick={() => createMutation.mutate()} disabled={!name || !code} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white">
          Add Department
        </button>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {(data || []).map((d: any) => (
          <div key={d._id} className="rounded-xl bg-white p-5 shadow-sm border border-slate-100">
            <p className="text-xs font-mono text-primary">{d.code}</p>
            <h3 className="font-semibold text-slate-900">{d.name}</h3>
            <p className="mt-1 text-xs text-slate-500">Manager: {d.managerId?.name || 'Unassigned'}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// 17. Leave Policy Settings
export function LeavePolicySettingsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['policies'],
    queryFn: async () => (await api.get('/admin/policies')).data.data,
  });

  if (isLoading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Leave Policy Settings</h1>
      <div className="grid gap-4 sm:grid-cols-2">
        {(data || []).map((p: any) => (
          <div key={p._id} className="rounded-xl bg-white p-5 shadow-sm border border-slate-100">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-slate-900">{p.leaveType}</h3>
              {p.isDemonstrationPolicy && (
                <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                  Demo Policy
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500">{p.description}</p>
            <p className="mt-3 text-sm">
              Entitlement: <strong>{p.annualEntitlementDays} days/yr</strong> • Max Consecutive: <strong>{p.maxConsecutiveDays} days</strong>
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

// 18. Approval Workflow Settings
export function ApprovalWorkflowSettingsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['workflows'],
    queryFn: async () => (await api.get('/admin/workflows')).data.data,
  });

  if (isLoading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Approval Workflow Settings</h1>
      {(data || []).map((w: any) => (
        <div key={w._id} className="rounded-xl bg-white p-5 shadow-sm border border-slate-100">
          <h3 className="font-semibold text-slate-900">{w.name}</h3>
          <div className="mt-3 flex flex-wrap gap-3">
            {w.stages.map((s: any) => (
              <div key={s.stageOrder} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                <span className="font-bold text-primary">Stage {s.stageOrder}:</span> {s.stageName} ({s.approverRole})
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// 19. Audit Logs
export function AuditLogsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: async () => (await api.get('/admin/audit-logs')).data.data,
  });

  if (isLoading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">System Audit Logs</h1>
      <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-100 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b uppercase text-slate-500">
            <tr>
              <th className="py-2">Timestamp</th>
              <th className="py-2">Actor</th>
              <th className="py-2">Role</th>
              <th className="py-2">Action</th>
              <th className="py-2">Resource</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {(data || []).map((log: any) => (
              <tr key={log._id}>
                <td className="py-2 text-slate-500">{new Date(log.createdAt).toLocaleString()}</td>
                <td className="py-2 font-medium">{log.actorEmail || 'System'}</td>
                <td className="py-2">{log.actorRole || '-'}</td>
                <td className="py-2 font-mono text-primary">{log.action}</td>
                <td className="py-2">{log.resourceType}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// 20. Profile Settings
export function ProfileSettingsPage() {
  const { user } = useAuth();
  return (
    <div className="max-w-lg space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Profile Settings</h1>
      <div className="rounded-xl bg-white p-6 shadow-sm border border-slate-100 space-y-3 text-sm">
        <div className="flex justify-between border-b pb-2">
          <span className="text-slate-500">Name</span>
          <span className="font-medium">{user?.name}</span>
        </div>
        <div className="flex justify-between border-b pb-2">
          <span className="text-slate-500">Employee ID</span>
          <span className="font-mono">{user?.employeeId}</span>
        </div>
        <div className="flex justify-between border-b pb-2">
          <span className="text-slate-500">Email</span>
          <span>{user?.email}</span>
        </div>
        <div className="flex justify-between border-b pb-2">
          <span className="text-slate-500">Role</span>
          <span className="font-semibold text-primary">{user?.role}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Department</span>
          <span>{user?.department?.name}</span>
        </div>
      </div>
    </div>
  );
}
