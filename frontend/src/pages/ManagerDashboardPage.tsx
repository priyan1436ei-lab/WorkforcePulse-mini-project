import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { LoadingState, ErrorState } from '../components/UIStates';

const COLORS = ['#4F46E5', '#10B981', '#F59E0B', '#EF4444'];

export function ManagerDashboardPage() {
  const { user } = useAuth();
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [departmentId, setDepartmentId] = useState(user?.department?._id || '');

  const { data: departments } = useQuery({
    queryKey: ['departments'],
    queryFn: async () => (await api.get('/departments')).data.data,
  });

  const { data: coverage, isLoading: covLoading, error: covError } = useQuery({
    queryKey: ['coverage', departmentId, date],
    queryFn: async () =>
      (await api.get(`/workforce/coverage?date=${date}${departmentId ? `&departmentId=${departmentId}` : ''}`)).data.data,
  });

  const { data: workload } = useQuery({
    queryKey: ['workload', departmentId, date],
    queryFn: async () =>
      (await api.get(`/workforce/workload?date=${date}${departmentId ? `&departmentId=${departmentId}` : ''}`)).data.data,
  });

  const { data: conflicts } = useQuery({
    queryKey: ['conflicts', departmentId, date],
    queryFn: async () =>
      (await api.get(`/workforce/conflicts?date=${date}${departmentId ? `&departmentId=${departmentId}` : ''}`)).data.data,
  });

  const { data: leaveReport } = useQuery({
    queryKey: ['leave-report', departmentId],
    queryFn: async () =>
      (await api.get(`/reports/leave${departmentId ? `?departmentId=${departmentId}` : ''}`)).data.data,
  });

  if (covLoading) return <LoadingState label="Computing workforce coverage..." />;
  if (covError) return <ErrorState message="Failed to load department dashboard." />;

  const statusData = (leaveReport?.byStatus || []).map((s: any) => ({
    name: s._id,
    value: s.count,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Department Workload Dashboard</h1>
          <p className="text-sm text-slate-500">Real-time staffing coverage, shortages, and fairness metrics</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {user?.role === 'ADMIN' && (
            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {(departments || []).map((d: any) => (
                <option key={d._id} value={d._id}>
                  {d.name}
                </option>
              ))}
            </select>
          )}
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-100">
          <p className="text-xs font-medium text-slate-500">Workforce Coverage</p>
          <p className="mt-1 text-2xl font-bold text-primary">{coverage?.overallCoveragePercentage ?? 0}%</p>
          <p className="mt-1 text-xs text-slate-500">
            Covered: {coverage?.totalCovered ?? 0} / Required: {coverage?.totalRequired ?? 0}
          </p>
        </div>
        <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-100">
          <p className="text-xs font-medium text-slate-500">Staffing Shortage</p>
          <p className={`mt-1 text-2xl font-bold ${(coverage?.totalShortage ?? 0) > 0 ? 'text-danger' : 'text-success'}`}>
            {coverage?.totalShortage ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">Total Staff: {coverage?.totalStaff ?? 0}</p>
        </div>
        <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-100">
          <p className="text-xs font-medium text-slate-500">On Approved Leave / Pending</p>
          <p className="mt-1 text-2xl font-bold text-warning">
            {coverage?.staffOnApprovedLeave ?? 0} / {coverage?.pendingLeaveRequests ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">Pending requests excluded from current coverage</p>
        </div>
        <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-100">
          <p className="text-xs font-medium text-slate-500">Schedule Conflicts</p>
          <p className={`mt-1 text-2xl font-bold ${(conflicts || []).length > 0 ? 'text-danger' : 'text-success'}`}>
            {(conflicts || []).length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Workload StdDev: {workload?.standardDeviation ?? 0}h</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-100">
          <h2 className="mb-4 text-base font-semibold text-slate-900">Shift Coverage vs Requirement</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={coverage?.shifts || []}>
                <XAxis dataKey="shiftName" tick={{ fontSize: 12 }} />
                <YAxis />
                <Tooltip />
                <Bar dataKey="requiredStaff" fill="#94A3B8" name="Required" radius={[4, 4, 0, 0]} />
                <Bar dataKey="coveredStaff" fill="#4F46E5" name="Covered" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl bg-white p-5 shadow-sm border border-slate-100">
          <h2 className="mb-4 text-base font-semibold text-slate-900">Leave Status Distribution</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                  {statusData.map((_: any, i: number) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
