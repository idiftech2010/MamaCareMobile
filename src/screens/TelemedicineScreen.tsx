import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  TextInput,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';

const doctors = [
  {
    id: '1',
    name: 'Dr. Amara Okafor',
    specialty: 'Obstetrics & Gynecology',
    image: 'https://images.unsplash.com/photo-1594824476967-48c8b964273f?w=400',
    rating: 4.9,
    reviews: 128,
    available: true,
    languages: ['English', 'Igbo'],
    nextAvailable: 'Today, 2:00 PM',
    ethnicity: 'black',
    consultationFee: 15000,
    experience: 12,
    education: 'MBBS, FWACS',
  },
  {
    id: '2',
    name: 'Dr. Fatima Al-Rashid',
    specialty: 'Maternal-Fetal Medicine',
    image: 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?w=400',
    rating: 4.8,
    reviews: 96,
    available: true,
    languages: ['English', 'Arabic'],
    nextAvailable: 'Tomorrow, 10:00 AM',
    ethnicity: 'arab',
    consultationFee: 20000,
    experience: 15,
    education: 'MD, FACOG',
  },
  {
    id: '3',
    name: 'Dr. Sarah Mitchell',
    specialty: 'Obstetrics & Gynecology',
    image: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=400',
    rating: 4.9,
    reviews: 156,
    available: true,
    languages: ['English', 'French'],
    nextAvailable: 'Today, 4:30 PM',
    ethnicity: 'white',
    consultationFee: 18000,
    experience: 10,
    education: 'MBChB, MRCOG',
  },
  {
    id: '4',
    name: 'Dr. Ngozi Adeyemi',
    specialty: 'Reproductive Endocrinology',
    image: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=400',
    rating: 4.7,
    reviews: 84,
    available: false,
    languages: ['English', 'Yoruba'],
    nextAvailable: 'Monday, 9:00 AM',
    ethnicity: 'black',
    consultationFee: 25000,
    experience: 18,
    education: 'MD, PhD',
  },
];
type Doctor = typeof doctors[number];

const ethnicities = [
  { value: 'all', label: 'All Ethnicities' },
  { value: 'black', label: 'Black' },
  { value: 'arab', label: 'Arab' },
  { value: 'white', label: 'White' },
  { value: 'asian', label: 'Asian' },
];

const specialties = [
  { value: 'all', label: 'All Specialties' },
  { value: 'Obstetrics & Gynecology', label: 'Obstetrics & Gynecology' },
  { value: 'Maternal-Fetal Medicine', label: 'Maternal-Fetal Medicine' },
  { value: 'Reproductive Endocrinology', label: 'Reproductive Endocrinology' },
];

