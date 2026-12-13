import { formatDisplayRange } from '../utils/dates.js';

function ReportCard({ title, badge, report }) {
  const hasData = report && report.count > 0;
  const rangeLabel = report ? formatDisplayRange(report.start, report.end) : '';

  return (
    <section className="card" aria-label={title}>
      <div className="report-card-header">
        <div>
          <h2 className="card-title">{title}</h2>
          <p className="card-subtitle" style={{ marginBottom: 0 }}>
            {rangeLabel}
          </p>
        </div>
        <span className="report-badge">{badge}</span>
      </div>

      {!hasData ? (
        <div className="empty-state">
          No readings recorded for this period yet.
        </div>
      ) : (
        <div className="stats-grid">
          <div className="stat-box">
            <div className="stat-label">Average</div>
            <div className="stat-value">
              {Number(report.average).toFixed(1)}
              <span className="stat-unit">mg/dl</span>
            </div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Readings</div>
            <div className="stat-value">{report.count}</div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Highest</div>
            <div className="stat-value">
              {report.highest}
              <span className="stat-unit">mg/dl</span>
            </div>
          </div>
          <div className="stat-box">
            <div className="stat-label">Lowest</div>
            <div className="stat-value">
              {report.lowest}
              <span className="stat-unit">mg/dl</span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export function ReportCards({ reports }) {
  return (
    <div className="reports-grid">
      <ReportCard title="Daily Report" badge="Selected Day" report={reports?.daily} />
      <ReportCard
        title="Month-to-date"
        badge="1st to Selected"
        report={reports?.monthToDate}
      />
      <ReportCard
        title="Monthly Report"
        badge="Previous Month"
        report={reports?.monthly}
      />
    </div>
  );
}
