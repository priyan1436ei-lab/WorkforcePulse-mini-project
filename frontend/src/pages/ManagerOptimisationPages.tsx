import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { LoadingState, ErrorState, EmptyState, StatusBadge } from '../components/UIStates';

// 12. Replacement Recommendations
export function ReplacementRecommendationsPage() {
  const queryClient = useQueryClient();
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [msg, setMsg] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['recommendations', date],
    queryFn: async () => (await api.post('/workforce/recommend', { date })).data.data,
  });

  const confirmMutation = useMutation({
    mutationFn: ({ shiftId, userId }: { shiftId: string; userId: string }) =>
      api.post('/shifts/assign', { shiftId, userId, date, isAdditionalShift: true }),
    onSuccess: () => {
      setMsg('Replacement confirmed and shift assigned.');
      queryClient.invalidateQueries({ queryKey: ['recommendations'] });
      queryClient.invalidateQueries({ queryKey: ['coverage'] });
    },
  });

  if (isLoading) return <LoadingState label="Generating replacement recommendations..." />;
  if (error) return <ErrorState message="Failed to compute recommendations." />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Smart Replacement Recommendations</h1>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
      </div>

      {msg && <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>}

      {(data || []).map((rec: any) => (
        <div key={rec.shiftId} className="rounded-xl bg-white p-5 shadow-sm border border-slate-100 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-slate-900">{rec.shiftName}</h3>
              <p className="text-xs text-slate-500">Shortage: {rec.shortageCount} • Unresolved: {rec.unresolvedShortage}</p>
            </div>
            <StatusBadge status={rec.status} />
          </div>

          {rec.candidates.length === 0 ? (
            <p className="text-xs text-slate-500">
              {rec.shortageCount === 0 ? 'No shortage on this shift.' : 'No eligible replacement candidates found.'}
            </p>
          ) : (
            <div className="divide-y">
              {rec.candidates.slice(0, 5).map((c: any) => (
                <div key={c.userId} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {c.employeeName} <span className="text-xs text-primary">(Score: {c.score})</span>
                    </p>
                    <p className="text-xs text-slate-500">{c.explanation}</p>
                  </div>
                  <button
                    onClick={() => confirmMutation.mutate({ shiftId: rec.shiftId, userId: c.userId })}
                    className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Confirm & Assign
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// 13. What-If Simulation
export function WhatIfSimulationPage() {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const { data: pending } = useQuery({
    queryKey: ['pending-approvals'],
    queryFn: async () => (await api.get('/approvals/pending')).data.data,
  });

  const simMutation = useMutation({
    mutationFn: () => api.post('/workforce/simulate', { date, leaveRequestIds: selectedIds }),
  });

  const toggleId = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const sim = simMutation.data?.data?.data;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">What-If Simulation</h1>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
      </div>

      <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-100 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">Select Pending Leave Requests to Simulate</h2>
        {(pending || []).length === 0 ? (
          <EmptyState title="No pending leave requests to simulate" />
        ) : (
          <div className="space-y-2">
            {pending.map((p: any) => (
              <label key={p._id} className="flex items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(p._id)}
                  onChange={() => toggleId(p._id)}
                  className="rounded border-slate-300"
                />
                <span>
                  {p.employeeName} — {p.leaveType} ({p.startDate.slice(0, 10)} to {p.endDate.slice(0, 10)})
                </span>
              </label>
            ))}
          </div>
        )}
        <button
          onClick={() => simMutation.mutate()}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Run Non-Destructive Simulation
        </button>
      </div>

      {sim && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-100">
            <p className="text-xs text-slate-500">Before Leave</p>
            <p className="text-xl font-bold">{sim.beforeLeave.averageCoveragePercentage}% Coverage</p>
            <p className="text-xs text-slate-500">Shortage: {sim.beforeLeave.totalShortage} • StdDev: {sim.beforeLeave.fairness.standardDeviation}h</p>
          </div>
          <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-100">
            <p className="text-xs text-slate-500">After Simulated Leave</p>
            <p className="text-xl font-bold text-warning">{sim.afterLeave.averageCoveragePercentage}% Coverage</p>
            <p className="text-xs text-slate-500">Shortage: {sim.afterLeave.totalShortage} • StdDev: {sim.afterLeave.fairness.standardDeviation}h</p>
          </div>
          <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-100">
            <p className="text-xs text-slate-500">After Suggested Replacements</p>
            <p className="text-xl font-bold text-success">{sim.afterReplacement.averageCoveragePercentage}% Coverage</p>
            <p className="text-xs text-slate-500">Unresolved: {sim.unresolvedPositions} • StdDev: {sim.afterReplacement.fairness.standardDeviation}h</p>
          </div>
        </div>
      )}
    </div>
  );
}

// 14. Reports and Analytics
export function ReportsAnalyticsPage() {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const { data: fairness, isLoading } = useQuery({
    queryKey: ['report-fairness', date],
    queryFn: async () => (await api.get(`/reports/fairness?date=${date}`)).data.data,
  });
  const { data: conflicts } = useQuery({
    queryKey: ['report-conflicts', date],
    queryFn: async () => (await api.get(`/reports/conflicts?date=${date}`)).data.data,
  });

  if (isLoading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Reports & Analytics</h1>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-100">
          <p className="text-xs text-slate-500">Average Weekly Workload</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{fairness?.averageHours ?? 0}h</p>
        </div>
        <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-100">
          <p className="text-xs text-slate-500">Workload Standard Deviation</p>
          <p className="mt-1 text-2xl font-bold text-primary">{fairness?.standardDeviation ?? 0}h</p>
        </div>
        <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-100">
          <p className="text-xs text-slate-500">Detected Conflicts</p>
          <p className="mt-1 text-2xl font-bold text-danger">{(conflicts || []).length}</p>
        </div>
      </div>
    </div>
  );
}
