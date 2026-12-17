import type { Group } from './report'

export function ReportGroups({ groups }: { groups: Group[] }) {
  return <>{groups.map((group) => <div className="report-group" key={group.title}>
    <h4>{group.title}</h4>
    <dl>{group.rows.map((row) => <div key={row.label}><dt>{row.label}</dt><dd>{row.value}{row.status && <span className="report-status" data-tone={row.status.tone}>{row.status.text}</span>}</dd></div>)}</dl>
  </div>)}</>
}
