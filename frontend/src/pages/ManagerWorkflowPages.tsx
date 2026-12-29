import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { LoadingState, ErrorState, EmptyState, StatusBadge } from '../components/UIStates';

// 08. Approval Requests
export function ApprovalRequestsPage() {
  const queryClient = useQueryClient();
  const [comments, setComments] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['pending-approvals'],
    queryFn: async () => (await api.get('/approvals/pending')).data.data,
  });

  const actionMutation = useMutation({
    mutationFn: ({ id, type }: { id: string; type: 'approve' | 'reject' }) =>
      api.post(`/approvals/${id}/${type}`, { comment: comments[id] || '' }),
    onSuccess: () => {
      setFeedback('Approval decision recorded.');
      queryClient.invalidateQueries({ queryKey: ['pending-approvals'] });
      queryClient.invalidateQueries({ queryKey: ['coverage'] });
    },
    onError: (err: any) => {
      setFeedback(err?.response?.data?.message || 'Action failed');
    },
  });

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState message="Failed to load pending approvals." />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Approval Requests Queue</h1>
      {feedback && <div className="rounded-lg bg-indigo-50 p-3 text-sm text-indigo-800">{feedback}</div>}
      {(data || []).length === 0 ? (
        <EmptyState title="No pending approval requests" />
      ) : (
        <div className="space-y-4">
          {data.map((req: any) => (
            <div key={req._id} className="rounded-xl bg-white p-5 shadow-sm border border-slate-100">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="font-semibold text-slate-900">
                    {req.employeeName} ({req.employeeId})
                  </h3>
                  <p className="text-xs text-slate-500">
                    {req.leaveType} • {req.startDate.slice(0, 10)} to {req.endDate.slice(0, 10)} ({req.durationDays} days)
                  </p>
                  <p className="mt-2 text-sm text-slate-700">Reason: {req.reason}</p>
                </div>
                <div className="text-right">
                  <StatusBadge status={req.status} />
                  <p className="mt-1 text-xs text-slate-500">
                    Stage {req.currentStage} of {req.totalStages}
                  </p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-3 border-t pt-3">
                <input
                  type="text"
                  placeholder="Optional approver comment..."
                  value={comments[req._id] || ''}
                  onChange={(e) => setComments({ ...comments, [req._id]: e.target.value })}
                  className="flex-1 min-w-[200px] rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                <button
                  onClick={() => actionMutation.mutate({ id: req._id, type: 'approve' })}
                  className="rounded-lg bg-success px-4 py-1.5 text-sm font-medium text-white hover:bg-emerald-600"
                >
                  Approve
                </button>
                <button
                  onClick={() => actionMutation.mutate({ id: req._id, type: 'reject' })}
                  className="rounded-lg bg-danger px-4 py-1.5 text-sm font-medium text-white hover:bg-red-600"
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// 09. Leave Impact Analysis
export function LeaveImpactAnalysisPage() {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const { data: pending } = useQuery({
    queryKey: ['pending-approvals'],
    queryFn: async () => (await api.get('/approvals/pending')).data.data,
  });

  const { data: sim, isLoading } = useQuery({
    queryKey: ['impact-sim', date, (pending || []).map((p: any) => p._id).join(',')],
    queryFn: async () =>
      (
        await api.post('/workforce/simulate', {
          date,
          leaveRequestIds: (pending || []).map((p: any) => p._id),
        })
      ).data.data,
  });

  if (isLoading) return <LoadingState label="Analysing leave impact..." />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Leave Impact Analysis</h1>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-100">
          <p className="text-xs text-slate-500">Current Coverage</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{sim?.beforeLeave?.averageCoveragePercentage ?? 0}%</p>
          <p className="text-xs text-slate-500">Shortage: {sim?.beforeLeave?.totalShortage ?? 0}</p>
        </div>
        <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-100">
          <p className="text-xs text-slate-500">Projected After Pending Leaves</p>
          <p className="mt-1 text-2xl font-bold text-warning">{sim?.afterLeave?.averageCoveragePercentage ?? 0}%</p>
          <p className="text-xs text-slate-500">Shortage: {sim?.afterLeave?.totalShortage ?? 0}</p>
        </div>
        <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-100">
          <p className="text-xs text-slate-500">After Proposed Replacements</p>
          <p className="mt-1 text-2xl font-bold text-success">{sim?.afterReplacement?.averageCoveragePercentage ?? 0}%</p>
          <p className="text-xs text-slate-500">Unresolved: {sim?.unresolvedPositions ?? 0}</p>
        </div>
      </div>
    </div>
  );
}

// 10. Department Availability
export function DepartmentAvailabilityPage() {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const { data, isLoading, error } = useQuery({
    queryKey: ['dept-availability', date],
    queryFn: async () => (await api.get(`/workforce/availability?date=${date}`)).data,
  });

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState message="Failed to load availability." />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Department Availability</h1>
          {data?.shift && <p className="text-sm text-slate-500">Shift: {data.shift.name}</p>}
        </div>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />
      </div>

      <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-100 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b text-xs uppercase text-slate-500">
            <tr>
              <th className="py-2">Employee</th>
              <th className="py-2">Weekly Hours</th>
              <th className="py-2">Remaining Capacity</th>
              <th className="py-2">Status</th>
              <th className="py-2">Constraints / Notes</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {(data?.data || []).map((row: any) => (
              <tr key={row.employee.id}>
                <td className="py-2.5 font-medium">{row.employee.name}</td>
                <td className="py-2.5">{row.currentWeeklyHours}h</td>
                <td className="py-2.5">{row.remainingCapacityHours}h</td>
                <td className="py-2.5">
                  <StatusBadge status={row.isAvailable ? 'FEASIBLE' : 'UNRESOLVED'} />
                </td>
                <td className="py-2.5 text-xs text-slate-600">
                  {row.isAvailable ? 'Eligible & Available' : row.reasons.join('; ')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// 11. Shift Scheduling
export function ShiftSchedulingPage() {
  const queryClient = useQueryClient();
  const [shiftId, setShiftId] = useState('');
  const [userId, setUserId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));

  const { data: shifts } = useQuery({
    queryKey: ['shifts'],
    queryFn: async () => (await api.get('/shifts')).data.data,
  });
  const { data: employees } = useQuery({
    queryKey: ['employees'],
    queryFn: async () => (await api.get('/employees')).data.data,
  });
  const { data: assignments, isLoading } = useQuery({
    queryKey: ['assignments', date],
    queryFn: async () => (await api.get(`/shifts/assignments?date=${date}`)).data.data,
  });

  const assignMutation = useMutation({
    mutationFn: () => api.post('/shifts/assign', { shiftId, userId, date }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assignments'] });
      queryClient.invalidateQueries({ queryKey: ['coverage'] });
    },
  });

  if (isLoading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Shift Scheduling</h1>

      <div className="flex flex-wrap items-end gap-3 rounded-xl bg-white p-5 shadow-sm border border-slate-100">
        <div>
          <label className="block text-xs font-medium text-slate-700">Date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="mt-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700">Shift</label>
          <select value={shiftId} onChange={(e) => setShiftId(e.target.value)} className="mt-1 rounded-lg border border-slate-300 px-3 py-2 text-sm">
            <option value="">Select shift...</option>
            {(shifts || []).map((s: any) => (
              <option key={s._id} value={s._id}>{s.name} ({s.startTime}-{s.endTime})</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700">Employee</label>
          <select value={userId} onChange={(e) => setUserId(e.target.value)} className="mt-1 rounded-lg border border-slate-300 px-3 py-2 text-sm">
            <option value="">Select employee...</option>
            {(employees || []).map((e: any) => (
              <option key={e._id} value={e._id}>{e.name}</option>
            ))}
          </select>
        </div>
        <button
          onClick={() => assignMutation.mutate()}
          disabled={!shiftId || !userId}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          Assign Shift
        </button>
      </div>

      <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-100 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b text-xs uppercase text-slate-500">
            <tr>
              <th className="py-2">Employee</th>
              <th className="py-2">Shift</th>
              <th className="py-2">Time</th>
              <th className="py-2">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {(assignments || []).map((a: any) => (
              <tr key={a._id}>
                <td className="py-2.5 font-medium">{a.userId?.name}</td>
                <td className="py-2.5">{a.shiftId?.name}</td>
                <td className="py-2.5">{a.shiftId?.startTime} – {a.shiftId?.endTime}</td>
                <td className="py-2.5">{a.date.slice(0, 10)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
