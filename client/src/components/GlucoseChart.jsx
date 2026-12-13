import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { formatDisplayDate } from '../utils/dates.js';

export function GlucoseChart({ chartSeries = [] }) {
  const data = chartSeries.map((point) => ({
    ...point,
    shortDate: point.date.slice(8, 10) + '/' + point.date.slice(5, 7),
  }));

  return (
    <section className="card">
      <h2 className="card-title">Month-to-Date Glucose Trend</h2>
      <p className="card-subtitle">
        Daily average glucose (mg/dl) up to the selected date
      </p>

      {data.length === 0 ? (
        <div className="empty-state">
          Not enough readings in this month-to-date range to plot a chart yet.
        </div>
      ) : (
        <div style={{ width: '100%', height: 260 }}>
          <ResponsiveContainer>
            <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="shortDate" stroke="var(--text-muted)" fontSize={12} />
              <YAxis domain={['auto', 'auto']} stroke="var(--text-muted)" fontSize={12} unit=" mg/dl" width={72} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                  borderRadius: 8,
                  color: 'var(--text)',
                }}
                labelFormatter={(_label, payload) =>
                  payload?.[0]?.payload?.date
                    ? formatDisplayDate(payload[0].payload.date)
                    : ''
                }
                formatter={(value, name) => [`${value} mg/dl`, name]}
              />
              <Line
                type="monotone"
                dataKey="average"
                name="Average"
                stroke="#0d9488"
                strokeWidth={2.5}
                dot={{ r: 4, fill: '#0d9488' }}
                activeDot={{ r: 6 }}
              />
              <Line
                type="monotone"
                dataKey="highest"
                name="Highest"
                stroke="#d97706"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
