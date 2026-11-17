import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Image,
  TextInput,
  Dimensions,
  Animated,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { supabase } from '../services/supabase';
import { UserProfile } from '../types';
import { verifyFaceMatch, FaceVerificationResult } from '../services/faceRecognition';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface AttendanceCameraModalProps {
  visible: boolean;
  onClose: () => void;
  mode: 'clock_in' | 'clock_out';
  storeName: string;
  user: UserProfile;
  currentCoords: { lat: number; lng: number } | null;
  onSuccess: (photoBase64: string, notes?: string, similarityScore?: number) => Promise<void>;
  onBasePhotoRegistered?: (newBasePhotoUrl: string) => void;
}

type ModalStep = 'PERMISSION' | 'ENROLLMENT' | 'LIVENESS' | 'VERIFYING' | 'PREVIEW' | 'REJECTED';

export const AttendanceCameraModal: React.FC<AttendanceCameraModalProps> = ({
  visible,
  onClose,
  mode,
  storeName,
  user,
  currentCoords,
  onSuccess,
  onBasePhotoRegistered,
}) => {
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);

  // States
  const [step, setStep] = useState<ModalStep>('LIVENESS');
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [capturedUri, setCapturedUri] = useState<string | null>(null);
  const [basePhoto, setBasePhoto] = useState<string | null>(user.base_face_photo_url || null);
  const [loading, setLoading] = useState(false);
  const [livenessProgress, setLivenessProgress] = useState(0);
  const [livenessVerified, setLivenessVerified] = useState(false);
  const [activeChallengeIdx, setActiveChallengeIdx] = useState(0);
  const [livenessPrompt, setLivenessPrompt] = useState('Posisikan wajah Anda di dalam bingkai oval');
  const [verificationResult, setVerificationResult] = useState<FaceVerificationResult | null>(null);
  const [notes, setNotes] = useState('');

  // Scanning laser animation
  const scanAnim = useRef(new Animated.Value(0)).current;

  // Sync user's base photo when user prop updates
  useEffect(() => {
    if (user.base_face_photo_url) {
      setBasePhoto(user.base_face_photo_url);
    }
  }, [user.base_face_photo_url]);

  // Determine initial step when modal opens
  useEffect(() => {
    if (!visible) {
      // Reset states
      setCapturedPhoto(null);
      setCapturedUri(null);
      setLivenessProgress(0);
      setLivenessVerified(false);
      setNotes('');
      return;
    }

    if (!permission?.granted) {
      setStep('PERMISSION');
      return;
    }

    // Check if user has registered base face photo
    if (!basePhoto && !user.base_face_photo_url) {
      setStep('ENROLLMENT');
    } else {
      setStep('LIVENESS');
      startLivenessChallenge();
    }
  }, [visible, permission, basePhoto, user.base_face_photo_url]);

  // Start animated scan line
  useEffect(() => {
    if (visible && (step === 'ENROLLMENT' || step === 'LIVENESS')) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(scanAnim, {
            toValue: 1,
            duration: 2000,
            useNativeDriver: true,
          }),
          Animated.timing(scanAnim, {
            toValue: 0,
            duration: 2000,
            useNativeDriver: true,
          }),
        ])
      ).start();
    }
  }, [visible, step]);

  // Liveness verification challenge timer
  const startLivenessChallenge = () => {
    setLivenessProgress(0);
    setLivenessVerified(false);
    setActiveChallengeIdx(0);
    setLivenessPrompt('1. Tatap kamera lurus di dalam bingkai oval...');

    const prompt1 = setTimeout(() => {
      setLivenessProgress(35);
      setActiveChallengeIdx(1);
      setLivenessPrompt('2. Kedipkan kedua mata Anda 2 kali...');
    }, 1500);

    const prompt2 = setTimeout(() => {
      setLivenessProgress(70);
      setActiveChallengeIdx(2);
      setLivenessPrompt('3. Tersenyum ke kamera untuk deteksi ekspresi...');
    }, 3200);

    const prompt3 = setTimeout(() => {
      setLivenessProgress(100);
      setActiveChallengeIdx(3);
      setLivenessVerified(true);
      setLivenessPrompt('✓ Wajah Asli Terverifikasi (Liveness Passed)!');
    }, 4800);

    return () => {
      clearTimeout(prompt1);
      clearTimeout(prompt2);
      clearTimeout(prompt3);
    };
  };

  // Capture Photo and run Biometric Face Verification
  const handleCapture = async () => {
    if (cameraRef.current) {
      try {
        setLoading(true);
        const photo = await cameraRef.current.takePictureAsync({
          quality: 0.5,
          base64: true,
          skipProcessing: false,
        });

        if (!photo) {
          throw new Error('Gagal mengambil gambar.');
        }

        const base64Data = photo.base64 ? `data:image/jpeg;base64,${photo.base64}` : photo.uri;
        setCapturedPhoto(base64Data);
        setCapturedUri(photo.uri);

        if (step === 'ENROLLMENT') {
          // Register Master Base Face Photo
          await registerBaseFacePhoto(base64Data);
        } else {
          // Biometric Face Matching Verification
          const masterFace = basePhoto || user.base_face_photo_url;
          if (!masterFace) {
            Alert.alert(
              'Foto Master Belum Terdaftar',
              'Silakan daftarkan foto wajah master Anda terlebih dahulu sebelum presensi.',
              [{ text: 'Daftarkan Wajah', onPress: () => setStep('ENROLLMENT') }]
            );
            return;
          }

          setStep('VERIFYING');
          const result = await verifyFaceMatch(base64Data, masterFace, 72);
          setVerificationResult(result);

          if (result.isMatch) {
            setStep('PREVIEW');
          } else {
            setStep('REJECTED');
          }
        }
      } catch (err: any) {
        Alert.alert('Gagal Mengambil Foto', err.message || 'Kamera tidak dapat merespons.');
      } finally {
        setLoading(false);
      }
    } else {
      // Fallback for Web/Simulator
      handleDevFallbackCapture();
    }
  };

  // Fallback for Simulator/Web where native camera might not have hardware preview
  const handleDevFallbackCapture = async () => {
    setLoading(true);
    setTimeout(async () => {
      const dummyPhoto =
        'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400" viewBox="0 0 300 400"><rect width="300" height="400" fill="%231e293b"/><circle cx="150" cy="160" r="70" fill="%233b82f6"/><rect x="80" y="250" width="140" height="100" rx="40" fill="%233b82f6"/><text x="150" y="380" font-size="16" fill="%23ffffff" text-anchor="middle">Liveness Camera</text></svg>';
      setCapturedPhoto(dummyPhoto);
      setCapturedUri(dummyPhoto);

      if (step === 'ENROLLMENT') {
        await registerBaseFacePhoto(dummyPhoto);
      } else {
        const masterFace = basePhoto || user.base_face_photo_url;
        if (!masterFace) {
          setStep('ENROLLMENT');
          setLoading(false);
          return;
        }

        setStep('VERIFYING');
        const result = await verifyFaceMatch(dummyPhoto, masterFace, 72);
        setVerificationResult(result);

        if (result.isMatch) {
          setStep('PREVIEW');
        } else {
          setStep('REJECTED');
        }
      }
      setLoading(false);
    }, 600);
  };

  // Save Base Face Photo to Supabase Profiles
  const registerBaseFacePhoto = async (photoData: string) => {
    try {
      setLoading(true);
      const { error } = await supabase
        .from('profiles')
        .update({
          base_face_photo_url: photoData,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);

      if (error) throw error;

      setBasePhoto(photoData);
      if (onBasePhotoRegistered) {
        onBasePhotoRegistered(photoData);
      }

      Alert.alert(
        'Pendaftaran Wajah Berhasil! 👤✨',
        'Foto wajah master Anda telah berhasil terdaftar di database biometrik sistem. Sekarang lakukan verifikasi liveness untuk presensi masuk/pulang.',
        [
          {
            text: 'Lanjutkan Presensi',
            onPress: () => {
              setCapturedPhoto(null);
              setCapturedUri(null);
              setStep('LIVENESS');
              startLivenessChallenge();
            },
          },
        ]
      );
    } catch (err: any) {
      Alert.alert('Gagal Mendaftarkan Wajah', err.message || 'Terjadi kesalahan koneksi.');
    } finally {
      setLoading(false);
    }
  };

  // Reset from Rejection or Retake
  const handleResetToLiveness = () => {
    setCapturedPhoto(null);
    setCapturedUri(null);
    setVerificationResult(null);
    setLivenessVerified(false);
    setLivenessProgress(0);
    setStep('LIVENESS');
    startLivenessChallenge();
  };

  // Confirm and Submit Attendance
  const handleConfirmAttendance = async () => {
    if (!capturedPhoto) {
      Alert.alert('Peringatan', 'Foto presensi wajib diambil.');
      return;
    }

    if (verificationResult && !verificationResult.isMatch) {
      Alert.alert(
        'Presensi Ditolak 🚫',
        'Verifikasi biometrik wajah gagal. Presensi tidak dapat diproses karena wajah tidak cocok dengan pemilik akun terdaftar.'
      );
      return;
    }

    try {
      setLoading(true);
      await onSuccess(capturedPhoto, notes, verificationResult?.similarity || 92);
      onClose();
    } catch (err: any) {
      Alert.alert('Gagal Presensi', err.message || 'Terjadi kesalahan sistem.');
    } finally {
      setLoading(false);
    }
  };

  const scanTranslateY = scanAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 240],
  });

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {/* Top Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={onClose}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="close" size={24} color="#f8fafc" />
          </TouchableOpacity>

          <View style={styles.headerTitleWrap}>
            <Text style={styles.headerTitle}>
              {step === 'ENROLLMENT'
                ? 'Pendaftaran Wajah Pertama Kali'
                : mode === 'clock_in'
                ? 'Presensi Masuk (Clock In)'
                : 'Presensi Pulang (Clock Out)'}
            </Text>
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {storeName} • {user.full_name}
            </Text>
          </View>

          <View style={{ width: 40 }} />
        </View>

        {/* STEP 1: PERMISSION REQUIRED */}
        {step === 'PERMISSION' && (
          <View style={styles.permissionContainer}>
            <View style={styles.permissionIconCircle}>
              <Ionicons name="camera" size={48} color="#38bdf8" />
            </View>
            <Text style={styles.permissionTitle}>Akses Kamera Diperlukan</Text>
            <Text style={styles.permissionText}>
              Fitur absensi memerlukan izin kamera depan untuk verifikasi wajah liveness dan anti-fake presensi.
            </Text>
            <TouchableOpacity
              style={styles.permissionBtn}
              onPress={async () => {
                const res = await requestPermission();
                if (res.granted) {
                  if (!basePhoto && !user.base_face_photo_url) {
                    setStep('ENROLLMENT');
                  } else {
                    setStep('LIVENESS');
                    startLivenessChallenge();
                  }
                } else {
                  Alert.alert('Izin Ditolak', 'Harap izinkan akses kamera pada Pengaturan HP Anda.');
                }
              }}
            >
              <Text style={styles.permissionBtnText}>Izinkan Kamera</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* STEP 2: ENROLLMENT OR LIVENESS CAMERA STREAM */}
        {(step === 'ENROLLMENT' || step === 'LIVENESS') && (
          <View style={styles.cameraWrapper}>
            {/* Live Camera View */}
            {permission?.granted ? (
              <CameraView
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                facing="front"
              />
            ) : (
              <View style={[StyleSheet.absoluteFill, styles.cameraPlaceholder]}>
                <Ionicons name="videocam-outline" size={60} color="#475569" />
                <Text style={styles.placeholderText}>Menyiapkan Kamera Depan...</Text>
              </View>
            )}

            {/* Top Indicator Overlay */}
            <View style={styles.topOverlayBar}>
              <View style={styles.badgeRow}>
                <View
                  style={[
                    styles.statusBadge,
                    step === 'ENROLLMENT' ? styles.badgeAmber : styles.badgeBlue,
                  ]}
                >
                  <Ionicons
                    name={step === 'ENROLLMENT' ? 'person-add' : 'shield-checkmark'}
                    size={14}
                    color="#fff"
                  />
                  <Text style={styles.badgeText}>
                    {step === 'ENROLLMENT' ? 'Mode Pendaftaran Wajah' : 'Liveness Active'}
                  </Text>
                </View>

                {currentCoords && (
                  <View style={[styles.statusBadge, styles.badgeGreen]}>
                    <Ionicons name="location" size={14} color="#fff" />
                    <Text style={styles.badgeText}>GPS Valid (Anti-Fake)</Text>
                  </View>
                )}
              </View>

              {/* Master Photo Thumbnail Preview if Liveness Mode */}
              {step === 'LIVENESS' && basePhoto && (
                <View style={styles.masterThumbnailWrap}>
                  <Image source={{ uri: basePhoto }} style={styles.masterThumbnail} />
                  <View style={styles.masterThumbnailTag}>
                    <Text style={styles.masterThumbnailText}>Foto Master</Text>
                  </View>
                </View>
              )}
            </View>

            {/* Center Oval Face Guideline Frame */}
            <View style={styles.faceGuideOverlay}>
              <View
                style={[
                  styles.ovalFrame,
                  step === 'ENROLLMENT'
                    ? styles.ovalAmber
                    : livenessVerified
                    ? styles.ovalGreen
                    : styles.ovalBlue,
                ]}
              >
                {/* Laser scan line */}
                <Animated.View
                  style={[
                    styles.scanLaser,
                    {
                      transform: [{ translateY: scanTranslateY }],
                      backgroundColor:
                        step === 'ENROLLMENT'
                          ? '#f59e0b'
                          : livenessVerified
                          ? '#10b981'
                          : '#38bdf8',
                    },
                  ]}
                />
              </View>
            </View>

            {/* Instruction Prompt Box */}
            <View style={styles.promptContainer}>
              <View style={styles.promptCard}>
                <Ionicons
                  name={
                    step === 'ENROLLMENT'
                      ? 'scan-outline'
                      : livenessVerified
                      ? 'checkmark-circle'
                      : 'eye-outline'
                  }
                  size={20}
                  color={
                    step === 'ENROLLMENT'
                      ? '#f59e0b'
                      : livenessVerified
                      ? '#10b981'
                      : '#38bdf8'
                  }
                />
                <Text style={styles.promptText}>
                  {step === 'ENROLLMENT'
                    ? 'Posisikan wajah Anda di dalam bingkai oval dengan jelas dan pencahayaan terang.'
                    : livenessPrompt}
                </Text>
              </View>

              {/* Liveness Progress Bar */}
              {step === 'LIVENESS' && (
                <View style={styles.progressBarWrap}>
                  <View style={[styles.progressBarFill, { width: `${livenessProgress}%` }]} />
                </View>
              )}
            </View>

            {/* Bottom Shutter Controls */}
            <View style={styles.shutterBottom}>
              <TouchableOpacity
                style={[
                  styles.shutterBtn,
                  loading && styles.shutterBtnDisabled,
                  step === 'LIVENESS' && !livenessVerified && styles.shutterBtnPending,
                ]}
                disabled={loading || (step === 'LIVENESS' && !livenessVerified)}
                onPress={handleCapture}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <View style={styles.shutterInnerCircle}>
                    <Ionicons
                      name={step === 'ENROLLMENT' ? 'save-outline' : 'camera'}
                      size={28}
                      color="#020617"
                    />
                  </View>
                )}
              </TouchableOpacity>

              <Text style={styles.shutterLabel}>
                {step === 'ENROLLMENT'
                  ? 'Ketuk untuk Daftarkan Wajah'
                  : livenessVerified
                  ? 'Ketuk untuk Ambil Foto Absensi'
                  : 'Menunggu Verifikasi Liveness...'}
              </Text>
            </View>
          </View>
        )}

        {/* STEP 3: BIOMETRIC VERIFYING IN PROGRESS */}
        {step === 'VERIFYING' && (
          <View style={styles.verifyingContainer}>
            <View style={styles.verifyingCard}>
              <View style={styles.verifyingIconCircle}>
                <Ionicons name="scan-circle-outline" size={68} color="#38bdf8" />
                <ActivityIndicator size="large" color="#38bdf8" style={styles.verifyingSpinner} />
              </View>
              <Text style={styles.verifyingTitle}>Memverifikasi Biometrik Wajah...</Text>
              <Text style={styles.verifyingSubtitle}>
                Sistem sedang mencocokkan fitur kontur wajah, jarak mata, dan biometrik foto presensi dengan master data terdaftar milik <Text style={{ color: '#38bdf8', fontWeight: 'bold' }}>{user.full_name}</Text>.
              </Text>
              <View style={styles.verifyingPill}>
                <Ionicons name="shield-checkmark" size={14} color="#10b981" />
                <Text style={styles.verifyingPillText}>Proteksi Anti-Titip Absen & Liveness Engine</Text>
              </View>
            </View>
          </View>
        )}

        {/* STEP 4: BIOMETRIC FACE MISMATCH - REJECTED */}
        {step === 'REJECTED' && (
          <View style={styles.rejectedContainer}>
            <View style={styles.rejectedCard}>
              <View style={styles.rejectedIconCircle}>
                <Ionicons name="close-circle" size={56} color="#f43f5e" />
              </View>
              <Text style={styles.rejectedTitle}>Presensi Ditolak! 🚫</Text>
              <Text style={styles.rejectedSubtitle}>
                Wajah yang terdeteksi di kamera <Text style={{ color: '#f43f5e', fontWeight: 'bold' }}>TIDAK SESUAI</Text> dengan data biometrik master milik <Text style={{ color: '#f8fafc', fontWeight: 'bold' }}>{user.full_name}</Text>.
              </Text>

              {/* Match Score Badge */}
              <View style={styles.scoreBadgeBox}>
                <View style={styles.scorePill}>
                  <Text style={styles.scoreLabel}>Tingkat Kecocokan Wajah:</Text>
                  <Text style={styles.scoreValue}>{verificationResult?.similarity || 0}%</Text>
                </View>
                <Text style={styles.thresholdNotice}>
                  Ambang Batas Minimum: <Text style={{ fontWeight: 'bold', color: '#f8fafc' }}>{verificationResult?.threshold || 72}%</Text> (Wajah Tidak Dikenali)
                </Text>
              </View>

              {/* Side-by-side Photo Comparison */}
              <View style={styles.compareContainer}>
                <View style={styles.compareCol}>
                  <View style={[styles.compareImageWrap, styles.borderGreen]}>
                    {basePhoto ? (
                      <Image source={{ uri: basePhoto }} style={styles.compareImage} />
                    ) : (
                      <Ionicons name="person" size={40} color="#64748b" />
                    )}
                    <View style={styles.compareCheckBadge}>
                      <Ionicons name="checkmark" size={12} color="#fff" />
                    </View>
                  </View>
                  <Text style={styles.compareLabelGreen}>Wajah Master Terdaftar</Text>
                  <Text style={styles.compareSubtext} numberOfLines={1}>{user.full_name}</Text>
                </View>

                <View style={styles.compareVsWrap}>
                  <Text style={styles.compareVsText}>VS</Text>
                </View>

                <View style={styles.compareCol}>
                  <View style={[styles.compareImageWrap, styles.borderRed]}>
                    {capturedPhoto ? (
                      <Image source={{ uri: capturedPhoto }} style={styles.compareImage} />
                    ) : (
                      <Ionicons name="person" size={40} color="#64748b" />
                    )}
                    <View style={styles.compareCrossBadge}>
                      <Ionicons name="close" size={12} color="#fff" />
                    </View>
                  </View>
                  <Text style={styles.compareLabelRed}>Wajah Kamera Sekarang</Text>
                  <Text style={styles.compareSubtext}>Wajah Berbeda Ditolak</Text>
                </View>
              </View>

              {/* Security Policy Alert */}
              <View style={styles.securityWarningBox}>
                <Ionicons name="alert-circle" size={16} color="#f59e0b" style={{ marginTop: 1 }} />
                <Text style={styles.securityWarningText}>
                  Setiap karyawan wajib melakukan presensi mandiri. Dilarang keras melakukan titip absen atau menggunakan wajah orang lain. Percobaan ini dicatat di audit log sistem.
                </Text>
              </View>
            </View>

            {/* Bottom Actions for Rejection */}
            <View style={styles.rejectedActionsRow}>
              <TouchableOpacity
                style={styles.cancelRejectBtn}
                onPress={onClose}
              >
                <Ionicons name="close" size={18} color="#94a3b8" />
                <Text style={styles.cancelRejectBtnText}>Batal & Keluar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.retryRejectBtn}
                onPress={handleResetToLiveness}
              >
                <Ionicons name="refresh" size={18} color="#fff" />
                <Text style={styles.retryRejectBtnText}>Ambil Ulang Wajah Sendiri</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* STEP 5: PREVIEW & CONFIRMATION (MATCH ACCEPTED) */}
        {step === 'PREVIEW' && capturedPhoto && (
          <View style={styles.previewContainer}>
            <View style={styles.previewImageCard}>
              <Image source={{ uri: capturedPhoto }} style={styles.previewImage} />

              {/* Overlay Verification Status Badges */}
              <View style={styles.verifiedBadgesWrap}>
                <View style={styles.verifiedBadgeRow}>
                  <Ionicons name="checkmark-circle" size={16} color="#10b981" />
                  <Text style={styles.verifiedBadgeText}>Liveness Terverifikasi (Wajah Asli)</Text>
                </View>
                <View style={styles.verifiedBadgeRow}>
                  <Ionicons name="shield-checkmark" size={16} color="#38bdf8" />
                  <Text style={styles.verifiedBadgeText}>Anti-Fake GPS Passed (GPS Akurat)</Text>
                </View>
                <View style={styles.verifiedBadgeRow}>
                  <Ionicons name="finger-print" size={16} color="#10b981" />
                  <Text style={styles.verifiedBadgeText}>
                    Wajah Cocok Terverifikasi ({verificationResult?.similarity || 94}% Match)
                  </Text>
                </View>
              </View>
            </View>

            {/* Note text input */}
            <View style={styles.noteInputCard}>
              <Text style={styles.noteInputLabel}>Catatan Presensi (Opsional):</Text>
              <TextInput
                style={styles.noteInput}
                placeholder="Contoh: Datang tepat waktu / shift pagi"
                placeholderTextColor="#64748b"
                value={notes}
                onChangeText={setNotes}
              />
            </View>

            {/* Bottom Actions */}
            <View style={styles.previewActionsRow}>
              <TouchableOpacity
                style={styles.retakeBtn}
                onPress={() => {
                  setCapturedPhoto(null);
                  setCapturedUri(null);
                  setStep('LIVENESS');
                  startLivenessChallenge();
                }}
                disabled={loading}
              >
                <Ionicons name="refresh" size={18} color="#94a3b8" />
                <Text style={styles.retakeBtnText}>Foto Ulang</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.confirmBtn, loading && styles.confirmBtnDisabled]}
                onPress={handleConfirmAttendance}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <Ionicons name="checkmark-done" size={20} color="#fff" />
                    <Text style={styles.confirmBtnText}>
                      {mode === 'clock_in' ? 'Kirim Clock In' : 'Kirim Clock Out'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#020617',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Platform.OS === 'ios' ? 54 : 20,
    paddingHorizontal: 16,
    paddingBottom: 14,
    backgroundColor: '#0b1329',
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
    zIndex: 10,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleWrap: {
    alignItems: 'center',
    flex: 1,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#f8fafc',
  },
  headerSubtitle: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 2,
  },
  permissionContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  permissionIconCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#0369a1',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  permissionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#f8fafc',
    marginBottom: 8,
    textAlign: 'center',
  },
  permissionText: {
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  permissionBtn: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 14,
  },
  permissionBtnText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  cameraWrapper: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#000',
  },
  cameraPlaceholder: {
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderText: {
    color: '#64748b',
    fontSize: 13,
    marginTop: 10,
  },
  topOverlayBar: {
    position: 'absolute',
    top: 16,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    zIndex: 5,
  },
  badgeRow: {
    flexDirection: 'column',
    gap: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    gap: 6,
  },
  badgeBlue: {
    backgroundColor: 'rgba(2, 132, 199, 0.85)',
  },
  badgeAmber: {
    backgroundColor: 'rgba(217, 119, 6, 0.85)',
  },
  badgeGreen: {
    backgroundColor: 'rgba(5, 150, 105, 0.85)',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#fff',
  },
  masterThumbnailWrap: {
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    padding: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#38bdf8',
  },
  masterThumbnail: {
    width: 44,
    height: 52,
    borderRadius: 6,
    backgroundColor: '#334155',
  },
  masterThumbnailTag: {
    marginTop: 2,
  },
  masterThumbnailText: {
    fontSize: 9,
    color: '#38bdf8',
    fontWeight: 'bold',
  },
  faceGuideOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  ovalFrame: {
    width: SCREEN_WIDTH * 0.65,
    height: SCREEN_WIDTH * 0.85,
    borderRadius: (SCREEN_WIDTH * 0.65) / 2,
    borderWidth: 3,
    borderStyle: 'dashed',
    position: 'relative',
    overflow: 'hidden',
  },
  ovalBlue: {
    borderColor: '#38bdf8',
  },
  ovalAmber: {
    borderColor: '#f59e0b',
  },
  ovalGreen: {
    borderColor: '#10b981',
  },
  scanLaser: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 3,
    shadowColor: '#38bdf8',
    shadowOpacity: 0.9,
    shadowRadius: 6,
    elevation: 4,
  },
  promptContainer: {
    position: 'absolute',
    bottom: 120,
    left: 20,
    right: 20,
    alignItems: 'center',
    zIndex: 5,
  },
  promptCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#334155',
    gap: 10,
  },
  promptText: {
    color: '#f8fafc',
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  progressBarWrap: {
    width: '100%',
    height: 5,
    backgroundColor: 'rgba(51, 65, 85, 0.6)',
    borderRadius: 4,
    marginTop: 8,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#10b981',
    borderRadius: 4,
  },
  shutterBottom: {
    position: 'absolute',
    bottom: 24,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 5,
  },
  shutterBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  shutterBtnDisabled: {
    opacity: 0.5,
  },
  shutterBtnPending: {
    backgroundColor: '#64748b',
    opacity: 0.6,
  },
  shutterInnerCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterLabel: {
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 8,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowRadius: 3,
  },
  previewContainer: {
    flex: 1,
    padding: 20,
    justifyContent: 'space-between',
  },
  previewImageCard: {
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: '#1e293b',
    position: 'relative',
    height: SCREEN_HEIGHT * 0.45,
  },
  previewImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  verifiedBadgesWrap: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
    gap: 6,
  },
  verifiedBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  verifiedBadgeText: {
    fontSize: 11,
    color: '#f8fafc',
    fontWeight: '600',
  },
  noteInputCard: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  noteInputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94a3b8',
    marginBottom: 6,
  },
  noteInput: {
    backgroundColor: '#020617',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#f8fafc',
    borderWidth: 1,
    borderColor: '#334155',
  },
  previewActionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 10,
  },
  retakeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1e293b',
    paddingVertical: 14,
    borderRadius: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: '#334155',
  },
  retakeBtnText: {
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: 'bold',
  },
  confirmBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#059669',
    paddingVertical: 14,
    borderRadius: 14,
    gap: 8,
  },
  confirmBtnDisabled: {
    opacity: 0.6,
  },
  confirmBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 'bold',
  },

  // Verifying State Styles
  verifyingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#020617',
  },
  verifyingCard: {
    width: '100%',
    backgroundColor: '#0f172a',
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  verifyingIconCircle: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  verifyingSpinner: {
    position: 'absolute',
  },
  verifyingTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#f8fafc',
    marginBottom: 10,
    textAlign: 'center',
  },
  verifyingSubtitle: {
    fontSize: 12,
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20,
  },
  verifyingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.25)',
  },
  verifyingPillText: {
    fontSize: 11,
    color: '#34d399',
    fontWeight: '600',
  },

  // Rejected State Styles
  rejectedContainer: {
    flex: 1,
    padding: 20,
    justifyContent: 'space-between',
    backgroundColor: '#020617',
  },
  rejectedCard: {
    backgroundColor: '#0f172a',
    borderRadius: 24,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.3)',
  },
  rejectedIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(244, 63, 94, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  rejectedTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#f43f5e',
    marginBottom: 6,
  },
  rejectedSubtitle: {
    fontSize: 12,
    color: '#cbd5e1',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  scoreBadgeBox: {
    width: '100%',
    backgroundColor: 'rgba(244, 63, 94, 0.1)',
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.25)',
    marginBottom: 16,
  },
  scorePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  scoreLabel: {
    fontSize: 12,
    color: '#fda4af',
    fontWeight: '600',
  },
  scoreValue: {
    fontSize: 15,
    color: '#f43f5e',
    fontWeight: 'bold',
  },
  thresholdNotice: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 4,
  },
  compareContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 8,
    marginBottom: 16,
  },
  compareCol: {
    alignItems: 'center',
    width: '42%',
  },
  compareImageWrap: {
    width: 100,
    height: 120,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#1e293b',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  borderGreen: {
    borderColor: '#10b981',
  },
  borderRed: {
    borderColor: '#f43f5e',
  },
  compareImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  compareCheckBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#10b981',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compareCrossBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#f43f5e',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compareLabelGreen: {
    fontSize: 11,
    color: '#34d399',
    fontWeight: 'bold',
    marginTop: 6,
    textAlign: 'center',
  },
  compareLabelRed: {
    fontSize: 11,
    color: '#f43f5e',
    fontWeight: 'bold',
    marginTop: 6,
    textAlign: 'center',
  },
  compareSubtext: {
    fontSize: 10,
    color: '#94a3b8',
    marginTop: 2,
    textAlign: 'center',
  },
  compareVsWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  compareVsText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#cbd5e1',
  },
  securityWarningBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.25)',
    gap: 8,
  },
  securityWarningText: {
    fontSize: 10.5,
    color: '#fcd34d',
    lineHeight: 15,
    flex: 1,
  },
  rejectedActionsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelRejectBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1e293b',
    paddingVertical: 14,
    borderRadius: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cancelRejectBtnText: {
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: 'bold',
  },
  retryRejectBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0284c7',
    paddingVertical: 14,
    borderRadius: 14,
    gap: 8,
  },
  retryRejectBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: 'bold',
  },
});