export default function TelemedicineScreen() {
  const navigation = useNavigation();
  const { isAuthenticated } = useAuth();
  const { t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEthnicity, setSelectedEthnicity] = useState('all');
  const [selectedSpecialty, setSelectedSpecialty] = useState('all');
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [bookingType, setBookingType] = useState('video');
  const [preferredDate, setPreferredDate] = useState('');
  const [reason, setReason] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const filteredDoctors = doctors.filter((doctor) => {
    const matchesSearch =
      doctor.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doctor.specialty.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesEthnicity = selectedEthnicity === 'all' || doctor.ethnicity === selectedEthnicity;
    const matchesSpecialty = selectedSpecialty === 'all' || doctor.specialty === selectedSpecialty;
    return matchesSearch && matchesEthnicity && matchesSpecialty;
  });

  const handleBookAppointment = (doctor: Doctor) => {
    if (!isAuthenticated) {
      Alert.alert('Login Required', 'Please login to book an appointment');
      return;
    }
    setSelectedDoctor(doctor);
  };

  const handleSubmitBooking = () => {
    if (!selectedDoctor) {
      Alert.alert('Error', 'Select a doctor to book a consultation.');
      return;
    }

    if (!preferredDate || !reason.trim()) {
      Alert.alert('Error', 'Please choose a date and describe your reason for consultation.');
      return;
    }

    Alert.alert(
      'Booking Submitted',
      `Your ${bookingType === 'video' ? 'video' : 'voice'} consultation request for ${selectedDoctor.name} has been submitted. We will confirm your booking soon.`,
      [
        { text: 'OK', onPress: () => {
          setSelectedDoctor(null);
          setPreferredDate('');
          setReason('');
        }}
      ]
    );
  };

  const renderDoctorCard = (doctor: Doctor) => (
    <View key={doctor.id} style={styles.doctorCard}>
      <Image source={{ uri: doctor.image }} style={styles.doctorImage} />
      <View style={styles.doctorInfo}>
        <Text style={styles.doctorName}>{doctor.name}</Text>
        <Text style={styles.doctorSpecialty}>{doctor.specialty}</Text>
        <View style={styles.doctorStats}>
          <View style={styles.stat}>
            <Ionicons name="star" size={14} color="#fbbf24" />
            <Text style={styles.statText}>{doctor.rating}</Text>
          </View>
          <View style={styles.stat}>
            <Ionicons name="chatbubbles" size={14} color="#666" />
            <Text style={styles.statText}>{doctor.reviews}</Text>
          </View>
        </View>
        <Text style={styles.doctorLanguages}>
          Speaks: {doctor.languages.join(', ')}
        </Text>
        <Text style={styles.doctorFee}>
          ₦{doctor.consultationFee.toLocaleString()}/consultation
        </Text>
        <View style={styles.doctorAvailability}>
          <View style={[styles.availabilityIndicator, { backgroundColor: doctor.available ? '#22c55e' : '#ef4444' }]} />
          <Text style={styles.availabilityText}>
            {doctor.available ? 'Available' : 'Next: ' + doctor.nextAvailable}
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.bookButton, !doctor.available && styles.bookButtonDisabled]}
          onPress={() => handleBookAppointment(doctor)}
          disabled={!doctor.available}
        >
          <Text style={styles.bookButtonText}>
            {doctor.available ? 'Book Consultation' : 'Not Available'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  if (selectedDoctor) {
    return (
      <ScrollView style={styles.container}>
        <View style={styles.bookingHeader}>
          <TouchableOpacity onPress={() => setSelectedDoctor(null)}>
            <Ionicons name="arrow-back" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.bookingTitle}>Book Consultation</Text>
        </View>

        <View style={styles.doctorSummary}>
          <Image source={{ uri: selectedDoctor.image }} style={styles.summaryImage} />
          <View style={styles.summaryInfo}>
            <Text style={styles.summaryName}>{selectedDoctor.name}</Text>
            <Text style={styles.summarySpecialty}>{selectedDoctor.specialty}</Text>
            <Text style={styles.summaryFee}>₦{selectedDoctor.consultationFee.toLocaleString()}</Text>
          </View>
        </View>

        <View style={styles.bookingForm}>
          <Text style={styles.formTitle}>Consultation Type</Text>
          <View style={styles.typeSelector}>
            <TouchableOpacity
              style={[styles.typeOption, bookingType === 'video' && styles.typeOptionSelected]}
              onPress={() => setBookingType('video')}
            >
              <Ionicons name="videocam" size={20} color={bookingType === 'video' ? '#f08080' : '#666'} />
              <Text style={[styles.typeText, bookingType === 'video' && styles.typeTextSelected]}>Video Call</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.typeOption, bookingType === 'voice' && styles.typeOptionSelected]}
              onPress={() => setBookingType('voice')}
            >
              <Ionicons name="call" size={20} color={bookingType === 'voice' ? '#f08080' : '#666'} />
              <Text style={[styles.typeText, bookingType === 'voice' && styles.typeTextSelected]}>Voice Call</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.formTitle}>Preferred Date & Time</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g., Tomorrow at 2:00 PM"
            value={preferredDate}
            onChangeText={setPreferredDate}
          />

          <Text style={styles.formTitle}>Reason for Consultation</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Describe your symptoms or concerns..."
            value={reason}
            onChangeText={setReason}
            multiline
            numberOfLines={4}
          />

          <TouchableOpacity style={styles.submitButton} onPress={handleSubmitBooking}>
            <Text style={styles.submitButtonText}>Submit Booking Request</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Connect With Experts</Text>
        <Text style={styles.headerSubtitle}>Instant access to maternal health specialists</Text>
      </View>

      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#666" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search doctors..."
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        <TouchableOpacity onPress={() => setShowFilters(!showFilters)}>
          <Ionicons name="filter" size={20} color="#f08080" />
        </TouchableOpacity>
      </View>

      {showFilters && (
        <View style={styles.filtersContainer}>
          <View style={styles.filterRow}>
            <Text style={styles.filterLabel}>Ethnicity:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {ethnicities.map((ethnicity) => (
                <TouchableOpacity
                  key={ethnicity.value}
                  style={[styles.filterChip, selectedEthnicity === ethnicity.value && styles.filterChipSelected]}
                  onPress={() => setSelectedEthnicity(ethnicity.value)}
                >
                  <Text style={[styles.filterChipText, selectedEthnicity === ethnicity.value && styles.filterChipTextSelected]}>
                    {ethnicity.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          <View style={styles.filterRow}>
            <Text style={styles.filterLabel}>Specialty:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {specialties.map((specialty) => (
                <TouchableOpacity
                  key={specialty.value}
                  style={[styles.filterChip, selectedSpecialty === specialty.value && styles.filterChipSelected]}
                  onPress={() => setSelectedSpecialty(specialty.value)}
                >
                  <Text style={[styles.filterChipText, selectedSpecialty === specialty.value && styles.filterChipTextSelected]}>
                    {specialty.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      )}

      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.featuresContainer}>
          <View style={styles.featureItem}>
            <View style={[styles.featureIcon, { backgroundColor: '#f0808020' }]}>
              <Ionicons name="videocam" size={24} color="#f08080" />
            </View>
            <Text style={styles.featureText}>Video Consultations</Text>
          </View>
          <View style={styles.featureItem}>
            <View style={[styles.featureIcon, { backgroundColor: '#4ade8020' }]}>
              <Ionicons name="chatbubbles" size={24} color="#4ade80" />
            </View>
            <Text style={styles.featureText}>24/7 Chat Support</Text>
          </View>
          <View style={styles.featureItem}>
            <View style={[styles.featureIcon, { backgroundColor: '#fbbf2420' }]}>
              <Ionicons name="calendar" size={24} color="#fbbf24" />
            </View>
            <Text style={styles.featureText}>Easy Scheduling</Text>
          </View>
        </View>

        <View style={styles.doctorsSection}>
          <Text style={styles.sectionTitle}>Available Doctors ({filteredDoctors.length})</Text>
          {filteredDoctors.map(renderDoctorCard)}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fffaf5',
  },
  header: {
    backgroundColor: '#424242',
    padding: 20,
    paddingTop: 40,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 4,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    margin: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#333',
  },
  filtersContainer: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  filterRow: {
    marginBottom: 12,
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  filterChip: {
    backgroundColor: '#f5f5f5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginRight: 8,
  },
  filterChipSelected: {
    backgroundColor: '#f08080',
  },
  filterChipText: {
    fontSize: 12,
    color: '#666',
  },
  filterChipTextSelected: {
    color: '#fff',
  },
  featuresContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: 16,
  },
  featureItem: {
    alignItems: 'center',
  },
  featureIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  featureText: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
  doctorsSection: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
  },
  doctorCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  doctorImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginBottom: 12,
  },
  doctorInfo: {
    flex: 1,
  },
  doctorName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  doctorSpecialty: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  doctorStats: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 8,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontSize: 14,
    color: '#666',
  },
  doctorLanguages: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  doctorFee: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f08080',
    marginBottom: 8,
  },
  doctorAvailability: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  availabilityIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  availabilityText: {
    fontSize: 12,
    color: '#666',
  },
  bookButton: {
    backgroundColor: '#f08080',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  bookButtonDisabled: {
    backgroundColor: '#ccc',
  },
  bookButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  bookingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e5e5',
  },
  bookingTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginLeft: 16,
  },
  doctorSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#fff',
    margin: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  summaryImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginRight: 16,
  },
  summaryInfo: {
    flex: 1,
  },
  summaryName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  summarySpecialty: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  summaryFee: {
    fontSize: 16,
    fontWeight: '600',
    color: '#f08080',
  },
  bookingForm: {
    padding: 16,
  },
  formTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
    marginTop: 16,
  },
  typeSelector: {
    flexDirection: 'row',
    gap: 12,
  },
  typeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e5e5',
    gap: 8,
  },
  typeOptionSelected: {
    borderColor: '#f08080',
    backgroundColor: '#f0808010',
  },
  typeText: {
    fontSize: 14,
    color: '#666',
  },
  typeTextSelected: {
    color: '#f08080',
    fontWeight: '600',
  },
  input: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#e5e5e5',
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  submitButton: {
    backgroundColor: '#f08080',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 24,
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
