import React from 'react';
import './originalPrintReport.css';

function groupIssues(issues) {
  const groups = new Map();
  for (const issue of issues) {
    const match = /^(\d{2})-(\d{2}): (.*)$/s.exec(issue);
    const date = match ? `${Number(match[1])}月${Number(match[2])}日` : '其他紀錄';
    if (!groups.has(date)) groups.set(date, []);
    groups.get(date).push(match ? match[3] : issue);
  }
  return [...groups];
}

function canSharePage(issues) {
  const rows = groupIssues(issues).reduce((total, [, items]) => total + Math.ceil(items.length / 3), 0);
  return issues.length <= 24 && rows <= 9;
}

function Signature() {
  return <div className="voyage-signature">家長簽章 <span /></div>;
}

function StudentReport({ student, stats = {}, period }) {
  const groups = groupIssues(stats.issues ?? []);
  return (
    <table className="voyage-print-table">
      <thead>
        <tr><th>
          <div className="voyage-print-heading">
            <div className="voyage-print-name">{student.name}　生活與學習表現紀錄</div>
            <div className="voyage-print-period">統計期間　{period}</div>
                  </div>
        </th></tr>
      </thead>
      <tbody>
        <tr><td><div className="voyage-print-summary">
          <div><strong>出席狀況</strong>準時 {stats.onTime ?? 0} 天／遲到 {stats.late ?? 0} 天／請假 {(stats.sick ?? 0) + (stats.personal ?? 0)} 天</div>
          <div><strong>作業繳交</strong>齊全 {stats.fullDoneDays ?? 0} 天／遲交 {stats.lateDays ?? 0} 天／缺交 {stats.missingDays ?? 0} 天</div>
        </div><h3 className="voyage-homework-title">待補作業</h3></td></tr>
      </tbody>
      {groups.map(([date, issues], groupIndex) => (
        <tbody className="voyage-print-date-group" key={date}>
          {Array.from({ length: Math.ceil(issues.length / 3) }, (_, rowIndex) => {
            const offset = rowIndex * 3;
            const lastRow = groupIndex === groups.length - 1 && offset + 3 >= issues.length;
            return (
              <tr key={offset}><td>
                {(rowIndex === 0 || issues.length > 36) && <div className="voyage-print-date">{date}</div>}
                <div className="voyage-print-issues">
                  {issues.slice(offset, offset + 3).map((issue, index) => (
                    <div className="voyage-print-issue" key={index}>
                      <span className="voyage-print-checkbox" />
                      <span>{issue}</span>
                    </div>
                  ))}
                </div>
                {lastRow && <Signature />}
              </td></tr>
            );
          })}
        </tbody>
      ))}
      {!groups.length && <tbody><tr><td>
        <p className="voyage-no-issues">準時繳交各項作業</p>
        <Signature />
      </td></tr></tbody>}
    </table>
  );
}

export default function OriginalPrintReport({ students, stats, start, end, layout }) {
  const pages = [];
  let pair = [];
  for (const student of students) {
    if (layout === 'single' || !canSharePage(stats[student.id]?.issues ?? [])) {
      if (pair.length) pages.push(pair);
      pair = [];
      pages.push([student]);
    } else {
      pair.push(student);
      if (pair.length === 2) {
        pages.push(pair);
        pair = [];
      }
    }
  }
  if (pair.length) pages.push(pair);

  const period = `${start.replaceAll('-', '/')} ～ ${end.replaceAll('-', '/')}`;
  return (
    <div className="hidden print:block voyage-print-report">
      {pages.map(page => {
        const paired = page.length === 2;
        const balanced = paired && page.every(student => (stats[student.id]?.issues?.length ?? 0) <= 12);
        return (
          <section className={balanced ? 'voyage-print-page voyage-duo-page' : 'voyage-print-page'} key={page[0].id}>
            {page.map((student, index) => (
              <React.Fragment key={student.id}>
                {index > 0 && <div className="voyage-cutline">裁切線</div>}
                <div className={paired ? 'voyage-print-card voyage-paired' : 'voyage-print-card'}>
                  <StudentReport student={student} stats={stats[student.id]} period={period} />
                </div>
              </React.Fragment>
            ))}
          </section>
        );
      })}
    </div>
  );
}
