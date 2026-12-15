import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search, ShieldCheck, AlertTriangle, X, Download } from 'lucide-react';
import { AuditLogEntryDto, fetchAuditLogs } from '../services/authClient';
import { downloadCsvFile } from '../utils/exportUtils';

interface AuditLogViewerProps {
  compact?: boolean;
}

export const AuditLogViewer: React.FC<AuditLogViewerProps> = ({ compact = false }) => {
  const [logs, setLogs] = useState<AuditLogEntryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const entries = await fetchAuditLogs(120);
      setLogs(entries);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Audit log server endpoint unavailable in offline preview mode.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(entry => {
      const detailText = JSON.stringify(entry.details || {}).toLowerCase();
      return (
        entry.actorEmail.toLowerCase().includes(q) ||
        entry.actorRole.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        entry.ipAddress.toLowerCase().includes(q) ||
        detailText.includes(q)
      );
    });
  }, [logs, searchQuery]);

  const handleExportAuditCsv = () => {
    const dateStamp = new Date().toISOString().split('T')[0];
    downloadCsvFile(
      `ligent-audit-log-${dateStamp}.csv`,
      ['Timestamp', 'Actor Email', 'Role', 'Action', 'Details', 'IP Address'],
      filteredLogs.map(entry => [
        entry.createdAt,
        entry.actorEmail,
        entry.actorRole,
        entry.action,
        JSON.stringify(entry.details || {}),
        entry.ipAddress,
      ])
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ShieldCheck size={16} color="#059669" aria-hidden="true" />
          <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-primary)' }}>
            Server Governance &amp; Security Events ({filteredLogs.length})
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div className="search-pill-container" style={{ width: compact ? '200px' : '240px' }}>
            <Search size={13} className="search-icon" aria-hidden="true" />
            <input
              type="text"
              className="search-input"
              aria-label="Filter audit logs"
              placeholder="Search user, action, ref..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear audit search"
                onClick={() => setSearchQuery('')}
                style={{ color: 'var(--text-muted)', display: 'inline-flex', padding: '2px' }}
              >
                <X size={13} />
              </button>
            )}
          </div>

          <button
            type="button"
            className="btn-secondary"
            onClick={loadLogs}
            disabled={loading}
            style={{ fontSize: '11.5px', padding: '6px 10px', borderRadius: '9999px' }}
          >
            <RefreshCw size={13} aria-hidden="true" />
            <span>{loading ? 'Loading...' : 'Refresh'}</span>
          </button>

          {filteredLogs.length > 0 && (
            <button
              type="button"
              className="btn-secondary"
              onClick={handleExportAuditCsv}
              style={{ fontSize: '11.5px', padding: '6px 10px', borderRadius: '9999px' }}
            >
              <Download size={13} aria-hidden="true" />
              <span>CSV</span>
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div
          role="status"
          style={{
            padding: '10px 14px',
            borderRadius: '10px',
            background: '#fffbeb',
            border: '1px solid #fde68a',
            color: '#92400e',
            fontSize: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <AlertTriangle size={15} aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {!loading && !errorMsg && filteredLogs.length === 0 ? (
        <div
          style={{
            padding: '28px 16px',
            textAlign: 'center',
            borderRadius: '10px',
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border-subtle)',
            color: 'var(--text-muted)',
            fontSize: '12.5px',
          }}
        >
          No server audit events match your filter yet. Sign-ins, setting updates, and approvals will appear here.
        </div>
      ) : (
        <div className="table-container" style={{ maxHeight: compact ? '380px' : '520px', overflowY: 'auto' }}>
          <table className="modern-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Actor</th>
                <th>Role</th>
                <th>Event Action</th>
                <th>Target &amp; Details</th>
                <th>IP</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.map(entry => {
                const detailEntries = Object.entries(entry.details || {});
                const summary = detailEntries.length > 0
                  ? detailEntries.map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`).join(' · ')
                  : '—';
                const formattedTime = entry.createdAt
                  ? new Date(entry.createdAt).toLocaleString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : '—';
                const isAlertAction = /fail|reject|block|reset|restore|delete/i.test(entry.action);
                return (
                  <tr key={entry.id}>
                    <td style={{ fontSize: '11.5px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {formattedTime}
                    </td>
                    <td style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-main)' }}>
                      {entry.actorEmail || 'system'}
                    </td>
                    <td>
                      <span className="status-pill info" style={{ fontSize: '10.5px' }}>
                        {entry.actorRole || 'Unknown'}
                      </span>
                    </td>
                    <td>
                      <span className={`status-pill ${isAlertAction ? 'warning' : 'completed'}`} style={{ fontSize: '10.5px' }}>
                        {entry.action}
                      </span>
                    </td>
                    <td style={{ fontSize: '11.5px', color: 'var(--text-secondary)', maxWidth: '340px', wordBreak: 'break-word' }}>
                      {summary}
                    </td>
                    <td style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                      {entry.ipAddress || '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
