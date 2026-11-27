import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const DEVICE_COLORS = {
  desktop: '#4f46e5',
  mobile: '#10b981',
  tablet: '#f59e0b',
  unknown: '#94a3b8',
};

export function TrendsLineChart({ data = [] }) {
  if (!data.length) {
    return <p className="text-xs text-slate-400 py-10 text-center">No daily trend data in selected window.</p>;
  }
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
          <Tooltip contentStyle={{ borderRadius: '8px', fontSize: '12px' }} />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Line type="monotone" dataKey="views" name="Views" stroke="#6366f1" strokeWidth={2.5} dot={{ r: 3 }} />
          <Line type="monotone" dataKey="starts" name="Starts" stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 3 }} />
          <Line type="monotone" dataKey="submissions" name="Submissions" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ConversionFunnelChart({ stages = [] }) {
  const maxCount = Math.max(1, ...stages.map((s) => s.count || 0));

  return (
    <div className="space-y-4 py-2">
      {stages.map((stage, idx) => {
        const widthPct = Math.round(((stage.count || 0) / maxCount) * 100);
        const barColors = ['bg-indigo-600', 'bg-amber-500', 'bg-emerald-600'];
        return (
          <div key={stage.stage} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800">
                {idx + 1}. {stage.label}
              </span>
              <span className="font-mono text-slate-600">
                {stage.count} sessions
                {stage.conversionFromPrevious !== null && idx > 0
                  ? ` (${stage.conversionFromPrevious}% of prev)`
                  : ''}
              </span>
            </div>
            <div className="h-7 w-full rounded-lg bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-lg transition-all duration-300 ${barColors[idx % barColors.length]}`}
                style={{ width: `${Math.max(widthPct, stage.count > 0 ? 4 : 0)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function FieldErrorsBarChart({ fields = [] }) {
  if (!fields.length) {
    return <p className="text-xs text-slate-400 py-10 text-center">No fields configured.</p>;
  }
  const chartData = fields.map((f) => ({
    name: f.label.length > 18 ? `${f.label.slice(0, 16)}…` : f.label,
    totalErrors: f.totalErrors,
    errorSessions: f.errorSessions,
  }));

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
          <Tooltip contentStyle={{ borderRadius: '8px', fontSize: '12px' }} />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar dataKey="totalErrors" name="Total Errors" fill="#f43f5e" radius={[4, 4, 0, 0]} />
          <Bar dataKey="errorSessions" name="Sessions w/ Error" fill="#fb923c" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function FieldReachHorizontalChart({ fields = [] }) {
  if (!fields.length) {
    return <p className="text-xs text-slate-400 py-10 text-center">No fields configured.</p>;
  }
  const chartData = fields.map((f) => ({
    name: f.label.length > 20 ? `${f.label.slice(0, 18)}…` : f.label,
    reached: f.reachedSessions,
    completed: f.completedSessions,
  }));

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          layout="vertical"
          data={chartData}
          margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
          <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11, fill: '#475569' }} />
          <Tooltip contentStyle={{ borderRadius: '8px', fontSize: '12px' }} />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar dataKey="reached" name="Reached" fill="#6366f1" radius={[0, 4, 4, 0]} />
          <Bar dataKey="completed" name="Completed" fill="#10b981" radius={[0, 4, 4, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DeviceDonutChart({ breakdown = [] }) {
  const nonEmpty = breakdown.filter((d) => d.views > 0);
  if (!nonEmpty.length) {
    return <p className="text-xs text-slate-400 py-10 text-center">No session device data available.</p>;
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={nonEmpty}
            dataKey="views"
            nameKey="deviceCategory"
            cx="50%"
            cy="50%"
            innerRadius={52}
            outerRadius={82}
            paddingAngle={3}
          >
            {nonEmpty.map((entry) => (
              <Cell
                key={entry.deviceCategory}
                fill={DEVICE_COLORS[entry.deviceCategory] || '#94a3b8'}
              />
            ))}
          </Pie>
          <Tooltip contentStyle={{ borderRadius: '8px', fontSize: '12px' }} />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
