import { useCallback, useEffect, useState } from 'react';
import { Calendar, Droplets, LogOut, Moon, Sun } from 'lucide-react';
import {
  api,
  clearStoredAuth,
  getStoredAuth,
  setStoredAuth,
} from './api/client.js';
import { getTodayDateString } from './utils/dates.js';
import { applyTheme, getInitialTheme } from './utils/theme.js';
import { AuthForm } from './components/AuthForm.jsx';
import { ReportCards } from './components/ReportCards.jsx';
import { ReadingForm } from './components/ReadingForm.jsx';
import { DailyReadingsList } from './components/DailyReadingsList.jsx';
import { GlucoseChart } from './components/GlucoseChart.jsx';
import { ReadingsHistory } from './components/ReadingsHistory.jsx';

export default function App() {
  const [theme, setTheme] = useState(() => getInitialTheme());
  const [auth, setAuth] = useState(() => getStoredAuth());
  const [selectedDate, setSelectedDate] = useState(() => getTodayDateString());
  const [reports, setReports] = useState(null);
  const [history, setHistory] = useState({ readings: [], pagination: null });
  const [historyPage, setHistoryPage] = useState(1);
  const [editingReading, setEditingReading] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleLogout = useCallback(() => {
    clearStoredAuth();
    setAuth({ token: null, user: null });
    setReports(null);
    setHistory({ readings: [], pagination: null });
    setEditingReading(null);
  }, []);

  const fetchDashboardData = useCallback(
    async (dateStr, pageNum) => {
      if (!auth.token) return;
      setLoading(true);
      setLoadError('');
      try {
        const [reportsRes, historyRes] = await Promise.all([
          api.getReports(dateStr),
          api.getReadings({ page: pageNum, limit: 10 }),
        ]);
        setReports(reportsRes);
        setHistory(historyRes);
      } catch (err) {
        if (err.status === 401) {
          handleLogout();
        } else {
          setLoadError(err.message || 'Failed to load dashboard data.');
        }
      } finally {
        setLoading(false);
      }
    },
    [auth.token, handleLogout]
  );

  useEffect(() => {
    fetchDashboardData(selectedDate, historyPage);
  }, [fetchDashboardData, selectedDate, historyPage]);

  function handleAuthSuccess(token, user) {
    setStoredAuth(token, user);
    setAuth({ token, user });
  }

  async function handleSaveReading({ id, date, slot, value }) {
    if (id) {
      await api.updateReading(id, { date, slot, value });
      setEditingReading(null);
    } else {
      await api.createReading({ date, slot, value });
    }
    setSelectedDate(date);
    await fetchDashboardData(date, historyPage);
  }

  async function handleDeleteReading(id) {
    await api.deleteReading(id);
    if (editingReading?.id === id) {
      setEditingReading(null);
    }
    await fetchDashboardData(selectedDate, historyPage);
  }

  if (!auth.token) {
    return (
      <AuthForm
        onAuthSuccess={handleAuthSuccess}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );
  }

  const today = getTodayDateString();

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-badge">
              <Droplets size={18} />
            </span>
            <span>Sweety</span>
          </div>

          <div className="topbar-user">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={toggleTheme}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <span>Hi, {auth.user?.name}</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
              <LogOut size={14} />
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="main-container">
        <div className="toolbar">
          <div className="toolbar-title">
            <h1>Glucose Overview</h1>
            <p>Track up to 4 daily readings and review daily &amp; monthly trends.</p>
          </div>

          <div className="date-picker-group">
            <Calendar size={16} color="var(--text-muted)" />
            <label htmlFor="report-date">Report date</label>
            <input
              id="report-date"
              type="date"
              max={today}
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
            />
            {selectedDate !== today && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setSelectedDate(today)}
              >
                Today
              </button>
            )}
          </div>
        </div>

        {loadError && (
          <div className="alert-error" role="alert">
            {loadError}
          </div>
        )}

        <ReportCards reports={reports} />

        <div className="content-grid">
          <ReadingForm
            selectedDate={selectedDate}
            editingReading={editingReading}
            onCancelEdit={() => setEditingReading(null)}
            onSave={handleSaveReading}
          />

          <DailyReadingsList
            selectedDate={selectedDate}
            readings={reports?.daily?.readings || []}
            onEdit={(reading) => setEditingReading(reading)}
            onDelete={handleDeleteReading}
          />
        </div>

        <GlucoseChart chartSeries={reports?.chartSeries || []} />

        <ReadingsHistory
          readings={history.readings}
          pagination={history.pagination}
          onPageChange={(page) => setHistoryPage(page)}
          onEdit={(reading) => {
            setEditingReading(reading);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onDelete={handleDeleteReading}
        />

        {loading && (
          <div style={{ textAlign: 'center', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            Refreshing readings...
          </div>
        )}
      </main>
    </div>
  );
}
