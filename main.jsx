import React, { useMemo, useState } from "react";

// Estimador de Receita (Psicologia) – MVP
// Observações:
// - Usa Tailwind para estilos.
// - Permite múltiplos grupos de pacientes, com preço e pacientes/semana.
// - Calcula receita mensal atual.
// - Simula: (A) pacientes/semana necessários para atingir meta com mix; (B) meses até atingir meta com crescimento mensal de pacientes.
// - Exporta CSV da projeção mensal.

export default function RevenueEstimator() {
  // Parâmetros base
  const [weeksPerMonth, setWeeksPerMonth] = useState(4.33);
  const [weeklySlots, setWeeklySlots] = useState(20);

  // Grupos dinâmicos
  const [groups, setGroups] = useState([
    { id: 1, name: "Social", price: 30, patientsPerWeek: 0, mixPct: 50 },
    { id: 2, name: "Particular", price: 100, patientsPerWeek: 0, mixPct: 50 },
  ]);

  // Meta de receita mensal
  const [targetMonthlyRevenue, setTargetMonthlyRevenue] = useState(5000);

  // Projeção B (crescimento)
  const [growthPerMonthPatients, setGrowthPerMonthPatients] = useState(4); // pacientes/semana adicionados por mês
  const [maxMonths, setMaxMonths] = useState(36);

  const totalPatientsPerWeek = useMemo(
    () => groups.reduce((acc, g) => acc + (Number(g.patientsPerWeek) || 0), 0),
    [groups]
  );

  const occupancy = useMemo(() => {
    if (!weeklySlots) return 0;
    return totalPatientsPerWeek / weeklySlots;
  }, [totalPatientsPerWeek, weeklySlots]);

  const currentMonthlyRevenue = useMemo(() => {
    return (
      groups.reduce((acc, g) => acc + (Number(g.patientsPerWeek) || 0) * (Number(g.price) || 0), 0) *
      (Number(weeksPerMonth) || 0)
    );
  }, [groups, weeksPerMonth]);

  // Mix normalizado
  const mix = useMemo(() => {
    const sum = groups.reduce((acc, g) => acc + (Number(g.mixPct) || 0), 0) || 1;
    return groups.map((g) => ({ ...g, mixW: (Number(g.mixPct) || 0) / sum }));
  }, [groups]);

  // (A) Pacientes/semana necessários para atingir meta com mix atual
  const requiredPatientsPerWeek = useMemo(() => {
    const weightedPrice = mix.reduce((acc, g) => acc + g.mixW * (Number(g.price) || 0), 0);
    if (!weightedPrice || !weeksPerMonth) return 0;
    return (Number(targetMonthlyRevenue) || 0) / (weightedPrice * Number(weeksPerMonth));
  }, [mix, weeksPerMonth, targetMonthlyRevenue]);

  const requiredByGroup = useMemo(() => {
    return mix.map((g) => ({ id: g.id, name: g.name, patientsPerWeek: requiredPatientsPerWeek * g.mixW }));
  }, [mix, requiredPatientsPerWeek]);

  const capacityWarning = requiredPatientsPerWeek > weeklySlots;

  // (B) Meses até atingir a meta, com crescimento mensal de pacientes e mix atual
  const projectionRows = useMemo(() => {
    const rows = [];
    let totalPw = totalPatientsPerWeek; // pacientes/semana corrente
    for (let m = 1; m <= Number(maxMonths); m++) {
      // adiciona crescimento, mas respeita capacidade máxima weeklySlots
      totalPw = Math.min(weeklySlots, totalPw + Number(growthPerMonthPatients || 0));

      // distribui pelo mix para preço médio ponderado
      const weightedPrice = mix.reduce((acc, g) => acc + g.mixW * (Number(g.price) || 0), 0);
      const monthlyRevenue = totalPw * weightedPrice * (Number(weeksPerMonth) || 0);

      rows.push({ month: m, patientsPerWeek: totalPw, monthlyRevenue: monthlyRevenue });
    }
    return rows;
  }, [totalPatientsPerWeek, weeklySlots, growthPerMonthPatients, mix, weeksPerMonth, maxMonths]);

  const monthsToTarget = useMemo(() => {
    const row = projectionRows.find((r) => r.monthlyRevenue >= (Number(targetMonthlyRevenue) || 0));
    return row ? row.month : null;
  }, [projectionRows, targetMonthlyRevenue]);

  function updateGroup(id, key, value) {
    setGroups((prev) => prev.map((g) => (g.id === id ? { ...g, [key]: value } : g)));
  }

  function addGroup() {
    const nextId = (groups.at(-1)?.id || 0) + 1;
    setGroups((prev) => [...prev, { id: nextId, name: `Grupo ${nextId}`, price: 0, patientsPerWeek: 0, mixPct: 0 }]);
  }

  function removeGroup(id) {
    setGroups((prev) => prev.filter((g) => g.id !== id));
  }

  function exportCSV() {
    // Exporta projeção mensal (Projeção B)
    const header = [
      "Mes",
      "Pacientes/Semana",
      "Receita Mensal"
    ];

    const lines = [header.join(",")];
    projectionRows.forEach((r) => {
      lines.push([r.month, r.patientsPerWeek.toFixed(2), r.monthlyRevenue.toFixed(2)].join(","));
    });

    const csvContent = lines.join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = `projecao_receita_psicologia.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen w-full bg-neutral-50 text-neutral-900">
      <div className="max-w-6xl mx-auto p-6 space-y-6">
        <header className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold">Estimador de Receita – Psicologia</h1>
            <p className="text-sm text-neutral-600">Simule cenários, metas e projeções mensais. Exporte CSV da projeção.</p>
          </div>
          <button
            onClick={exportCSV}
            className="px-4 py-2 rounded-2xl shadow bg-black text-white hover:opacity-90"
          >
            Exportar CSV (Projeção)
          </button>
        </header>

        {/* Parâmetros globais */}
        <section className="grid md:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl shadow p-4">
            <h2 className="font-medium mb-2">Capacidade</h2>
            <label className="block text-sm mb-1">Vagas por semana</label>
            <input
              type="number"
              className="w-full border rounded-xl px-3 py-2"
              value={weeklySlots}
              onChange={(e) => setWeeklySlots(Number(e.target.value))}
              min={0}
            />
            <label className="block text-sm mt-3 mb-1">Semanas por mês</label>
            <input
              type="number"
              step="0.01"
              className="w-full border rounded-xl px-3 py-2"
              value={weeksPerMonth}
              onChange={(e) => setWeeksPerMonth(Number(e.target.value))}
              min={1}
            />
          </div>

          <div className="bg-white rounded-2xl shadow p-4">
            <h2 className="font-medium mb-2">Meta de Receita (Mensal)</h2>
            <label className="block text-sm mb-1">R$ alvo / mês</label>
            <input
              type="number"
              className="w-full border rounded-xl px-3 py-2"
              value={targetMonthlyRevenue}
              onChange={(e) => setTargetMonthlyRevenue(Number(e.target.value))}
              min={0}
            />
          </div>

          <div className="bg-white rounded-2xl shadow p-4">
            <h2 className="font-medium mb-2">Crescimento (Projeção B)</h2>
            <label className="block text-sm mb-1">+ pacientes/semana por mês</label>
            <input
              type="number"
              className="w-full border rounded-xl px-3 py-2"
              value={growthPerMonthPatients}
              onChange={(e) => setGrowthPerMonthPatients(Number(e.target.value))}
              min={0}
            />
            <label className="block text-sm mt-3 mb-1">Máx. meses simulados</label>
            <input
              type="number"
              className="w-full border rounded-xl px-3 py-2"
              value={maxMonths}
              onChange={(e) => setMaxMonths(Number(e.target.value))}
              min={1}
            />
          </div>
        </section>

        {/* Grupos */}
        <section className="bg-white rounded-2xl shadow p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-medium">Grupos de pacientes</h2>
            <button onClick={addGroup} className="px-3 py-2 rounded-xl border hover:bg-neutral-50">+ Adicionar grupo</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-neutral-600">
                  <th className="p-2">Nome</th>
                  <th className="p-2">Preço (R$)</th>
                  <th className="p-2">Pacientes/semana (atuais)</th>
                  <th className="p-2">Mix % (para metas)</th>
                  <th className="p-2">Ações</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <tr key={g.id} className="border-t">
                    <td className="p-2">
                      <input
                        className="w-full border rounded-lg px-2 py-1"
                        value={g.name}
                        onChange={(e) => updateGroup(g.id, "name", e.target.value)}
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="number"
                        className="w-full border rounded-lg px-2 py-1"
                        value={g.price}
                        onChange={(e) => updateGroup(g.id, "price", Number(e.target.value))}
                        min={0}
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="number"
                        className="w-full border rounded-lg px-2 py-1"
                        value={g.patientsPerWeek}
                        onChange={(e) => updateGroup(g.id, "patientsPerWeek", Number(e.target.value))}
                        min={0}
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="number"
                        className="w-full border rounded-lg px-2 py-1"
                        value={g.mixPct}
                        onChange={(e) => updateGroup(g.id, "mixPct", Number(e.target.value))}
                        min={0}
                      />
                    </td>
                    <td className="p-2">
                      <button
                        onClick={() => removeGroup(g.id)}
                        className="px-3 py-1 rounded-lg border hover:bg-neutral-50"
                      >
                        Remover
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-neutral-500 mt-2">Dica: o "Mix %" só importa para cálculos de meta e projeção; a somatória é normalizada automaticamente.</p>
        </section>

        {/* Indicadores atuais */}
        <section className="grid md:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl shadow p-4">
            <div className="text-sm text-neutral-500">Pacientes/semana (atuais)</div>
            <div className="text-2xl font-semibold">{totalPatientsPerWeek.toFixed(2)}</div>
          </div>
          <div className="bg-white rounded-2xl shadow p-4">
            <div className="text-sm text-neutral-500">Ocupação (sobre {weeklySlots}/sem)</div>
            <div className="text-2xl font-semibold">{(occupancy * 100).toFixed(0)}%</div>
          </div>
          <div className="bg-white rounded-2xl shadow p-4">
            <div className="text-sm text-neutral-500">Receita mensal (atual)</div>
            <div className="text-2xl font-semibold">R$ {currentMonthlyRevenue.toFixed(2)}</div>
          </div>
        </section>

        {/* (A) Pacientes necessários para meta */}
        <section className="bg-white rounded-2xl shadow p-4 space-y-2">
          <h2 className="font-medium">A) Pacientes/semana necessários para atingir a meta</h2>
          <div className="grid md:grid-cols-3 gap-4">
            <div className="bg-neutral-50 rounded-xl p-3">
              <div className="text-sm text-neutral-600">Total necessário/semana</div>
              <div className="text-xl font-semibold">{requiredPatientsPerWeek.toFixed(2)}</div>
              {capacityWarning && (
                <div className="text-xs text-red-600 mt-1">
                  Acima da capacidade atual ({weeklySlots}/sem). Ajuste vagas, preços ou meta.
                </div>
              )}
            </div>
            <div className="bg-neutral-50 rounded-xl p-3 md:col-span-2">
              <div className="text-sm text-neutral-600 mb-1">Distribuição por grupo (mix atual)</div>
              <ul className="text-sm grid md:grid-cols-2 gap-2">
                {requiredByGroup.map((row) => (
                  <li key={row.id} className="flex items-center justify-between bg-white rounded-lg border p-2">
                    <span>{row.name}</span>
                    <span className="font-medium">{row.patientsPerWeek.toFixed(2)} /sem</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* (B) Projeção mensal com crescimento */}
        <section className="bg-white rounded-2xl shadow p-4">
          <h2 className="font-medium mb-2">B) Projeção mensal (crescimento de pacientes)</h2>
          <div className="text-sm text-neutral-700 mb-3">
            Começando em <strong>{totalPatientsPerWeek.toFixed(2)} pacientes/semana</strong> e crescendo <strong>+{Number(growthPerMonthPatients || 0)}</strong> por mês (até {weeklySlots}/sem),
            a receita mensal evolui conforme abaixo.
          </div>

          {monthsToTarget ? (
            <div className="mb-3 text-sm">
              <span className="inline-block bg-green-100 text-green-800 px-2 py-1 rounded-lg">
                Atinge R$ {Number(targetMonthlyRevenue || 0).toFixed(2)} em ≈ <strong>{monthsToTarget}</strong> {monthsToTarget === 1 ? "mês" : "meses"}.
              </span>
            </div>
          ) : (
            <div className="mb-3 text-sm text-amber-700">
              Não atinge a meta dentro de {maxMonths} meses com os parâmetros atuais.
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-neutral-600">
                  <th className="p-2">Mês</th>
                  <th className="p-2">Pacientes/semana</th>
                  <th className="p-2">Receita mensal (R$)</th>
                </tr>
              </thead>
              <tbody>
                {projectionRows.map((r) => (
                  <tr key={r.month} className="border-t">
                    <td className="p-2">{r.month}</td>
                    <td className="p-2">{r.patientsPerWeek.toFixed(2)}</td>
                    <td className="p-2">R$ {r.monthlyRevenue.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="text-xs text-neutral-500 mt-2">
            Obs.: A projeção usa preço médio ponderado pelo mix (%). Para controle fino por grupo ao longo do tempo, podemos evoluir para uma planilha por grupo/mês.
          </div>
        </section>

        <footer className="py-6 text-xs text-neutral-500">
          MVP v0.1 – Ajuste os campos e veja os cálculos em tempo real. Sugestões são bem-vindas.
        </footer>
      </div>
    </div>
  );
}
