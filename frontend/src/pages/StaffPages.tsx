import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { LoadingState, ErrorState, EmptyState, StatusBadge } from '../components/UIStates';

// 02. Staff Dashboard
export function StaffDashboardPage() {
  const { user } = useAuth();
  const { data: balances, isLoading: balLoading } = useQuery({
    queryKey: ['my-balances'],
    queryFn: async () => (await api.get('/leaves/balance')).data,
  });
  const { data: leaves, isLoading: leaveLoading } = useQuery({
    queryKey: ['my-leaves'],
    queryFn: async () => (await api.get('/leaves?mine=true')).data.data,
  });
  const { data: shifts, isLoading: shiftLoading } = useQuery({
    queryKey: ['my-shifts'],
    queryFn: async () => (await api.get('/shifts/assignments?mine=true')).data.data,
  });

  if (balLoading || leaveLoading || shiftLoading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Welcome, {user?.name}</h1>
        <p className="text-sm text-slate-500">
          {user?.department?.name} • Employee ID: {user?.employeeId}
        </p>
      </div>

      {balances?.warning && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
          {balances.warning}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(balances?.data || []).map((b: any) => (
          <div key={b._id} className="rounded-xl bg-white p-5 shadow-sm border border-slate-100">
            <p className="text-xs font-medium text-slate-500">{b.leaveType}</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {b.allocatedDays - b.usedDays - b.pendingDays} <span className="text-sm font-normal text-slate-500">days available</span>
            </p>
            <p className="mt-2 text-xs text-slate-500">
              Allocated: {b.allocatedDays} • Used: {b.usedDays} • Pending: {b.pendingDays}
            </p>
          </div>
        ))}
        <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-100">
          <p className="text-xs font-medium text-slate-500">Upcoming Assigned Shifts</p>
          <p className="mt-1 text-2xl font-bold text-primary">{(shifts || []).length}</p>
          <p className="mt-2 text-xs text-slate-500">Weekly Capacity: {user?.weeklyCapacityHours}h</p>
        </div>
      </div>

      <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-100">
        <h2 className="mb-3 text-base font-semibold text-slate-900">Recent Leave Requests</h2>
        {(leaves || []).length === 0 ? (
          <EmptyState title="No leave requests yet" description="Submit a leave request from the Apply Leave page." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2">Type</th>
                  <th className="py-2">Dates</th>
                  <th className="py-2">Days</th>
                  <th className="py-2">Stage</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {leaves.slice(0, 5).map((l: any) => (
                  <tr key={l._id}>
                    <td className="py-2.5 font-medium">{l.leaveType}</td>
                    <td className="py-2.5 text-slate-600">
                      {l.startDate.slice(0, 10)} → {l.endDate.slice(0, 10)}
                    </td>
                    <td className="py-2.5">{l.durationDays}</td>
                    <td className="py-2.5">
                      {l.currentStage}/{l.totalStages}
                    </td>
                    <td className="py-2.5">
                      <StatusBadge status={l.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// 03. Apply Leave
const applySchema = z.object({
  leaveType: z.string().min(1, 'Select a leave type'),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().min(1, 'End date is required'),
  reason: z.string().min(3, 'Please provide a reason'),
});

export function ApplyLeavePage() {
  const queryClient = useQueryClient();
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const { data: policies } = useQuery({
    queryKey: ['policies'],
    queryFn: async () => (await api.get('/admin/policies')).data.data,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof applySchema>>({ resolver: zodResolver(applySchema) });

  const onSubmit = async (values: z.infer<typeof applySchema>) => {
    setMsg(null);
    try {
      await api.post('/leaves', values);
      setMsg({ type: 'success', text: 'Leave request submitted successfully and routed for approval.' });
      reset();
      queryClient.invalidateQueries({ queryKey: ['my-leaves'] });
      queryClient.invalidateQueries({ queryKey: ['my-balances'] });
    } catch (err: any) {
      setMsg({ type: 'error', text: err?.response?.data?.message || 'Failed to submit leave request' });
    }
  };

  return (
    <div className="max-w-xl space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Apply for Leave</h1>
      {msg && (
        <div
          className={`rounded-lg p-3 text-sm ${
            msg.type === 'success' ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'
          }`}
        >
          {msg.text}
        </div>
      )}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 rounded-xl bg-white p-6 shadow-sm border border-slate-100">
        <div>
          <label className="block text-xs font-medium text-slate-700">Leave Type</label>
          <select
            {...register('leaveType')}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">Select leave type...</option>
            {(policies || []).map((p: any) => (
              <option key={p._id} value={p.leaveType}>
                {p.leaveType} (Max {p.maxConsecutiveDays} days)
              </option>
            ))}
          </select>
          {errors.leaveType && <p className="mt-1 text-xs text-red-600">{errors.leaveType.message}</p>}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">Start Date</label>
            <input type="date" {...register('startDate')} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            {errors.startDate && <p className="mt-1 text-xs text-red-600">{errors.startDate.message}</p>}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">End Date</label>
            <input type="date" {...register('endDate')} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            {errors.endDate && <p className="mt-1 text-xs text-red-600">{errors.endDate.message}</p>}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">Reason</label>
          <textarea rows={3} {...register('reason')} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          {errors.reason && <p className="mt-1 text-xs text-red-600">{errors.reason.message}</p>}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {isSubmitting ? 'Submitting...' : 'Submit Leave Request'}
        </button>
      </form>
    </div>
  );
}

// 04. My Leave Balance
export function MyLeaveBalancePage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['my-balances'],
    queryFn: async () => (await api.get('/leaves/balance')).data,
  });

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState message="Failed to load leave balances." />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">My Leave Balance</h1>
      {(data?.data || []).length === 0 ? (
        <EmptyState title="No leave balances configured" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.data.map((b: any) => (
            <div key={b._id} className="rounded-xl bg-white p-6 shadow-sm border border-slate-100">
              <h3 className="font-semibold text-slate-900">{b.leaveType}</h3>
              <p className="mt-2 text-3xl font-bold text-primary">
                {b.allocatedDays - b.usedDays - b.pendingDays}
              </p>
              <p className="text-xs text-slate-500">Available Days ({b.year})</p>
              <div className="mt-4 space-y-1 text-xs text-slate-600 border-t pt-3">
                <div className="flex justify-between"><span>Allocated:</span><span>{b.allocatedDays}</span></div>
                <div className="flex justify-between"><span>Used:</span><span>{b.usedDays}</span></div>
                <div className="flex justify-between"><span>Pending Reservation:</span><span>{b.pendingDays}</span></div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// 05. My Leave History
export function MyLeaveHistoryPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ['my-leaves'],
    queryFn: async () => (await api.get('/leaves?mine=true')).data.data,
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => api.post(`/leaves/${id}/cancel`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-leaves'] });
      queryClient.invalidateQueries({ queryKey: ['my-balances'] });
    },
  });

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState message="Failed to load leave history." />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">My Leave History</h1>
      {(data || []).length === 0 ? (
        <EmptyState title="No leave history found" />
      ) : (
        <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-100 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2">Leave Type</th>
                <th className="py-2">Start</th>
                <th className="py-2">End</th>
                <th className="py-2">Days</th>
                <th className="py-2">Stage</th>
                <th className="py-2">Status</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.map((l: any) => (
                <tr key={l._id}>
                  <td className="py-3 font-medium">{l.leaveType}</td>
                  <td className="py-3">{l.startDate.slice(0, 10)}</td>
                  <td className="py-3">{l.endDate.slice(0, 10)}</td>
                  <td className="py-3">{l.durationDays}</td>
                  <td className="py-3">{l.currentStage}/{l.totalStages}</td>
                  <td className="py-3"><StatusBadge status={l.status} /></td>
                  <td className="py-3">
                    {l.status === 'PENDING' && (
                      <button
                        onClick={() => cancelMutation.mutate(l._id)}
                        className="rounded bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// 06. My Shifts
export function MyShiftsPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['my-shifts'],
    queryFn: async () => (await api.get('/shifts/assignments?mine=true')).data.data,
  });

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState message="Failed to load assigned shifts." />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">My Assigned Shifts</h1>
      {(data || []).length === 0 ? (
        <EmptyState title="No shifts assigned" description="You have no upcoming scheduled shifts." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((a: any) => (
            <div key={a._id} className="rounded-xl bg-white p-5 shadow-sm border border-slate-100">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900">{a.shiftId?.name}</span>
                <span className="rounded bg-indigo-50 px-2 py-0.5 text-xs font-medium text-primary">
                  {a.shiftId?.code}
                </span>
              </div>
              <p className="mt-2 text-sm text-slate-600">Date: {a.date.slice(0, 10)}</p>
              <p className="text-xs text-slate-500">
                Time: {a.shiftId?.startTime} – {a.shiftId?.endTime} ({a.shiftId?.durationHours}h)
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
