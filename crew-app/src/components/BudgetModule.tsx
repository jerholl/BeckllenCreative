import React, { useMemo, useState } from 'react';
import { Download, Link2, Plus, Trash2 } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { BreakdownCategory, BudgetLineItem, UUID } from '../types/domain';
import { downloadCsv } from '../utils/csvExport';
import { newUuid, nowIso } from '../utils/id';

const BREAKDOWN_LINK_OPTIONS: BreakdownCategory[] = [
  'Cast',
  'Extras',
  'Props',
  'Wardrobe',
  'SFX/VFX',
  'Locations',
  'Vehicles',
  'Notes',
];

function computeLineEstimate(line: BudgetLineItem, effectiveUnits: number): { base: number; ot: number; fringe: number; total: number } {
  const base = effectiveUnits * line.rate;
  const hourlyFallback = line.rate / 8;
  const ot = line.otHours * hourlyFallback * line.otMultiplier;
  const subtotal = base + ot;
  const fringe = subtotal * (line.fringePct / 100);
  return {
    base,
    ot,
    fringe,
    total: subtotal + fringe,
  };
}

function fmtUsd(val: number): string {
  return val.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
}

export const BudgetModule: React.FC = () => {
  const {
    snapshot,
    activeProject,
    setActiveProject,
    deleteProject,
    projectBudgetAccounts,
    projectBudgetLines,
    projectBreakdowns,
    mutateSnapshot,
  } = useWorkspace();

  const [newAccountId, setNewAccountId] = useState<UUID>('');
  const [newDesc, setNewDesc] = useState('');
  const [newUnits, setNewUnits] = useState(1);
  const [newUnitType, setNewUnitType] = useState('days');
  const [newRate, setNewRate] = useState(500);

  const breakdownCountsByCategory = useMemo(() => {
    const map = new Map<BreakdownCategory, number>();
    for (const item of projectBreakdowns) {
      map.set(item.category, (map.get(item.category) ?? 0) + item.quantity);
    }
    return map;
  }, [projectBreakdowns]);

  function getEffectiveUnits(line: BudgetLineItem): number {
    if (!line.linkedBreakdownCategory) return line.units;
    return breakdownCountsByCategory.get(line.linkedBreakdownCategory) ?? 0;
  }

  const totals = useMemo(() => {
    let estimated = 0;
    let actual = 0;
    let fringesAndOt = 0;
    for (const line of projectBudgetLines) {
      const calc = computeLineEstimate(line, getEffectiveUnits(line));
      estimated += calc.total;
      actual += line.actualAmount;
      fringesAndOt += calc.ot + calc.fringe;
    }
    return {
      estimated,
      actual,
      variance: estimated - actual,
      fringesAndOt,
    };
  }, [projectBudgetLines, breakdownCountsByCategory]);

  if (!activeProject || !snapshot) return null;

  const projects = snapshot.projects.filter((project) => !project.archivedAt);

  function handleDeleteProject() {
    if (!activeProject || projects.length <= 1) return;
    if (
      window.confirm(
        `Delete project "${activeProject.code} — ${activeProject.title}" and all of its budget lines, scenes, breakdowns, and storyboards?`
      )
    ) {
      deleteProject(activeProject.id);
    }
  }

  function updateLine(id: UUID, patch: Partial<BudgetLineItem>) {
    const ts = nowIso();
    mutateSnapshot((prev) => ({
      ...prev,
      budgetLines: prev.budgetLines.map((l) => (l.id === id ? { ...l, ...patch, updatedAt: ts } : l)),
    }));
  }

  function addLine() {
    if (!activeProject || !newDesc.trim()) return;
    const targetAccId = newAccountId || projectBudgetAccounts[0]?.id;
    if (!targetAccId) return;
    const acc = projectBudgetAccounts.find((a) => a.id === targetAccId);
    const prefix = acc ? acc.code.slice(0, 2) : '20';
    const nextCode = `${prefix}${String(projectBudgetLines.length + 10).padStart(2, '0')}`;
    const ts = nowIso();

    mutateSnapshot((prev) => ({
      ...prev,
      budgetLines: [
        ...prev.budgetLines,
        {
          id: newUuid(),
          projectId: activeProject.id,
          accountId: targetAccId,
          code: nextCode,
          description: newDesc.trim(),
          units: Math.max(0, Number(newUnits) || 0),
          unitType: newUnitType || 'units',
          rate: Math.max(0, Number(newRate) || 0),
          otHours: 0,
          otMultiplier: 1.5,
          fringePct: 0,
          actualAmount: 0,
          linkedBreakdownCategory: null,
          notes: '',
          updatedAt: ts,
        },
      ],
    }));
    setNewDesc('');
  }

  function deleteLine(id: UUID) {
    mutateSnapshot((prev) => ({
      ...prev,
      budgetLines: prev.budgetLines.filter((l) => l.id !== id),
    }));
  }

  function handleExportCsv() {
    const accMap = new Map(projectBudgetAccounts.map((a) => [a.id, a]));
    downloadCsv(
      `${activeProject?.code ?? 'project'}-budget.csv`,
      [
        'Account Group',
        'Account Code',
        'Line Code',
        'Description',
        'Units',
        'Unit Type',
        'Rate',
        'OT Hours',
        'Fringe %',
        'Estimated Total',
        'Actual',
        'Variance',
        'Breakdown Link',
      ],
      projectBudgetLines.map((line) => {
        const acc = accMap.get(line.accountId);
        const effUnits = getEffectiveUnits(line);
        const est = computeLineEstimate(line, effUnits).total;
        return [
          acc?.group ?? '',
          acc?.code ?? '',
          line.code,
          line.description,
          effUnits,
          line.unitType,
          line.rate,
          line.otHours,
          line.fringePct,
          Math.round(est),
          line.actualAmount,
          Math.round(est - line.actualAmount),
          line.linkedBreakdownCategory ?? '',
        ];
      })
    );
  }

  return (
    <div className="module-stack">
      <div className="kpi-grid">
        <div className="kpi-card">
          <span>Total Estimated</span>
          <strong>{fmtUsd(totals.estimated)}</strong>
        </div>
        <div className="kpi-card">
          <span>Actual Spend</span>
          <strong>{fmtUsd(totals.actual)}</strong>
        </div>
        <div className="kpi-card">
          <span>Variance (Est − Act)</span>
          <strong style={{ color: totals.variance >= 0 ? '#38e8c6' : '#ff6b35' }}>
            {fmtUsd(totals.variance)}
          </strong>
        </div>
        <div className="kpi-card">
          <span>OT &amp; Fringes</span>
          <strong>{fmtUsd(totals.fringesAndOt)}</strong>
        </div>
      </div>

      <div className="panel-card">
        <div className="panel-header-row">
          <div>
            <h2>Budget</h2>
            <p className="muted-sm">
              Account-coded Above-the-Line, Production, Post, and Contingency lines. Link any line to Script Breakdown counts for live quantity rollups.
            </p>
          </div>
          <div className="inline-controls" style={{ flexWrap: 'wrap' }}>
            <select
              className="select-sm"
              aria-label="Budget project"
              value={activeProject.id}
              onChange={(e) => setActiveProject(e.target.value)}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.title}
                </option>
              ))}
            </select>
            {projects.length > 1 && (
              <button
                type="button"
                className="btn-ghost-sm"
                style={{ color: '#fca5a5', borderColor: 'rgba(239,68,68,0.4)' }}
                onClick={handleDeleteProject}
                title="Delete selected project"
              >
                <Trash2 size={14} /> Delete Project
              </button>
            )}
            <button type="button" className="btn-ghost-sm" onClick={handleExportCsv}>
              <Download size={14} /> Export Budget CSV
            </button>
          </div>
        </div>

        <div className="add-line-bar">
          <select
            value={newAccountId || projectBudgetAccounts[0]?.id || ''}
            onChange={(e) => setNewAccountId(e.target.value)}
          >
            {projectBudgetAccounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name}
              </option>
            ))}
          </select>
          <input
            placeholder="Line description (e.g. Silicone Puppet Molds)"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
          />
          <input
            type="number"
            min={0}
            style={{ width: 80 }}
            value={newUnits}
            onChange={(e) => setNewUnits(Number(e.target.value))}
          />
          <input
            style={{ width: 90 }}
            value={newUnitType}
            onChange={(e) => setNewUnitType(e.target.value)}
          />
          <input
            type="number"
            min={0}
            style={{ width: 100 }}
            value={newRate}
            onChange={(e) => setNewRate(Number(e.target.value))}
          />
          <button type="button" className="btn-accent" onClick={addLine}>
            <Plus size={14} /> Add Line
          </button>
        </div>

        {projectBudgetAccounts.map((account) => {
          const lines = projectBudgetLines.filter((l) => l.accountId === account.id);
          const groupEst = lines.reduce(
            (sum, l) => sum + computeLineEstimate(l, getEffectiveUnits(l)).total,
            0
          );
          const groupAct = lines.reduce((sum, l) => sum + l.actualAmount, 0);

          return (
            <div key={account.id} className="budget-account-block">
              <div className="budget-account-head">
                <div>
                  <strong>{account.name}</strong>
                  <span className="mono-badge" style={{ marginLeft: 10 }}>{account.group}</span>
                </div>
                <div className="mono-sm">
                  Est: <strong>{fmtUsd(groupEst)}</strong> &nbsp;|&nbsp; Act: <strong>{fmtUsd(groupAct)}</strong>
                </div>
              </div>

              <div className="table-scroll">
                <table className="crew-table">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Description</th>
                      <th>Breakdown Link</th>
                      <th>Units</th>
                      <th>Rate</th>
                      <th>OT Hrs</th>
                      <th>Fringe %</th>
                      <th>Est. Total</th>
                      <th>Actual ($)</th>
                      <th>Variance</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((line) => {
                      const effUnits = getEffectiveUnits(line);
                      const calc = computeLineEstimate(line, effUnits);
                      const variance = calc.total - line.actualAmount;
                      return (
                        <tr key={line.id}>
                          <td className="mono-sm">{line.code}</td>
                          <td>
                            <input
                              className="cell-input"
                              value={line.description}
                              onChange={(e) => updateLine(line.id, { description: e.target.value })}
                            />
                          </td>
                          <td>
                            <div className="inline-controls">
                              <Link2 size={13} style={{ color: line.linkedBreakdownCategory ? '#38e8c6' : '#64748b' }} />
                              <select
                                className="select-xs"
                                value={line.linkedBreakdownCategory ?? ''}
                                onChange={(e) =>
                                  updateLine(line.id, {
                                    linkedBreakdownCategory: (e.target.value || null) as BreakdownCategory | null,
                                  })
                                }
                              >
                                <option value="">Manual</option>
                                {BREAKDOWN_LINK_OPTIONS.map((cat) => (
                                  <option key={cat} value={cat}>
                                    Link: {cat} ({breakdownCountsByCategory.get(cat) ?? 0})
                                  </option>
                                ))}
                              </select>
                            </div>
                          </td>
                          <td>
                            <input
                              type="number"
                              className="cell-num"
                              disabled={Boolean(line.linkedBreakdownCategory)}
                              value={effUnits}
                              onChange={(e) => updateLine(line.id, { units: Number(e.target.value) || 0 })}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              className="cell-num"
                              value={line.rate}
                              onChange={(e) => updateLine(line.id, { rate: Number(e.target.value) || 0 })}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              className="cell-num"
                              value={line.otHours}
                              onChange={(e) => updateLine(line.id, { otHours: Number(e.target.value) || 0 })}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              className="cell-num"
                              value={line.fringePct}
                              onChange={(e) => updateLine(line.id, { fringePct: Number(e.target.value) || 0 })}
                            />
                          </td>
                          <td className="mono-sm">
                            <strong>{fmtUsd(calc.total)}</strong>
                          </td>
                          <td>
                            <input
                              type="number"
                              className="cell-num"
                              value={line.actualAmount}
                              onChange={(e) => updateLine(line.id, { actualAmount: Number(e.target.value) || 0 })}
                            />
                          </td>
                          <td className="mono-sm" style={{ color: variance >= 0 ? '#38e8c6' : '#ff6b35' }}>
                            {fmtUsd(variance)}
                          </td>
                          <td>
                            <button type="button" className="icon-btn" onClick={() => deleteLine(line.id)}>
                              <Trash2 size={13} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
