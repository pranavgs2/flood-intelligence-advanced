import React, { useState } from 'react';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, XAxis, YAxis, Tooltip, Legend,
  ResponsiveContainer, CartesianGrid, Cell, LabelList,
} from 'recharts';
import { Cpu, Target, Activity, Gauge, FlaskConical, Loader2, TrendingUp } from 'lucide-react';

const SEVERITY_COLOR = {
  Critical: '#FF2E93',
  Medium: '#FFA500',
  Low: '#00E676',
};

const DEFAULT_PREDICT_FORM = {
  Rainfall_mm: 180,
  River_Level_m: 4.2,
  River_Discharge_m3s: 2000,
  Soil_Moisture_pct: 80,
  Humidity_pct: 88,
  Temperature_C: 25,
  Elevation_m: 15,
  Slope_deg: 3,
  Drainage_Capacity_pct: 40,
  Urbanization_pct: 60,
  Deforestation_pct: 25,
  Population_Density: 1000,
  Historical_Floods: 3,
  Soil_Type: 'Silty',
  Land_Cover: 'Urban',
};

export default function ModelPerformancePanel({ modelInfo, simData }) {
  const [form, setForm] = useState(DEFAULT_PREDICT_FORM);
  const [livePrediction, setLivePrediction] = useState(null);
  const [predicting, setPredicting] = useState(false);
  const [history, setHistory] = useState([]);

  const zones = Object.values(simData?.zones || {});
  const chartData = zones
    .map((z) => ({
      name: z.id,
      ml: z.ml_flood_probability_pct ?? 0,
      rule: Math.round((z.rule_based_risk_score ?? 0) * 100),
      severity: z.severity,
    }))
    .sort((a, b) => b.ml - a.ml);

  const comparisonRows = Object.entries(modelInfo?.all_models_compared || {});

  const [lastChanged, setLastChanged] = useState(null);

  async function runLivePredict() {
    setPredicting(true);
    try {
      const res = await fetch('/api/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      setLivePrediction(data);
      if (data.available !== false) {
        setHistory((h) => {
          const next = [
            ...h,
            {
              n: h.length + 1,
              flood: data.flood_probability,
              noFlood: data.no_flood_probability,
              changed: lastChanged ? `${lastChanged.key.replace(/_/g, ' ')} → ${lastChanged.value}` : 'initial',
            },
          ];
          return next.slice(-20); // keep the most recent 20 runs
        });
      }
    } catch (err) {
      setLivePrediction({ available: false, error: String(err) });
    } finally {
      setPredicting(false);
    }
  }

  function updateField(name, value) {
    const parsed = name === 'Soil_Type' || name === 'Land_Cover' ? value : Number(value);
    setForm((f) => ({ ...f, [name]: parsed }));
    setLastChanged({ key: name, value: parsed });
  }

  function resetHistory() {
    setHistory([]);
  }

  return (
    <div className="flex-1 overflow-auto p-6 space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-fuchsia-600/20 border border-fuchsia-500/30 flex items-center justify-center text-fuchsia-400">
          <Cpu className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-2xl font-bold">Machine Learning Model Performance</h2>
          <p className="text-slate-400 text-sm">
            Real, measured metrics from the trained CatBoost classifier — plus live predictions for the current simulation.
          </p>
        </div>
      </div>

      {/* === Headline measured metrics (static — not a simulation output) === */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard
          icon={Target}
          color="emerald"
          label={`${modelInfo?.model || 'CatBoost'} Accuracy`}
          value={modelInfo ? `${modelInfo.accuracy_pct}%` : '—'}
          sub="measured on 3,000-row held-out test set"
        />
        <StatCard
          icon={Gauge}
          color="blue"
          label="F1 Score"
          value={modelInfo?.f1_score ?? '—'}
          sub="precision/recall balance"
        />
        <StatCard
          icon={Activity}
          color="indigo"
          label="ROC-AUC"
          value={modelInfo?.roc_auc ?? '—'}
          sub="class separation quality"
        />
        <StatCard
          icon={FlaskConical}
          color="amber"
          label="Model Status"
          value={modelInfo?.model_loaded ? 'Loaded' : 'Unavailable'}
          sub={`${modelInfo?.features?.length ?? 0} input features`}
        />
      </div>

      {/* === All 5 trained models compared === */}
      <div className="bg-[#111A2E] border border-slate-700 rounded-xl p-5">
        <h3 className="font-bold mb-1">All Trained Models (real comparison)</h3>
        <p className="text-slate-500 text-xs mb-4">
          Every model below was trained and evaluated on the same 80/20 split. CatBoost is the one deployed live.
        </p>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-slate-400 text-xs uppercase border-b border-slate-700">
              <th className="text-left py-1.5">Model</th>
              <th className="text-right py-1.5">Accuracy</th>
              <th className="text-right py-1.5">F1 Score</th>
              <th className="text-right py-1.5">ROC-AUC</th>
            </tr>
          </thead>
          <tbody>
            {comparisonRows.map(([name, m]) => (
              <tr key={name} className="border-b border-slate-800/60">
                <td className="py-1.5 font-medium text-white">
                  {name}
                  {name === modelInfo?.model && (
                    <span className="ml-2 text-[10px] text-emerald-400">ACTIVE</span>
                  )}
                </td>
                <td className="text-right py-1.5 text-emerald-400 font-semibold">{(m.accuracy * 100).toFixed(2)}%</td>
                <td className="text-right py-1.5 text-slate-300">{m.f1_score.toFixed(4)}</td>
                <td className="text-right py-1.5 text-slate-300">{m.roc_auc.toFixed(4)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* === LIVE: current simulation's per-zone ML probability === */}
      <div className="bg-[#111A2E] border border-slate-700 rounded-xl p-5">
        <div className="flex items-center justify-between mb-1">
          <h3 className="font-bold">Live Per-Zone ML Flood Probability</h3>
          <span className="flex items-center gap-1.5 text-[10px] text-emerald-400 font-bold uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> live — step {simData?.step ?? 0}, {simData?.scenario || '—'}
          </span>
        </div>
        <p className="text-slate-500 text-xs mb-4">
          CatBoost's flood probability (coloured by severity: green Low, amber Medium, red Critical) vs. the rule-based score (grey) for every zone, at the currently selected
          time step and scenario. Change the scenario/step on the Dashboard tab and come back — this updates live.
        </p>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
              <YAxis stroke="#64748b" fontSize={12} domain={[0, 100]} unit="%" />
              <Tooltip
                cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                contentStyle={{ background: '#0D1527', border: '1px solid #334155', borderRadius: 8, fontSize: 12 }}
                labelStyle={{ color: '#e2e8f0' }}
                itemStyle={{ color: '#e2e8f0' }}
                formatter={(value, name) => [`${value}%`, name]}
              />
              <Bar dataKey="rule" fill="#475569" radius={[4, 4, 0, 0]} name="Rule-based" />
              <Bar dataKey="ml" radius={[4, 4, 0, 0]} name="ML (CatBoost)">
                {chartData.map((entry, idx) => (
                  <Cell key={idx} fill={SEVERITY_COLOR[entry.severity] || '#d946ef'} />
                ))}
                <LabelList dataKey="ml" position="top" formatter={(v) => `${v}%`} fill="#e2e8f0" fontSize={10} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* === LIVE: what-if predictor form (independent of the simulation) === */}
      <div className="bg-[#111A2E] border border-slate-700 rounded-xl p-5">
        <h3 className="font-bold mb-1">Try the Model Directly (what-if prediction)</h3>
        <p className="text-slate-500 text-xs mb-4">
          Calls <code className="text-slate-400">POST /api/predict</code> with whatever values you enter below —
          scored by the real CatBoost model, independent of the running simulation.
        </p>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          {Object.keys(DEFAULT_PREDICT_FORM).map((key) => (
            <label key={key} className="flex flex-col gap-1">
              <span className="text-slate-400">{key.replace(/_/g, ' ')}</span>
              {key === 'Soil_Type' || key === 'Land_Cover' ? (
                <select
                  value={form[key]}
                  onChange={(e) => updateField(key, e.target.value)}
                  className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white"
                >
                  {(key === 'Soil_Type' ? ['Sandy', 'Clay', 'Loam', 'Silty'] : ['Forest', 'Wetland', 'Urban', 'Agricultural']).map(
                    (opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    )
                  )}
                </select>
              ) : (
                <input
                  type="number"
                  value={form[key]}
                  onChange={(e) => updateField(key, e.target.value)}
                  className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white"
                />
              )}
            </label>
          ))}
        </div>

        <button
          onClick={runLivePredict}
          disabled={predicting}
          className="mt-4 flex items-center gap-2 bg-fuchsia-600 hover:bg-fuchsia-500 disabled:opacity-60 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
        >
          {predicting && <Loader2 className="w-4 h-4 animate-spin" />}
          Run Prediction
        </button>

        {livePrediction && (
          <div className="mt-4 bg-[#0D1527] border border-slate-800 rounded-lg p-4">
            {livePrediction.available === false ? (
              <p className="text-red-400 text-sm">{livePrediction.error || 'Prediction unavailable.'}</p>
            ) : (
              <div className="flex items-center gap-6 flex-wrap">
                <div>
                  <p className="text-[10px] text-slate-400 uppercase">Flood Probability</p>
                  <p className="text-3xl font-black text-fuchsia-400">{livePrediction.flood_probability}%</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400 uppercase">No-Flood Probability</p>
                  <p className="text-xl font-bold text-emerald-400">{livePrediction.no_flood_probability}%</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400 uppercase">Model</p>
                  <p className="text-sm font-semibold text-white">{livePrediction.model} ({livePrediction.model_accuracy_pct}% accuracy)</p>
                </div>
                <div className="w-40 h-40">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={[
                          { name: 'Flood', value: livePrediction.flood_probability },
                          { name: 'No Flood', value: livePrediction.no_flood_probability },
                        ]}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={35}
                        outerRadius={60}
                        startAngle={90}
                        endAngle={-270}
                        isAnimationActive
                        animationDuration={500}
                      >
                        <Cell fill="#d946ef" />
                        <Cell fill="#10b981" />
                      </Pie>
                      <Tooltip
                        contentStyle={{ background: '#0D1527', border: '1px solid #334155', borderRadius: 8, fontSize: 12 }}
                        labelStyle={{ color: '#e2e8f0' }}
                        itemStyle={{ color: '#e2e8f0' }}
                        formatter={(value, name) => [`${value}%`, name]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        )}

        {/* === Live-updating graph: how the prediction moves as you change inputs === */}
        {history.length > 0 && (
          <div className="mt-5 bg-[#0D1527] border border-slate-800 rounded-lg p-4">
            <div className="flex items-center justify-between mb-1">
              <h4 className="font-bold text-sm flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-fuchsia-400" />
                Flood Probability Over Your Changes
              </h4>
              <button
                onClick={resetHistory}
                className="text-[10px] text-slate-400 hover:text-slate-200 uppercase font-semibold"
              >
                Clear
              </button>
            </div>
            <p className="text-slate-500 text-xs mb-3">
              Each point is one "Run Prediction" click, in order. Hover a point to see which field you changed
              just before that run, so you can see exactly how the model's output moved.
            </p>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={history} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="n" stroke="#64748b" fontSize={11} label={{ value: 'run #', position: 'insideBottom', offset: -2, fill: '#64748b', fontSize: 10 }} />
                  <YAxis stroke="#64748b" fontSize={11} domain={[0, 100]} unit="%" />
                  <Tooltip
                    contentStyle={{ background: '#0D1527', border: '1px solid #334155', borderRadius: 8, fontSize: 12 }}
                    labelStyle={{ color: '#e2e8f0' }}
                    itemStyle={{ color: '#e2e8f0' }}
                    formatter={(value, name) => [`${value}%`, name]}
                    labelFormatter={(n) => {
                      const row = history.find((h) => h.n === n);
                      return row ? `Run ${n} — changed: ${row.changed}` : `Run ${n}`;
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="flood" name="Flood probability" stroke="#d946ef" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="noFlood" name="No-flood probability" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, color, label, value, sub }) {
  const colorMap = {
    emerald: 'bg-emerald-600/20 border-emerald-500/30 text-emerald-400',
    blue: 'bg-blue-600/20 border-blue-500/30 text-blue-400',
    indigo: 'bg-indigo-600/20 border-indigo-500/30 text-indigo-400',
    amber: 'bg-amber-600/20 border-amber-500/30 text-amber-400',
  };
  return (
    <div className="bg-[#111A2E] border border-slate-700 rounded-xl p-4">
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center border mb-2 ${colorMap[color]}`}>
        <Icon className="w-4 h-4" />
      </div>
      <p className="text-slate-400 text-xs">{label}</p>
      <p className="text-2xl font-bold text-white">{value}</p>
      <p className="text-slate-500 text-[10px] mt-1">{sub}</p>
    </div>
  );
}
