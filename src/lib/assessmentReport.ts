import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

export interface AssessmentReportRecord {
  timestamp: string;
  pregnancyWeek?: number;
  symptoms?: string[];
  notes?: string;
  vitals?: Record<string, number>;
  previousPregnancyOutcomeCode?: number;
  previousPregnancyHistory?: { outcomes?: string[]; complications?: string[]; previousPregnancyOutcomeCode?: number; previousMultiplePregnancy?: boolean | null; unknown?: boolean };
  result: { level: string; score: number; confidence?: number; factors?: string[]; recommendations?: string[]; alertStatus?: string };
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character] || character));
const codeFor = (record: AssessmentReportRecord) => {
  const history = record.previousPregnancyHistory;
  if (record.previousPregnancyOutcomeCode !== undefined) return record.previousPregnancyOutcomeCode;
  if (history?.previousPregnancyOutcomeCode !== undefined) return history.previousPregnancyOutcomeCode;
  if (history?.unknown || history?.outcomes?.includes('Previous pregnancy outcome unknown')) return 3;
  if (history?.outcomes?.includes('Previous pregnancy with multiple births')) return 2;
  return history?.previousMultiplePregnancy || history?.outcomes?.includes('Previous multiple pregnancy') ? 1 : 0;
};

export async function shareAssessmentReport(records: AssessmentReportRecord[], patientName = 'Patient') {
  if (!records.length) return;
  const sections = records.slice().sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()).map((record, index) => {
    const history = record.previousPregnancyHistory;
    return `<h2>Assessment ${index + 1}: ${escapeHtml(new Date(record.timestamp).toLocaleString())}</h2><p><b>Risk:</b> ${escapeHtml(record.result.level.toUpperCase())} | <b>Score:</b> ${record.result.score} | <b>Confidence:</b> ${record.result.confidence ?? 'Not recorded'}${record.pregnancyWeek ? ` | <b>Week:</b> ${record.pregnancyWeek}` : ''}</p><p><b>Vitals:</b> Age ${record.vitals?.age ?? 'None'}, BP ${record.vitals?.systolicBP ?? 'None'}/${record.vitals?.diastolicBP ?? 'None'} mmHg, Blood sugar ${record.vitals?.bloodSugar ?? 'None'}, Temperature ${record.vitals?.bodyTemp ?? 'None'} C, Heart rate ${record.vitals?.heartRate ?? 'None'} bpm</p><p><b>Previous pregnancy outcome code:</b> ${codeFor(record)} (0 None, 1 Multiple Pregnancy, 2 Multiple Pregnancy with birth, 3 Outcome Unknown)</p><p><b>Outcomes:</b> ${escapeHtml(history?.outcomes?.join(', ') || 'None recorded')}<br/><b>Complications:</b> ${escapeHtml(history?.complications?.join(', ') || 'None recorded')}</p><p><b>Symptoms:</b> ${escapeHtml(record.symptoms?.join(', ') || 'None recorded')}<br/><b>Alert:</b> ${escapeHtml(record.result.alertStatus || 'Routine Monitoring')}</p><p><b>Risk factors:</b> ${escapeHtml(record.result.factors?.join('; ') || 'None recorded')}<br/><b>Recommendations:</b> ${escapeHtml(record.result.recommendations?.join('; ') || 'None recorded')}</p>${record.notes ? `<p><b>Notes:</b> ${escapeHtml(record.notes)}</p>` : ''}`;
  }).join('<hr/>');
  const { uri } = await Print.printToFileAsync({ html: `<html><body><h1>MamaCare Pregnancy Risk Assessment Report</h1><p><b>Patient:</b> ${escapeHtml(patientName)}</p><p>Generated: ${new Date().toLocaleString()}</p>${sections}</body></html>` });
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Share assessment report' });
}
