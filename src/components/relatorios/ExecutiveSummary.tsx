import { BrandLogo } from '../BrandLogo';
import React from 'react';
import { createPortal } from 'react-dom';
import type { executiveReport } from '../../utils/executiveReport';
import './print.css';

type Report = ReturnType<typeof executiveReport>;

export function ExecutiveSummary({ report }: { report: Report }) {
  return <section className="hub-panel space-y-4 rounded-xl border border-[var(--bv-border)] bg-[var(--bv-card)] p-5">
    <h3 className="font-bold">Resumo executivo</h3>
    <p className="text-xs text-[var(--bv-text-muted)]">Período de criação · {report.scope}</p>
    <div className="grid items-start gap-6 lg:grid-cols-3">
      <div className="rounded-xl bg-blue-50 p-4 text-blue-950 dark:bg-blue-950 dark:text-blue-100">
        <h4 className="text-sm font-semibold">Tempo médio de aprovação</h4>
        <p className="my-2 text-3xl font-bold">{report.approval.duration}</p>
        <p className="text-sm">{report.approval.measured} de {report.approval.completed} entregas medidas</p>
        <p className="mt-2 text-xs">{report.note}</p>
      </div>
      <div className="min-w-0 lg:col-span-2">
        <h4 className="mb-3 text-sm font-semibold">Ranking por departamento</h4>
        {!report.ranking.length && <p className="text-sm">Nenhuma solicitação no período.</p>}
        <ol className="max-h-80 space-y-3 overflow-y-auto pr-2">
          {report.ranking.map(item => <li key={item.position}>
            <div className="flex flex-wrap justify-between gap-1 text-sm">
              <strong className="break-words">{item.position}º · {item.department}</strong>
              <span className="tabular-nums">{item.count} no total · {item.completed} concluídas · {item.share}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded bg-slate-100 dark:bg-white/10">
              <div className="h-full rounded bg-blue-800 dark:bg-blue-400" style={{ width: item.count / report.ranking[0].count * 100 + '%' }} />
            </div>
          </li>)}
        </ol>
      </div>
    </div>
    {typeof document !== 'undefined' && createPortal(<article id="executive-print" lang="pt-BR">
      <header><BrandLogo variant="blue" width={88} /><span>Gerado em {report.generated}</span></header>
      <h1>Resumo executivo</h1>
      <p>Período de criação · {report.scope}</p>
      <dl>{report.indicators.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <p>{report.note}</p>
      {report.series.map(section => <section key={section.title}>
        <h2>{section.title}</h2>
        {section.rows.length ? <table>
          <thead><tr>{section.headings.map(name => <th key={name}>{name}</th>)}</tr></thead>
          <tbody>{section.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody>
        </table> : <p>Sem registros no período.</p>}
      </section>)}
    </article>, document.body)}
  </section>;
}
