export interface StageRiskRecord {
  userId: string;
  timestamp: string;
  careStage?: string;
  pregnancyWeek?: number;
  postpartumDay?: number;
  symptoms?: string[];
  vitals?: {
    age?: number;
    systolicBP?: number;
    diastolicBP?: number;
    bloodSugar?: number;
    bloodSugarUnit?: string;
    bodyTemp?: number;
    heartRate?: number;
  };
  previousPregnancyHistory?: {
    gravida?: number | null;
    para?: number | null;
    liveBirths?: number | null;
    pregnancyLosses?: number | null;
    previousCesareanSections?: number | null;
    previousMultiplePregnancy?: boolean | null;
    outcomes?: string[];
    complications?: string[];
    deliveryMethods?: string[];
    unknown?: boolean;
  };
  result: {
    level: string;
    score: number;
    factors?: string[];
    vitalContributions?: Array<{ feature: string; label: string; value: number; unit?: string }>;
  };
}

export interface StageRiskSummary {
  userId: string;
  stage: string;
  assessmentCount: number;
  highestScreeningLevel: string;
  latestScreeningLevel: string;
  highestRecordedScore: number | null;
  latestAssessmentAt: string;
  postpartumDays: number[];
  factors: string[];
  symptoms: string[];
  previousPregnancyHistory: string[];
  observedVitals: Array<{ label: string; minimum: number; maximum: number; unit: string; readings: number }>;
}

const riskPriority: Record<string, number> = { low: 1, medium: 2, high: 3 };
const stagePriority: Record<string, number> = {
  'First trimester': 1,
  'Second trimester': 2,
  'Third trimester': 3,
  Delivery: 4,
  Postpartum: 5,
  'Antenatal (week not recorded)': 6,
  'Stage not recorded': 7,
};

export function getAssessmentStage(record: Pick<StageRiskRecord, 'careStage' | 'pregnancyWeek'>) {
  if (record.careStage === 'delivery') return 'Delivery';
  if (record.careStage === 'postpartum') return 'Postpartum';
  if (record.careStage === 'antenatal' || !record.careStage) {
    if (!Number.isFinite(record.pregnancyWeek) || !record.pregnancyWeek || record.pregnancyWeek < 1) {
      return record.careStage === 'antenatal' ? 'Antenatal (week not recorded)' : 'Stage not recorded';
    }
    if (record.pregnancyWeek <= 13) return 'First trimester';
    if (record.pregnancyWeek <= 27) return 'Second trimester';
    return 'Third trimester';
  }
  return 'Stage not recorded';
}

export function getHighestScreeningLevel(records: Array<Pick<StageRiskRecord, 'result'>>) {
  return records.reduce((highest, record) => {
    const level = record.result.level.toLowerCase();
    return (riskPriority[level] || 0) > (riskPriority[highest] || 0) ? level : highest;
  }, 'none recorded');
}

