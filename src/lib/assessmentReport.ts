import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import type { StageRiskSummary } from './pregnancyRiskSummary';

export interface AssessmentReportRecord {
  userId?: string;
  timestamp: string;
  pregnancyWeek?: number;
  careStage?: 'antenatal' | 'delivery' | 'postpartum';
  postpartumDay?: number;
  symptoms?: string[];
  notes?: string;
  vitals?: Record<string, number | string>;
  previousPregnancyOutcomeCode?: number;
  previousPregnancyHistory?: {
    gravida?: number | null;
    para?: number | null;
    liveBirths?: number | null;
    pregnancyLosses?: number | null;
    previousCesareanSections?: number | null;
    outcomes?: string[];
    complications?: string[];
    deliveryMethods?: string[];
    previousPregnancyOutcomeCode?: number;
    previousMultiplePregnancy?: boolean | null;
    unknown?: boolean;
  };
  result: { level: string; score: number; confidence?: number; factors?: string[]; recommendations?: string[]; alertStatus?: string };
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character] || character));
const safeText = (value: unknown) => escapeHtml(value === undefined || value === null || value === '' ? 'Not recorded' : String(value));
const sharePdf = async (uri: string, dialogTitle: string) => {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device');
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle });
};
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
    const stage = record.careStage === 'postpartum'
      ? `Postpartum care${record.postpartumDay !== undefined ? `, day ${record.postpartumDay}` : ''}`
      : record.careStage === 'delivery'
        ? `Delivery care${record.pregnancyWeek ? `, week ${record.pregnancyWeek}` : ''}`
        : record.pregnancyWeek ? `Pregnancy care, week ${record.pregnancyWeek}` : 'Care stage not recorded';
    const previousCounts = [
      history?.gravida !== undefined && history.gravida !== null ? `Gravida ${history.gravida}` : '',
      history?.para !== undefined && history.para !== null ? `Para ${history.para}` : '',
      history?.liveBirths !== undefined && history.liveBirths !== null ? `Live births ${history.liveBirths}` : '',
      history?.pregnancyLosses !== undefined && history.pregnancyLosses !== null ? `Pregnancy losses ${history.pregnancyLosses}` : '',
      history?.previousCesareanSections !== undefined && history.previousCesareanSections !== null ? `Caesarean sections ${history.previousCesareanSections}` : '',
    ].filter(Boolean).join(', ');
    return `<h2>Assessment ${index + 1}: ${escapeHtml(new Date(record.timestamp).toLocaleString())}</h2><p><b>Patient ID:</b> ${safeText(record.userId)}<br/><b>Stage:</b> ${escapeHtml(stage)}</p><p><b>Risk:</b> ${escapeHtml(record.result.level.toUpperCase())} | <b>Score:</b> ${record.result.score} | <b>Confidence:</b> ${record.result.confidence ?? 'Not recorded'}</p><p><b>Vitals:</b> Age ${safeText(record.vitals?.age)}, BP ${safeText(record.vitals?.systolicBP)}/${safeText(record.vitals?.diastolicBP)} mmHg, Blood sugar ${safeText(record.vitals?.bloodSugar)} ${safeText(record.vitals?.bloodSugarUnit)}, Temperature ${safeText(record.vitals?.bodyTemp)} C, Heart rate ${safeText(record.vitals?.heartRate)} bpm</p><p><b>Previous pregnancy outcome code:</b> ${codeFor(record)} (0 None, 1 Multiple Pregnancy, 2 Multiple Pregnancy with birth, 3 Outcome Unknown)</p><p><b>Previous pregnancy counts:</b> ${escapeHtml(previousCounts || 'None recorded')}<br/><b>Outcomes:</b> ${escapeHtml(history?.outcomes?.join(', ') || 'None recorded')}<br/><b>Delivery methods:</b> ${escapeHtml(history?.deliveryMethods?.join(', ') || 'None recorded')}<br/><b>Complications:</b> ${escapeHtml(history?.complications?.join(', ') || 'None recorded')}</p><p><b>Symptoms:</b> ${escapeHtml(record.symptoms?.join(', ') || 'None recorded')}<br/><b>Alert:</b> ${escapeHtml(record.result.alertStatus || 'Routine Monitoring')}</p><p><b>Risk factors:</b> ${escapeHtml(record.result.factors?.join('; ') || 'None recorded')}<br/><b>Recommendations:</b> ${escapeHtml(record.result.recommendations?.join('; ') || 'None recorded')}</p>${record.notes ? `<p><b>Notes:</b> ${escapeHtml(record.notes)}</p>` : ''}`;
  }).join('<hr/>');
  const { uri } = await Print.printToFileAsync({ html: `<html><body><h1>MamaCare Pregnancy Risk Assessment Report</h1><p><b>Patient:</b> ${escapeHtml(patientName)}</p><p>Generated: ${new Date().toLocaleString()}</p>${sections}</body></html>` });
  await sharePdf(uri, 'Share assessment report');
}

export async function shareStageRiskReport(
  summaries: StageRiskSummary[],
  patientNames: Record<string, string> = {},
  reportTitle = 'Longitudinal Stage Risk Summary',
) {
  if (!summaries.length) return;
  const sections = summaries.map(summary => {
    const vitals = summary.observedVitals.map(item => `${item.label}: ${item.minimum === item.maximum ? item.minimum : `${item.minimum} to ${item.maximum}`} ${item.unit} (${item.readings} reading${item.readings === 1 ? '' : 's'})`).join('; ');
    return `<section><h2>${safeText(patientNames[summary.userId] || summary.userId)} (${safeText(summary.userId)}) — ${safeText(summary.stage)}</h2><p><b>Highest recorded screening level:</b> ${safeText(summary.highestScreeningLevel.toUpperCase())}<br/><b>Latest screening level:</b> ${safeText(summary.latestScreeningLevel)}<br/><b>Assessments in stage:</b> ${summary.assessmentCount}<br/><b>Highest recorded rule-based score:</b> ${safeText(summary.highestRecordedScore)}<br/><b>Postpartum day(s):</b> ${safeText(summary.postpartumDays.join(', '))}<br/><b>Latest assessment:</b> ${safeText(new Date(summary.latestAssessmentAt).toLocaleString())}</p><p><b>Observed vital ranges:</b> ${safeText(vitals)}<br/><b>Recorded factors:</b> ${safeText(summary.factors.join('; '))}<br/><b>Symptoms:</b> ${safeText(summary.symptoms.join('; '))}<br/><b>Previous-pregnancy history:</b> ${safeText(summary.previousPregnancyHistory.join('; '))}</p></section>`;
  }).join('<hr/>');
  const disclaimer = 'Historical rule-based screening summary only; not a diagnosis or maternal-mortality prediction. Missing stages indicate missing data, not low risk. Distinct pregnancy episodes are not identified; review assessment dates if records may span multiple pregnancies.';
  const { uri } = await Print.printToFileAsync({
    html: `<html><body><h1>MamaCare ${safeText(reportTitle)}</h1><p>Generated: ${new Date().toLocaleString()}</p><p>${safeText(disclaimer)}</p>${sections}</body></html>`,
  });
  await sharePdf(uri, 'Share stage risk summary');
}
