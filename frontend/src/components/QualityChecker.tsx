/* ===== Brand Quality Checker -- Quality scoring, compliance validation, issue tracking ===== */
import { useState } from 'react';
import { Icon } from './Icon';
import { Card } from './ui';
import {
  MOCK_QUALITY_REPORTS,
  getLatestReport,
  getTotalIssues,
  getScoreColor,
  getScoreLabel,
  getSeverityColor,
  getSeverityIcon,
  type QualityReport,
  type QualityCheck,
  type QualityIssue
} from '../lib/mockData/qualityReports';

/* ===== Quality Dimension Card ===== */
function QualityDimensionCard({ check }: { check: QualityCheck }) {
  const statusIcons: Record<string, string> = {
    pass: 'check-circle',
    warning: 'alert',
    fail: 'x-circle'
  };

  const statusColors: Record<string, string> = {
    pass: '#1F9D6B',
    warning: '#E08A18',
    fail: '#E23B3B'
  };

  return (
    <div
      style={{
        padding: 12,
        borderRadius: 'var(--radius)',
        border: '1px solid var(--line)',
        background: 'var(--surface)'
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <Icon name={statusIcons[check.status]} size={18} style={{ color: statusColors[check.status], flex: 'none' }} />
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink)' }}>
            {check.name}
          </div>
          <div style={{ fontSize: 10, color: 'var(--ink-3)', marginTop: 2 }}>
            {check.description}
          </div>
        </div>
        <div style={{ fontSize: 14, fontWeight: 700, color: getScoreColor(check.score), flex: 'none' }}>
          {check.score}%
        </div>
      </div>

      {/* Score bar */}
      <div
        style={{
          height: 4,
          borderRadius: 2,
          background: 'var(--line)',
          overflow: 'hidden'
        }}
      >
        <div
          style={{
            width: `${check.score}%`,
            height: '100%',
            background: getScoreColor(check.score),
            transition: 'width 0.3s'
          }}
        />
      </div>

      {/* Issues */}
      {check.issues.length > 0 && (
        <div style={{ marginTop: 8, fontSize: 10, color: 'var(--ink-3)' }}>
          {check.issues.length} issue{check.issues.length !== 1 ? 's' : ''}
        </div>
      )}
    </div>
  );
}

/* ===== Issue Card ===== */
function IssueCard({ issue, onQuickFix }: { issue: QualityIssue; onQuickFix: () => void }) {
  return (
    <div
      style={{
        padding: 12,
        borderRadius: 'var(--radius)',
        border: `1px solid ${getSeverityColor(issue.severity)}33`,
        background: `${getSeverityColor(issue.severity)}08`,
        display: 'flex',
        gap: 12,
        alignItems: 'flex-start'
      }}
    >
      {/* Icon */}
      <div
        style={{
          width: 28,
          height: 28,
          borderRadius: 'var(--radius-sm)',
          background: `${getSeverityColor(issue.severity)}20`,
          color: getSeverityColor(issue.severity),
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flex: 'none'
        }}
      >
        <Icon name={getSeverityIcon(issue.severity)} size={14} />
      </div>

      {/* Content */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 4 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink)' }}>
            {issue.title}
          </div>
          <div
            style={{
              fontSize: 9,
              fontWeight: 700,
              padding: '2px 6px',
              borderRadius: 'var(--radius-sm)',
              background: getSeverityColor(issue.severity) + '20',
              color: getSeverityColor(issue.severity),
              textTransform: 'uppercase',
              flex: 'none'
            }}
          >
            {issue.severity}
          </div>
        </div>

        <div style={{ fontSize: 11, color: 'var(--ink)', lineHeight: 1.4, marginBottom: 6 }}>
          {issue.description}
        </div>

        <div style={{ fontSize: 10, color: 'var(--ink-3)', marginBottom: 8 }}>
          Impact: {issue.impact}
        </div>

        <button
          className="btn btn-secondary btn-sm"
          onClick={onQuickFix}
          style={{ fontSize: 10 }}
        >
          <Icon name="zap" size={12} />
          Quick Fix
        </button>
      </div>
    </div>
  );
}

/* ===== Compliance Badge ===== */
function ComplianceBadge({
  label,
  compliant
}: {
  label: string;
  compliant: boolean;
}) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        padding: '8px 12px',
        borderRadius: 'var(--radius-sm)',
        background: compliant ? '#1F9D6B20' : '#E23B3B20',
        fontSize: 11,
        fontWeight: 600,
        color: compliant ? '#1F9D6B' : '#E23B3B'
      }}
    >
      <Icon name={compliant ? 'check' : 'x'} size={14} />
      {label}
    </div>
  );
}