export function summarizePregnancyStageRisks(records: StageRiskRecord[]): StageRiskSummary[] {
  const grouped = new Map<string, StageRiskRecord[]>();
  records.forEach(record => {
    const stage = getAssessmentStage(record);
    const key = `${record.userId}\u0000${stage}`;
    grouped.set(key, [...(grouped.get(key) || []), record]);
  });

  return Array.from(grouped.entries()).map(([key, stageRecords]) => {
    const [userId, stage] = key.split('\u0000');
    const orderedRecords = stageRecords.slice().sort(
      (left, right) => new Date(left.timestamp).getTime() - new Date(right.timestamp).getTime(),
    );
    const levels = orderedRecords.map(record => record.result.level.toLowerCase());
    const scores = orderedRecords.map(record => record.result.score).filter(Number.isFinite);
    const factors = Array.from(new Set(orderedRecords.flatMap(record => record.result.factors || [])));
    const symptoms = Array.from(new Set(orderedRecords.flatMap(record => record.symptoms || [])));
    const previousPregnancyHistory = Array.from(new Set(orderedRecords.flatMap(record => {
      const history = record.previousPregnancyHistory;
      return [
        ...(history?.gravida !== null && history?.gravida !== undefined ? [`Gravida: ${history.gravida}`] : []),
        ...(history?.para !== null && history?.para !== undefined ? [`Para: ${history.para}`] : []),
        ...(history?.liveBirths !== null && history?.liveBirths !== undefined ? [`Previous live births: ${history.liveBirths}`] : []),
        ...(history?.pregnancyLosses !== null && history?.pregnancyLosses !== undefined ? [`Previous pregnancy losses: ${history.pregnancyLosses}`] : []),
        ...(history?.previousCesareanSections !== null && history?.previousCesareanSections !== undefined ? [`Previous Caesarean sections: ${history.previousCesareanSections}`] : []),
        ...(history?.previousMultiplePregnancy === true ? ['Previous multiple pregnancy'] : []),
        ...(history?.outcomes || []),
        ...(history?.complications || []),
        ...(history?.deliveryMethods || []),
        ...(history?.unknown ? ['Previous pregnancy history unknown'] : []),
      ];
    })));
    const readings = new Map<string, { label: string; unit: string; values: number[] }>();
    orderedRecords.forEach(record => {
      const contributed = new Set<string>();
      record.result.vitalContributions?.forEach(item => {
        if (!Number.isFinite(item.value)) return;
        const unit = item.unit || 'unit not recorded';
        const key = `${item.feature}\u0000${unit}`;
        const group = readings.get(key) || { label: item.label, unit, values: [] };
        group.values.push(item.value);
        readings.set(key, group);
        contributed.add(item.feature);
      });
      const fallbacks = [
        ['age', 'Maternal age', record.vitals?.age, 'years'],
        ['systolicBP', 'Systolic blood pressure', record.vitals?.systolicBP, 'mmHg'],
        ['diastolicBP', 'Diastolic blood pressure', record.vitals?.diastolicBP, 'mmHg'],
        ['bloodSugar', 'Blood sugar', record.vitals?.bloodSugar, record.vitals?.bloodSugarUnit || 'unit not recorded'],
        ['bodyTemp', 'Body temperature', record.vitals?.bodyTemp, '°C'],
        ['heartRate', 'Heart rate', record.vitals?.heartRate, 'bpm'],
      ] as const;
      fallbacks.forEach(([feature, label, value, unit]) => {
        if (contributed.has(feature) || typeof value !== 'number' || !Number.isFinite(value)) return;
        const key = `${feature}\u0000${unit}`;
        const group = readings.get(key) || { label, unit, values: [] };
        group.values.push(value);
        readings.set(key, group);
      });
    });
    const postpartumDays = Array.from(new Set(orderedRecords
      .map(record => record.postpartumDay)
      .filter((day): day is number => typeof day === 'number' && Number.isInteger(day) && day >= 0)))
      .sort((left, right) => left - right);

    return {
      userId,
      stage,
      assessmentCount: orderedRecords.length,
      highestScreeningLevel: levels.reduce(
        (highest, level) => (riskPriority[level] || 0) > (riskPriority[highest] || 0) ? level : highest,
        'none recorded',
      ),
      latestScreeningLevel: orderedRecords[orderedRecords.length - 1].result.level,
      highestRecordedScore: scores.length ? Math.max(...scores) : null,
      latestAssessmentAt: orderedRecords[orderedRecords.length - 1].timestamp,
      postpartumDays,
      factors,
      symptoms,
      previousPregnancyHistory,
      observedVitals: Array.from(readings.values()).map(({ label, unit, values }) => ({
        label,
        minimum: values.reduce((minimum, value) => Math.min(minimum, value), Number.POSITIVE_INFINITY),
        maximum: values.reduce((maximum, value) => Math.max(maximum, value), Number.NEGATIVE_INFINITY),
        unit,
        readings: values.length,
      })),
    };
  }).sort((left, right) => left.userId.localeCompare(right.userId) || stagePriority[left.stage] - stagePriority[right.stage]);
}
