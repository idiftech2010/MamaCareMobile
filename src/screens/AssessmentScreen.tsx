import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import Constants from 'expo-constants';
import { shareAssessmentReport } from '../lib/assessmentReport';

const { width } = Dimensions.get('window');
// Use localhost for local development, or deployed backend for production
// For physical devices testing locally: replace 'localhost' with your machine's IP address (e.g., 192.168.x.x)
const API_BASE_URL = process.env.REACT_APP_API_URL || Constants.expoConfig?.extra?.REACT_APP_API_URL || 'http://localhost:5000/api';

interface RiskResultData {
  level: 'low' | 'medium' | 'high';
  score: number;
  confidence: number;
  factors: string[];
  recommendations: string[];
  vitalContributions?: Array<{ feature: string; label: string; contribution: number; reason: string; value: number; unit: string }>;
  correlations?: Array<{ symptom: string; vital: string; vitalLabel: string; vitalValue: number; vitalUnit: string; relationship: string; strength: string }>;
  deltaRisk?: number | null;
  alertStatus?: string;
  riskCategories?: Array<{ name: string; status: string; evidence: string[]; note?: string }>;
  symptomContributions?: Array<{ symptom: string; contribution: number; reason: string }>;
  historyContributions?: Array<{ feature: string; label: string; contribution: number; reason: string }>;
  historyCorrelations?: Array<{ historyLabel: string; vitalLabel: string; vitalValue: number; vitalUnit: string; relationship: string }>;
  previousPregnancyHistory?: PreviousPregnancyHistory;
  urgentSymptoms?: string[];
}

interface PreviousPregnancyHistory {
  previousMultiplePregnancy: boolean | null;
  outcomes: string[];
  complications: string[];
  unknown: boolean;
  previousPregnancyOutcomeCode?: number;
}

interface RiskResult {
  id?: string;
  result: RiskResultData;
  pregnancyWeek?: number;
  symptoms?: string[];
  notes?: string;
  timestamp: string;
  userId?: string;
  vitals?: {
    age: number;
    systolicBP: number;
    diastolicBP: number;
    bloodSugar: number;
    bodyTemp: number;
    heartRate: number;
  };
  previousPregnancyHistory?: PreviousPregnancyHistory;
  previousPregnancyOutcomeCode?: number;
}

const outcomeOptions = ['Previous multiple pregnancy', 'Previous pregnancy with multiple births', 'Previous pregnancy outcome unknown'];
const complicationOptions = ['pre-eclampsia', 'gestational hypertension', 'gestational diabetes', 'postpartum haemorrhage', 'preterm birth', 'No known previous complication'];

const symptomsList = [
  'Headache',
  'Dizziness',
  'Blurred Vision',
  'Abdominal Pain',
  'Vaginal Bleeding',
  'Severe Swelling',
  'Reduced Fetal Movement',
  'Fever',
  'Nausea/Vomiting',
  'Difficulty Breathing',
  'None'
];