/* ===== Main Quality Checker Component ===== */
export function QualityChecker() {
  const report = getLatestReport();
  const [appliedFixes, setAppliedFixes] = useState<Set<string>>(new Set());

  const handleQuickFix = (issueId: string) => {
    const newApplied = new Set(appliedFixes);
    newApplied.add(issueId);
    setAppliedFixes(newApplied);
  };

  const totalIssues = getTotalIssues(report);
  const criticalCount = report.checks.reduce(
    (sum, check) => sum + check.issues.filter(i => i.severity === 'critical').length,
    0
  );
  const highCount = report.checks.reduce(
    (sum, check) => sum + check.issues.filter(i => i.severity === 'high').length,
    0
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap)' }}>
      {/* Overall Score Card */}
      <Card title="Quality Report" sub={`${report.posterName} · Updated just now`}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Score Display */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 'none' }}>
              <div
                style={{
                  width: 80,
                  height: 80,
                  borderRadius: '50%',
                  background: `${getScoreColor(report.overallScore)}20`,
                  color: getScoreColor(report.overallScore),
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexDirection: 'column',
                  fontWeight: 700
                }}
              >
                <div style={{ fontSize: 28 }}>{report.overallScore}%</div>
                <div style={{ fontSize: 10, marginTop: 2 }}>
                  {getScoreLabel(report.overallScore)}
                </div>
              </div>
            </div>

            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {/* Status Summary */}
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 4 }}>
                  ISSUES SUMMARY
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  <div style={{ padding: '8px 12px', borderRadius: 'var(--radius-sm)', background: '#E23B3B20', color: '#E23B3B', fontSize: 11, fontWeight: 600 }}>
                    {criticalCount} Critical
                  </div>
                  <div style={{ padding: '8px 12px', borderRadius: 'var(--radius-sm)', background: '#E08A1820', color: '#E08A18', fontSize: 11, fontWeight: 600 }}>
                    {highCount} High
                  </div>
                  <div style={{ padding: '8px 12px', borderRadius: 'var(--radius-sm)', background: '6B2BF220', color: '#6B2BF2', fontSize: 11, fontWeight: 600 }}>
                    {totalIssues - criticalCount - highCount} Other
                  </div>
                </div>
              </div>

              {/* Compliance Status */}
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6 }}>
                  COMPLIANCE
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6 }}>
                  <ComplianceBadge label="WCAG AA" compliant={report.compliance.wcagAA} />
                  <ComplianceBadge label="WCAG AAA" compliant={report.compliance.wcagAAA} />
                  <ComplianceBadge label="Brand" compliant={report.compliance.brandCompliant} />
                  <ComplianceBadge label="Mobile" compliant={report.compliance.mobileOptimized} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Quality Dimensions */}
      <Card title={`Quality Dimensions (${report.checks.length})`} sub="Performance across all dimensions">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8 }}>
          {report.checks.map((check) => (
            <QualityDimensionCard key={check.id} check={check} />
          ))}
        </div>
      </Card>

      {/* Issues */}
      {totalIssues > 0 && (
        <Card title={`Issues Found (${totalIssues})`} sub="Detailed list of detected problems">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {report.checks
              .flatMap(check => check.issues.map(issue => ({ ...issue, checkName: check.name })))
              .sort((a, b) => {
                const severityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
                return severityOrder[a.severity as keyof typeof severityOrder] - severityOrder[b.severity as keyof typeof severityOrder];
              })
              .map((issue) => (
                <IssueCard key={issue.id} issue={issue} onQuickFix={() => handleQuickFix(issue.id)} />
              ))}
          </div>

          {/* Apply All Fixes */}
          {totalIssues > 0 && (
            <button className="btn btn-primary" style={{ width: '100%', marginTop: 12 }}>
              <Icon name="zap" size={14} />
              Apply All Fixes ({appliedFixes.size}/{totalIssues})
            </button>
          )}
        </Card>
      )}

      {/* No Issues */}
      {totalIssues === 0 && (
        <Card title="All Clear!" sub="No quality issues detected">
          <div style={{ textAlign: 'center', padding: 24, color: 'var(--ink-3)' }}>
            <Icon name="check-circle" size={32} style={{ color: '#1F9D6B', marginBottom: 12 }} />
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink)', marginBottom: 4 }}>
              Design Meets All Standards
            </div>
            <div style={{ fontSize: 12 }}>
              Your poster is compliant with brand guidelines, accessibility standards, and best practices.
            </div>
          </div>
        </Card>
      )}

      {/* Actions */}
      <Card title="Actions" sub="Export and manage reports">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
          <button className="btn btn-secondary">
            <Icon name="download" size={14} />
            Export Report
          </button>
          <button className="btn btn-secondary">
            <Icon name="refresh" size={14} />
            Rescan Design
          </button>
          <button className="btn btn-secondary">
            <Icon name="share" size={14} />
            Share Report
          </button>
          <button className="btn btn-secondary">
            <Icon name="history" size={14} />
            View History
          </button>
        </div>
      </Card>
    </div>
  );
}
