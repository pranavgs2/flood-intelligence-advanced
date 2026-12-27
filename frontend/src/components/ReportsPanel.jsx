import React from 'react';
import {
  FileText, Download, AlertTriangle, Users, Truck, Droplets,
  CloudRain, Package, Printer,
} from 'lucide-react';

const SEVERITY_STYLE = {
  Critical: 'bg-red-500/15 text-red-400 border-red-500/30',
  Medium: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  Low: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
};

export default function ReportsPanel({ simData, timeStep, modelInfo }) {
  const stats = simData?.overall_stats || {};
  const zones = Object.values(simData?.zones || {}).sort(
    (a, b) => (b.composite_risk_score ?? 0) - (a.composite_risk_score ?? 0)
  );
  const resources = Object.entries(simData?.allocated_resources || {});
  const alerts = simData?.alerts || [];
  const topZoneId = simData?.top_risk_zone;
  const topZoneDispatches = simData?.top_zone_dispatches || [];

  function downloadReport() {
    const lines = [
      `FLOOD INTELLIGENCE REPORT`,
      `Generated: ${new Date().toLocaleString()}`,
      `Scenario: ${simData?.scenario || '—'}   Time step: T+${timeStep * 15} min   Simulation timestamp: ${simData?.timestamp || '—'}`,
      ``,
      `SUMMARY`,
      `Total zones: ${stats.total_zones ?? '—'}`,
      `Critical zones: ${stats.critical_zones ?? '—'}`,
      `People at risk: ${stats.people_at_risk ?? '—'}`,
      `Active dispatches: ${stats.active_dispatches ?? '—'}`,
      `Active alerts: ${stats.active_alerts ?? '—'}`,
      `Weather: ${stats.weather ?? '—'}`,
      `Resource allocation (overall): ${simData?.total_allocated_pct ?? 0}%`,
      ``,
      `ZONE-WISE RISK`,
      ...zones.map((z) =>
        `${z.id} ${z.name} | ${z.severity} | risk=${(z.composite_risk_score ?? 0).toFixed(2)} | ML=${z.ml_flood_probability_pct ?? 'n/a'}% | water=${z.water_level_m}m | pop. at risk=${z.population_at_risk} | villages=${z.affected_villages}`
      ),
      ``,
      `RESOURCE ALLOCATION`,
      ...resources.map(([name, r]) => `${name}: ${r.allocated}/${r.total} (${r.percentage}%) — ${r.status}`),
      ``,
      `ACTIVE ALERTS`,
      ...(alerts.length ? alerts.map((a) => `[${a.severity}] ${a.text} (${a.time})`) : ['None']),
      ``,
      `ML MODEL: ${modelInfo?.model || 'CatBoost'} — ${modelInfo?.accuracy_pct ?? '—'}% measured accuracy on held-out test set`,
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `flood-report-${simData?.scenario || 'sim'}-T${timeStep * 15}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex-1 overflow-auto p-6 space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-2xl font-bold">Flood Intelligence Report</h2>
            <p className="text-slate-400 text-sm">
              Scenario <span className="text-white font-semibold">{simData?.scenario || '—'}</span> ·
              {' '}T+{timeStep * 15} minutes ·{' '}
              {simData?.timestamp ? new Date(simData.timestamp).toLocaleString() : '—'}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={downloadReport}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
          >
            <Download className="w-4 h-4" /> Export
          </button>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 bg-slate-700 hover:bg-slate-600 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
          >
            <Printer className="w-4 h-4" /> Print
          </button>
        </div>
      </div>

      {/* === Summary cards === */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <SummaryCard icon={FileText} color="blue" label="Total Zones" value={stats.total_zones ?? 0} />
        <SummaryCard icon={AlertTriangle} color="red" label="Critical Zones" value={stats.critical_zones ?? 0} />
        <SummaryCard icon={Users} color="amber" label="People at Risk" value={(stats.people_at_risk ?? 0).toLocaleString()} />
        <SummaryCard icon={Truck} color="emerald" label="Active Dispatches" value={stats.active_dispatches ?? 0} />
        <SummaryCard icon={CloudRain} color="indigo" label="Weather" value={stats.weather ?? '—'} small />
      </div>

      {/* === Overall resource allocation === */}
      <div className="bg-[#111A2E] border border-slate-700 rounded-xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold flex items-center gap-2"><Package className="w-4 h-4 text-emerald-400" /> Resource Allocation</h3>
          <span className="text-sm font-bold text-emerald-400">{simData?.total_allocated_pct ?? 0}% overall allocated</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {resources.length === 0 && <p className="text-slate-500 text-sm col-span-full">No allocation data yet — run the simulation on the Dashboard tab.</p>}
          {resources.map(([name, r]) => (
            <div key={name} className="bg-[#0D1527] border border-slate-800 rounded-lg p-3">
              <p className="text-slate-400 text-xs mb-1">{name.replace(/_/g, ' ')}</p>
              <p className="text-lg font-bold text-white">{r.allocated} / {r.total}</p>
              <div className="h-1.5 bg-slate-800 rounded-full mt-2 overflow-hidden">
                <div className="h-full bg-emerald-500" style={{ width: `${Math.min(r.percentage, 100)}%` }} />
              </div>
              <p className="text-[10px] text-slate-500 mt-1">{r.percentage}% · {r.status}</p>
            </div>
          ))}
        </div>
      </div>

      {/* === Zone-wise risk table === */}
      <div className="bg-[#111A2E] border border-slate-700 rounded-xl p-5">
        <h3 className="font-bold mb-3">Zone-wise Flood Risk</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[760px]">
            <thead>
              <tr className="text-slate-400 text-xs uppercase border-b border-slate-700">
                <th className="text-left py-1.5">Zone</th>
                <th className="text-left py-1.5">Severity</th>
                <th className="text-right py-1.5">Risk Score</th>
                <th className="text-right py-1.5">ML Prob.</th>
                <th className="text-right py-1.5">Water Level</th>
                <th className="text-right py-1.5">Pop. at Risk</th>
                <th className="text-right py-1.5">Villages</th>
              </tr>
            </thead>
            <tbody>
              {zones.length === 0 && (
                <tr><td colSpan={7} className="text-slate-500 text-sm py-4 text-center">No simulation data yet.</td></tr>
              )}
              {zones.map((z) => (
                <tr key={z.id} className="border-b border-slate-800/60">
                  <td className="py-1.5 font-medium text-white">
                    {z.id} {z.name}
                    {z.id === topZoneId && <span className="ml-2 text-[10px] text-red-400">HIGHEST RISK</span>}
                  </td>
                  <td className="py-1.5">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${SEVERITY_STYLE[z.severity] || 'bg-slate-700 text-slate-300 border-slate-600'}`}>
                      {z.severity?.toUpperCase()}
                    </span>
                  </td>
                  <td className="text-right py-1.5 text-slate-200">{(z.composite_risk_score ?? 0).toFixed(2)}</td>
                  <td className="text-right py-1.5 text-fuchsia-400 font-semibold">
                    {z.ml_available ? `${z.ml_flood_probability_pct}%` : '—'}
                  </td>
                  <td className="text-right py-1.5 flex items-center justify-end gap-1 text-slate-300">
                    <Droplets className="w-3 h-3 text-blue-400" /> {z.water_level_m} m
                  </td>
                  <td className="text-right py-1.5 text-slate-300">{(z.population_at_risk ?? 0).toLocaleString()}</td>
                  <td className="text-right py-1.5 text-slate-300">{z.affected_villages}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* === Top-risk zone dispatch log === */}
      <div className="bg-[#111A2E] border border-slate-700 rounded-xl p-5">
        <h3 className="font-bold mb-3">
          Dispatch Log {topZoneId && <span className="text-slate-400 font-normal text-sm">— highest-risk zone ({topZoneId})</span>}
        </h3>
        {topZoneDispatches.length === 0 ? (
          <p className="text-slate-500 text-sm">No active dispatches for the highest-risk zone at this time step.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-slate-400 text-xs uppercase border-b border-slate-700">
                <th className="text-left py-1.5">Resource</th>
                <th className="text-right py-1.5">Qty</th>
                <th className="text-left py-1.5">From Depot</th>
                <th className="text-right py-1.5">ETA</th>
                <th className="text-right py-1.5">Status</th>
              </tr>
            </thead>
            <tbody>
              {topZoneDispatches.map((d, i) => (
                <tr key={i} className="border-b border-slate-800/60">
                  <td className="py-1.5 text-white">{d.resource}</td>
                  <td className="text-right py-1.5 text-slate-300">{d.quantity}</td>
                  <td className="py-1.5 text-slate-300">{d.from_depot}</td>
                  <td className="text-right py-1.5 text-slate-300">{d.eta_minutes} min</td>
                  <td className="text-right py-1.5 text-emerald-400">{d.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* === Active alerts === */}
      <div className="bg-[#111A2E] border border-slate-700 rounded-xl p-5">
        <h3 className="font-bold mb-3 flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-amber-400" /> Active Alerts</h3>
        {alerts.length === 0 ? (
          <p className="text-slate-500 text-sm">No active alerts — all zones below Medium severity.</p>
        ) : (
          <ul className="space-y-2">
            {alerts.map((a, i) => (
              <li key={i} className="flex items-center justify-between bg-[#0D1527] border border-slate-800 rounded-lg px-3 py-2 text-sm">
                <span className="text-slate-200">{a.text}</span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${SEVERITY_STYLE[a.severity?.[0] + a.severity?.slice(1).toLowerCase()] || 'bg-slate-700 text-slate-300 border-slate-600'}`}>
                  {a.severity}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="text-slate-500 text-xs">
        ML model accuracy and live what-if predictions are on the dedicated{' '}
        <span className="text-fuchsia-400 font-semibold">ML Model</span> tab. This report reflects the simulation's
        current scenario and time step — change them on the Dashboard tab to regenerate it.
      </p>
    </div>
  );
}

function SummaryCard({ icon: Icon, color, label, value, small }) {
  const colorMap = {
    blue: 'bg-blue-600/20 border-blue-500/30 text-blue-400',
    red: 'bg-red-600/20 border-red-500/30 text-red-400',
    amber: 'bg-amber-600/20 border-amber-500/30 text-amber-400',
    emerald: 'bg-emerald-600/20 border-emerald-500/30 text-emerald-400',
    indigo: 'bg-indigo-600/20 border-indigo-500/30 text-indigo-400',
  };
  return (
    <div className="bg-[#111A2E] border border-slate-700 rounded-xl p-4">
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center border mb-2 ${colorMap[color]}`}>
        <Icon className="w-4 h-4" />
      </div>
      <p className="text-slate-400 text-xs">{label}</p>
      <p className={`${small ? 'text-sm' : 'text-2xl'} font-bold text-white truncate`}>{value}</p>
    </div>
  );
}