export default function AssessmentScreen() {
  const { isAuthenticated, getToken } = useAuth();
  const { t } = useLanguage();
  const [isAssessing, setIsAssessing] = useState(false);
  const [riskResult, setRiskResult] = useState<RiskResult | null>(null);
  const [pastAssessments, setPastAssessments] = useState<RiskResult[]>([]);
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [previousPregnancyHistory, setPreviousPregnancyHistory] = useState<PreviousPregnancyHistory>({ previousMultiplePregnancy: null, outcomes: [], complications: [], unknown: false });
  const [activeTab, setActiveTab] = useState<'assessment' | 'history'>('assessment');
  const [formData, setFormData] = useState({
    age: '',
    systolicBP: '',
    diastolicBP: '',
    bloodSugar: '',
    bloodSugarUnit: 'mmol/L',
    bodyTemp: '',
    heartRate: '',
    pregnancyWeek: '',
  });

  // Fetch past assessments on mount
  useEffect(() => {
    if (isAuthenticated) {
      fetchPastAssessments();
    }
  }, [isAuthenticated]);

  const fetchPastAssessments = async () => {
    try {
      const token = getToken();
      if (!token) return;

      const response = await fetch(`${API_BASE_URL}/risk-assessment/history`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (response.ok) {
        const data = await response.json();
        setPastAssessments(data);
      }
    } catch (error) {
      console.error('Error fetching past assessments:', error);
    }
  };

  const handleAssess = async () => {
    if (!isAuthenticated) {
      Alert.alert('Login Required', 'Please login to use the risk assessment');
      return;
    }

    // Validate
    const required = ['age', 'systolicBP', 'diastolicBP', 'bloodSugar', 'bodyTemp', 'heartRate'];
    const missing = required.filter(f => !formData[f as keyof typeof formData]);
    if (missing.length > 0) {
      Alert.alert('Missing Fields', 'Please fill in all fields');
      return;
    }
    const temperature = parseFloat(formData.bodyTemp);
    if (temperature > 43 || temperature < 34) {
      Alert.alert('Invalid data', 'Invalid data: Out of physiological range');
      return;
    }

    setIsAssessing(true);

    try {
      const token = getToken();
      const response = await fetch(`${API_BASE_URL}/risk-assessment`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          age: parseInt(formData.age),
          systolicBP: parseInt(formData.systolicBP),
          diastolicBP: parseInt(formData.diastolicBP),
          bloodSugar: parseFloat(formData.bloodSugar),
          bloodSugarUnit: formData.bloodSugarUnit,
          bodyTemp: parseFloat(formData.bodyTemp),
          heartRate: parseInt(formData.heartRate),
          pregnancyWeek: formData.pregnancyWeek ? parseInt(formData.pregnancyWeek) : undefined,
          symptoms: selectedSymptoms.filter(s => s !== 'None'),
          notes: additionalNotes,
          previousPregnancyHistory,
        }),
      });

      if (response.ok) {
        const result = await response.json();
        setRiskResult(result);
        fetchPastAssessments(); // Refresh history
        Alert.alert('Success', 'Assessment completed successfully!');
      } else {
        const error = await response.json();
        Alert.alert('Assessment Failed', error.error || 'Something went wrong');
      }
    } catch (error) {
      Alert.alert('Network Error', 'Please check your connection and try again');
      console.error('Assessment error:', error);
    } finally {
      setIsAssessing(false);
    }
  };

  const toggleHistoryOption = (field: 'outcomes' | 'complications', option: string) => {
    setPreviousPregnancyHistory(previous => ({ ...previous, unknown: option.includes('unknown') ? !previous.unknown : previous.unknown, [field]: previous[field].includes(option) ? previous[field].filter(value => value !== option) : [...previous[field], option] }));
  };

  const toggleSymptom = (symptom: string) => {
    if (symptom === 'None') {
      setSelectedSymptoms(['None']);
    } else {
      setSelectedSymptoms(prev => {
        const filtered = prev.filter(s => s !== 'None');
        if (prev.includes(symptom)) {
          return filtered.filter(s => s !== symptom);
        } else {
          return [...filtered, symptom];
        }
      });
    }
  };

  const getRiskColor = (level: string) => {
    switch (level) {
      case 'low': return '#22c55e';
      case 'medium': return '#f59e0b';
      case 'high': return '#ef4444';
      default: return '#666';
    }
  };

  const getHealthScore = (riskScore: number) => {
    return Math.max(0, 100 - riskScore);
  };

  const renderAssessmentForm = () => (
    <ScrollView showsVerticalScrollIndicator={false}>
      {/* Vital Signs */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Vital Signs</Text>
        <View style={styles.formGrid}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Age (years)</Text>
            <TextInput
              style={styles.input}
              value={formData.age}
              onChangeText={(text) => setFormData(prev => ({ ...prev, age: text }))}
              keyboardType="numeric"
              placeholder="Enter your age"
            />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Pregnancy Week</Text>
            <TextInput
              style={styles.input}
              value={formData.pregnancyWeek}
              onChangeText={(text) => setFormData(prev => ({ ...prev, pregnancyWeek: text }))}
              keyboardType="numeric"
              placeholder="Current week"
            />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Systolic BP (mmHg)</Text>
            <TextInput
              style={styles.input}
              value={formData.systolicBP}
              onChangeText={(text) => setFormData(prev => ({ ...prev, systolicBP: text }))}
              keyboardType="numeric"
              placeholder="120"
            />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Diastolic BP (mmHg)</Text>
            <TextInput
              style={styles.input}
              value={formData.diastolicBP}
              onChangeText={(text) => setFormData(prev => ({ ...prev, diastolicBP: text }))}
              keyboardType="numeric"
              placeholder="80"
            />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Blood Sugar (mmol/L)</Text>
            <TextInput
              style={styles.input}
              value={formData.bloodSugar}
              onChangeText={(text) => setFormData(prev => ({ ...prev, bloodSugar: text }))}
              keyboardType="numeric"
              placeholder="5.5"
            />
            <View style={styles.unitSelector}>
              {['mmol/L', 'mg/dL'].map((unit) => (
                <TouchableOpacity key={unit} style={[styles.unitOption, formData.bloodSugarUnit === unit && styles.unitOptionSelected]} onPress={() => setFormData(prev => ({ ...prev, bloodSugarUnit: unit }))}>
                  <Text style={formData.bloodSugarUnit === unit ? styles.unitOptionTextSelected : styles.unitOptionText}>{unit}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Body Temperature (°C)</Text>
            <TextInput
              style={styles.input}
              value={formData.bodyTemp}
              onChangeText={(text) => setFormData(prev => ({ ...prev, bodyTemp: text }))}
              keyboardType="numeric"
              placeholder="36.5"
            />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Heart Rate (bpm)</Text>
            <TextInput
              style={styles.input}
              value={formData.heartRate}
              onChangeText={(text) => setFormData(prev => ({ ...prev, heartRate: text }))}
              keyboardType="numeric"
              placeholder="72"
            />
          </View>
        </View>
      </View>

      {/* Symptoms */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Previous Pregnancy Outcomes and Complications</Text>
        <Text style={styles.sectionSubtitle}>Select any that apply. This is coded in the dataset as 0 to 3.</Text>
        <Text style={styles.label}>Outcomes</Text>
        <View style={styles.symptomsGrid}>{outcomeOptions.map(option => <TouchableOpacity key={option} style={[styles.symptomChip, previousPregnancyHistory.outcomes.includes(option) && styles.symptomChipSelected]} onPress={() => toggleHistoryOption('outcomes', option)}><Text style={[styles.symptomText, previousPregnancyHistory.outcomes.includes(option) && styles.symptomTextSelected]}>{option}</Text></TouchableOpacity>)}</View>
        <Text style={[styles.label, { marginTop: 12 }]}>Complications</Text>
        <View style={styles.symptomsGrid}>{complicationOptions.map(option => <TouchableOpacity key={option} style={[styles.symptomChip, previousPregnancyHistory.complications.includes(option) && styles.symptomChipSelected]} onPress={() => toggleHistoryOption('complications', option)}><Text style={[styles.symptomText, previousPregnancyHistory.complications.includes(option) && styles.symptomTextSelected]}>{option}</Text></TouchableOpacity>)}</View>
      </View>

      {/* Symptoms */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Current Symptoms (Optional)</Text>
        <Text style={styles.sectionSubtitle}>Select all that apply</Text>
        <View style={styles.symptomsGrid}>
          {symptomsList.map((symptom) => (
            <TouchableOpacity
              key={symptom}
              style={[
                styles.symptomChip,
                selectedSymptoms.includes(symptom) && styles.symptomChipSelected
              ]}
              onPress={() => toggleSymptom(symptom)}
            >
              <Text style={[
                styles.symptomText,
                selectedSymptoms.includes(symptom) && styles.symptomTextSelected
              ]}>
                {symptom}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Additional Notes */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Additional Notes (Optional)</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          value={additionalNotes}
          onChangeText={setAdditionalNotes}
          placeholder="Any additional information or concerns..."
          multiline
          numberOfLines={4}
        />
      </View>

      {/* Assess Button */}
      <TouchableOpacity
        style={[styles.assessButton, isAssessing && styles.assessButtonDisabled]}
        onPress={handleAssess}
        disabled={isAssessing}
      >
        {isAssessing ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <>
            <Ionicons name="analytics" size={20} color="#fff" />
            <Text style={styles.assessButtonText}>Run Risk Assessment</Text>
          </>
        )}
      </TouchableOpacity>
    </ScrollView>
  );

  const renderHistory = () => (
    <ScrollView showsVerticalScrollIndicator={false}>
      {pastAssessments.length > 0 && <TouchableOpacity style={styles.reportButton} onPress={() => shareAssessmentReport(pastAssessments)}><Ionicons name="download-outline" size={20} color="#f08080" /><Text style={styles.reportButtonText}>Share full assessment history PDF</Text></TouchableOpacity>}
      {pastAssessments.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="document-text-outline" size={64} color="#ccc" />
          <Text style={styles.emptyStateTitle}>No Assessment History</Text>
          <Text style={styles.emptyStateText}>Your past assessments will appear here</Text>
        </View>
      ) : (
        pastAssessments.map((assessment) => (
          <View key={assessment.id} style={styles.historyCard}>
            <View style={styles.historyHeader}>
              <Text style={styles.historyDate}>
                {new Date(assessment.timestamp).toLocaleDateString()}
              </Text>
              <View style={[styles.riskBadge, { backgroundColor: getRiskColor(assessment.result.level) + '20' }]}>
                <Text style={[styles.riskBadgeText, { color: getRiskColor(assessment.result.level) }]}>
                  {assessment.result.level.toUpperCase()}
                </Text>
              </View>
              <TouchableOpacity onPress={() => shareAssessmentReport([assessment])} accessibilityLabel="Share assessment PDF"><Ionicons name="download-outline" size={20} color="#f08080" /></TouchableOpacity>
            </View>
            <View style={styles.historyStats}>
              <View style={styles.stat}>
                <Text style={styles.statLabel}>Risk Score</Text>
                <Text style={styles.statValue}>{assessment.result.score}</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statLabel}>Health Score</Text>
                <Text style={styles.statValue}>{getHealthScore(assessment.result.score)}</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statLabel}>Confidence</Text>
                <Text style={styles.statValue}>{Math.round(assessment.result.confidence * 100)}%</Text>
              </View>
            </View>
            {assessment.result.factors && assessment.result.factors.length > 0 && (
              <View style={styles.factorsSection}>
                <Text style={styles.factorsTitle}>Key Risk Factors:</Text>
                {assessment.result.factors.map((factor, index) => (
                  <Text key={index} style={styles.factorText}>• {factor}</Text>
                ))}
              </View>
            )}
            {assessment.result.vitalContributions && assessment.result.vitalContributions.length > 0 && (
              <View style={styles.factorsSection}>
                <Text style={styles.factorsTitle}>Vital drivers:</Text>
                {assessment.result.vitalContributions.map((item) => (
                  <Text key={item.feature} style={styles.factorText}>{item.label}: +{item.contribution} ({item.value} {item.unit})</Text>
                ))}
              </View>
            )}
            <Text style={styles.factorText}>{assessment.result.alertStatus || 'Routine Monitoring'}{assessment.result.deltaRisk !== null && assessment.result.deltaRisk !== undefined ? ` | Risk change: ${assessment.result.deltaRisk > 0 ? '+' : ''}${assessment.result.deltaRisk}` : ' | Baseline observation'}</Text>
            {assessment.result.riskCategories?.map((category) => (
              <Text key={category.name} style={styles.factorText}>{category.name}: {category.evidence.join('; ')}</Text>
            ))}
          </View>
        ))
      )}
    </ScrollView>
  );

  const renderResults = () => {
    if (!riskResult) return null;

    return (
      <View style={styles.resultsContainer}>
        <View style={styles.resultHeader}>
          <Text style={styles.resultTitle}>Assessment Results</Text>
          <View style={[styles.riskLevel, { backgroundColor: getRiskColor(riskResult.result.level) }]}>
            <Text style={styles.riskLevelText}>{riskResult.result.level.toUpperCase()} RISK</Text>
          </View>
        </View>

        <View style={styles.scoresContainer}>
          <View style={styles.scoreCard}>
            <Text style={styles.scoreLabel}>Risk Score</Text>
            <Text style={styles.scoreValue}>{riskResult.result.score}</Text>
          </View>
          <View style={styles.scoreCard}>
            <Text style={styles.scoreLabel}>Health Score</Text>
            <Text style={styles.scoreValue}>{getHealthScore(riskResult.result.score)}</Text>
          </View>
          <View style={styles.scoreCard}>
            <Text style={styles.scoreLabel}>Confidence</Text>
            <Text style={styles.scoreValue}>{Math.round(riskResult.result.confidence * 100)}%</Text>
          </View>
        </View>

        {riskResult.result.factors && riskResult.result.factors.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Key Risk Factors</Text>
            {riskResult.result.factors.map((factor, index) => (
              <Text key={index} style={styles.factorText}>• {factor}</Text>
            ))}
          </View>
        )}

        <TouchableOpacity style={styles.reportButton} onPress={() => shareAssessmentReport([riskResult])}><Ionicons name="download-outline" size={20} color="#f08080" /><Text style={styles.reportButtonText}>Share this assessment PDF</Text></TouchableOpacity>

        {riskResult.result.historyContributions && riskResult.result.historyContributions.length > 0 && <View style={styles.section}><Text style={styles.sectionTitle}>Previous Pregnancy History Drivers</Text>{riskResult.result.historyContributions.map(item => <Text key={item.feature} style={styles.factorText}>{item.label}: +{item.contribution}</Text>)}</View>}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Risk Categories</Text>
          {(riskResult.result.riskCategories || []).length > 0 ? riskResult.result.riskCategories?.map((category) => (
            <View key={category.name} style={styles.categoryItem}>
              <Text style={styles.factorText}>{category.name} | {category.status}</Text>
              {category.evidence.map((evidence) => <Text key={evidence} style={styles.factorText}>{evidence}</Text>)}
              {category.note && <Text style={styles.categoryNote}>{category.note}</Text>}
            </View>
          )) : <Text style={styles.factorText}>No specific risk category indicated by the recorded thresholds.</Text>}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Vital Drivers</Text>
          {(riskResult.result.vitalContributions || []).length > 0 ? riskResult.result.vitalContributions?.map((item) => (
            <Text key={item.feature} style={styles.factorText}>{item.label}: +{item.contribution} ({item.value})</Text>
          )) : <Text style={styles.factorText}>No abnormal vital contribution detected.</Text>}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Symptoms and Vitals</Text>
          {(riskResult.result.correlations || []).length > 0 ? riskResult.result.correlations?.map((item, index) => (
            <Text key={`${item.symptom}-${item.vital}-${index}`} style={styles.factorText}>{item.symptom} + {item.vitalLabel} ({item.vitalValue} {item.vitalUnit}): {item.relationship}</Text>
          )) : <Text style={styles.factorText}>No symptom-vital correlation recorded.</Text>}
        </View>

        <View style={styles.alertBox}>
          <Text style={styles.sectionTitle}>Clinical Monitoring</Text>
          <Text style={styles.factorText}>{riskResult.result.alertStatus || 'Routine Monitoring'}</Text>
          <Text style={styles.factorText}>{riskResult.result.deltaRisk !== null && riskResult.result.deltaRisk !== undefined ? `Risk change: ${riskResult.result.deltaRisk > 0 ? '+' : ''}${riskResult.result.deltaRisk}` : 'Baseline observation'}</Text>
        </View>

        {riskResult.result.recommendations && riskResult.result.recommendations.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Recommendations</Text>
            {riskResult.result.recommendations.map((rec, index) => (
              <Text key={index} style={styles.recText}>• {rec}</Text>
            ))}
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Tab Navigation */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'assessment' && styles.activeTab]}
          onPress={() => setActiveTab('assessment')}
        >
          <Text style={[styles.tabText, activeTab === 'assessment' && styles.activeTabText]}>
            New Assessment
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'history' && styles.activeTab]}
          onPress={() => setActiveTab('history')}
        >
          <Text style={[styles.tabText, activeTab === 'history' && styles.activeTabText]}>
            History ({pastAssessments.length})
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'assessment' ? renderAssessmentForm() : renderHistory()}

      {renderResults()}
    </View>
  );
}
/* Obsolete duplicated component body retained in the file history. */
/*
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Risk Assessment</Text>
        <Text style={styles.headerSubtitle}>Enter your vitals for AI analysis</Text>
      </View>

      <View style={styles.formContainer}>
        <View style={styles.inputRow}>
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Age (years)</Text>
            <TextInput
              style={styles.input}
              placeholder="28"
              keyboardType="numeric"
              value={formData.age}
              onChangeText={(text) => setFormData({ ...formData, age: text })}
            />
          </View>
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Heart Rate (bpm)</Text>
            <TextInput
              style={styles.input}
              placeholder="75"
              keyboardType="numeric"
              value={formData.heartRate}
              onChangeText={(text) => setFormData({ ...formData, heartRate: text })}
            />
          </View>
        </View>

        <View style={styles.inputRow}>
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Systolic BP</Text>
            <TextInput
              style={styles.input}
              placeholder="120"
              keyboardType="numeric"
              value={formData.systolicBP}
              onChangeText={(text) => setFormData({ ...formData, systolicBP: text })}
            />
          </View>
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Diastolic BP</Text>
            <TextInput
              style={styles.input}
              placeholder="80"
              keyboardType="numeric"
              value={formData.diastolicBP}
              onChangeText={(text) => setFormData({ ...formData, diastolicBP: text })}
            />
          </View>
        </View>

        <View style={styles.inputRow}>
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Blood Sugar</Text>
            <TextInput
              style={styles.input}
              placeholder="7.0"
              keyboardType="decimal-pad"
              value={formData.bloodSugar}
              onChangeText={(text) => setFormData({ ...formData, bloodSugar: text })}
            />
          </View>
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Temperature (°C)</Text>
            <TextInput
              style={styles.input}
              placeholder="37.0"
              keyboardType="decimal-pad"
              value={formData.bodyTemp}
              onChangeText={(text) => setFormData({ ...formData, bodyTemp: text })}
            />
          </View>
        </View>

        <View style={styles.inputRow}>
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Pregnancy Week</Text>
            <TextInput
              style={styles.input}
              placeholder="12"
              keyboardType="numeric"
              value={formData.pregnancyWeek}
              onChangeText={(text) => setFormData({ ...formData, pregnancyWeek: text })}
            />
          </View>
          <View style={styles.inputContainer}>
            {/* Empty container for layout balance * /}
          </View>
        </View>

        <TouchableOpacity
          style={styles.assessButton}
          onPress={handleAssess}
          disabled={isAssessing}
        >
          {isAssessing ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Ionicons name="analytics" size={20} color="#fff" />
              <Text style={styles.assessButtonText}>Get Assessment</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {riskResult && (
        <View style={[styles.resultCard, { borderColor: getRiskColor(riskResult.level) }]}>
          <View style={styles.resultHeader}>
            <Ionicons
              name={riskResult.level === 'low' ? 'checkmark-circle' : riskResult.level === 'medium' ? 'alert-circle' : 'warning'}
              size={40}
              color={getRiskColor(riskResult.level)}
            />
            <View style={styles.resultTitleContainer}>
              <Text style={styles.resultLabel}>Risk Level</Text>
              <Text style={[styles.resultLevel, { color: getRiskColor(riskResult.level) }]}>
                {riskResult.level.toUpperCase()} RISK
              </Text>
            </View>
          </View>

          <View style={styles.confidenceContainer}>
            <Text style={styles.confidenceLabel}>Confidence: {riskResult.confidence.toFixed(1)}%</Text>
            <View style={styles.progressBar}>
              <View style={[styles.progressFill, { width: `${riskResult.confidence}%` }]} />
            </View>
          </View>

          <View style={styles.scoreContainer}>
            <Text style={styles.scoreLabel}>Health Score</Text>
            <Text style={styles.scoreValue}>{getHealthScore(riskResult.score).toFixed(0)}/100</Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Key Factors</Text>
            {riskResult.factors.map((factor, idx) => (
              <Text key={idx} style={styles.factorText}>{factor}</Text>
            ))}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Vital Drivers</Text>
            {(riskResult.vitalContributions || []).length > 0 ? riskResult.vitalContributions?.map((item) => (
              <Text key={item.feature} style={styles.factorText}>{item.label}: +{item.contribution} ({item.value})</Text>
            )) : <Text style={styles.factorText}>No abnormal vital contribution detected.</Text>}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Symptoms and Vitals</Text>
            {(riskResult.correlations || []).length > 0 ? riskResult.correlations?.map((item, index) => (
              <Text key={`${item.symptom}-${item.vital}-${index}`} style={styles.factorText}>{item.symptom} + {item.vitalLabel}: {item.relationship}</Text>
            )) : <Text style={styles.factorText}>No symptom-vital correlation recorded.</Text>}
          </View>

          <View style={styles.alertBox}>
            <Text style={styles.sectionTitle}>Clinical Monitoring</Text>
            <Text style={styles.factorText}>{riskResult.alertStatus || 'Routine Monitoring'}</Text>
            <Text style={styles.factorText}>{riskResult.deltaRisk !== null && riskResult.deltaRisk !== undefined ? `Risk change: ${riskResult.deltaRisk > 0 ? '+' : ''}${riskResult.deltaRisk}` : 'Baseline observation'}</Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Recommendations</Text>
            {riskResult.recommendations.map((rec, idx) => (
              <Text key={idx} style={styles.recommendationText}>{rec}</Text>
            ))}
          </View>
        </View>
      )}

      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>Normal Ranges</Text>
        <Text style={styles.infoText}>• Blood Pressure: 90-120/60-80 mmHg</Text>
        <Text style={styles.infoText}>• Blood Sugar: 4-7 mmol/L</Text>
        <Text style={styles.infoText}>• Heart Rate: 60-100 bpm</Text>
        <Text style={styles.infoText}>• Temperature: 36.5-37.5°C</Text>
      </View>
    </ScrollView>
  );
}
*/

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fffaf5',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e5e5',
  },
  tab: {
    flex: 1,
    padding: 16,
    alignItems: 'center',
  },
  activeTab: {
    borderBottomWidth: 2,
    borderBottomColor: '#f08080',
  },
  tabText: {
    fontSize: 16,
    color: '#666',
  },
  activeTabText: {
    color: '#f08080',
    fontWeight: '600',
  },
  section: {
    margin: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#343434',
    marginBottom: 8,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 12,
  },
  formGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  inputGroup: {
    width: width * 0.45,
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    color: '#343434',
    marginBottom: 4,
    fontWeight: '500',
  },
  input: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#e5e5e5',
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  symptomsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  symptomChip: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e5e5e5',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  symptomChipSelected: {
    backgroundColor: '#f08080',
    borderColor: '#f08080',
  },
  symptomText: {
    fontSize: 14,
    color: '#666',
  },
  symptomTextSelected: {
    color: '#fff',
  },
  assessButton: {
    backgroundColor: '#f08080',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    gap: 8,
    margin: 16,
  },
  assessButtonDisabled: {
    opacity: 0.6,
  },
  assessButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  reportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    margin: 16,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#f08080',
    backgroundColor: '#fff',
  },
  reportButtonText: {
    color: '#f08080',
    fontSize: 14,
    fontWeight: '600',
  },
  resultsContainer: {
    backgroundColor: '#fff',
    margin: 16,
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  resultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#343434',
  },
  riskLevel: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  riskLevelText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  scoresContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  scoreCard: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginHorizontal: 4,
  },
  scoreLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  scoreValue: {
    fontSize: 18,
    fontWeight: '600',
    color: '#343434',
  },
  factorText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
    lineHeight: 20,
  },
  unitSelector: {
    flexDirection: 'row',
    marginTop: 6,
    gap: 6,
  },
  unitOption: {
    flex: 1,
    paddingVertical: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e5e5',
    borderRadius: 8,
  },
  unitOptionSelected: {
    backgroundColor: '#f08080',
    borderColor: '#f08080',
  },
  unitOptionText: {
    fontSize: 12,
    color: '#666',
  },
  unitOptionTextSelected: {
    fontSize: 12,
    color: '#fff',
    fontWeight: '600',
  },
  alertBox: {
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 14,
    borderRadius: 12,
    backgroundColor: '#fff4e6',
    borderWidth: 1,
    borderColor: '#f5c27a',
  },
  categoryItem: {
    marginBottom: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0e0d0',
  },
  categoryNote: {
    fontSize: 12,
    color: '#777',
    marginTop: 2,
  },
  recText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
    lineHeight: 20,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#343434',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  historyCard: {
    backgroundColor: '#fff',
    margin: 16,
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  historyDate: {
    fontSize: 14,
    color: '#666',
  },
  riskBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  riskBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  historyStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  stat: {
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#343434',
  },
  factorsSection: {
    marginTop: 12,
  },
  factorsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#343434',
    marginBottom: 8,
  },
});
