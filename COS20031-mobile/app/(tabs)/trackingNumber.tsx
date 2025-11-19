import { IconSymbol } from '@/components/ui/icon-symbol';
import { useAuth } from '@/contexts/AuthContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000';

export default function TrackingNumberScreen() {
  const router = useRouter();
  const { number } = useLocalSearchParams();
  const { token } = useAuth();

  const [trackingNumber, setTrackingNumber] = useState(number?.toString() || '');
  const [weight, setWeight] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [warehouseId, setWarehouseId] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    loadWarehouse();
  }, []);

  useFocusEffect(
    useCallback(() => {
      // Check if there's a captured photo
      // @ts-ignore
      if (global.lastCapturedPhoto) {
        // @ts-ignore
        const photoUri = global.lastCapturedPhoto;
        // @ts-ignore
        global.lastCapturedPhoto = null;

        setPhotoUri(photoUri);
        // Upload photo immediately
        uploadPhoto(photoUri);
      }
    }, [trackingNumber, warehouseId, token])
  );

  const loadWarehouse = async () => {
    try {
      const stored = await AsyncStorage.getItem('selected_warehouse');
      if (stored) {
        setWarehouseId(stored);
      }
    } catch (error) {
      console.error('Error loading warehouse:', error);
    }
  };

  const uploadPhoto = useCallback(async (uri: string) => {
    if (!trackingNumber.trim() || !warehouseId.trim()) {
      Alert.alert('Error', 'Tracking number and warehouse are required');
      return;
    }

    setIsUploading(true);
    try {
      // Create FormData
      const formData = new FormData();

      // Get file info from URI
      const filename = uri.split('/').pop() || 'photo.jpg';
      const match = /\.(\w+)$/.exec(filename);
      const type = match ? `image/${match[1]}` : 'image/jpeg';

      // @ts-ignore
      formData.append('file', {
        uri,
        name: filename,
        type,
      });
      formData.append('trackingNumber', trackingNumber);
      formData.append('warehouseId', warehouseId);

      const response = await fetch(`${API_BASE_URL}/api/trackingItems/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        body: formData,
      });

      const data = await response.json();

      if (response.ok) {
        setUploadedFileName(data.fileName);
        Alert.alert('Success', 'Photo uploaded successfully');
      } else {
        Alert.alert('Error', data.message || 'Failed to upload photo');
        setPhotoUri(null);
      }
    } catch (error) {
      console.error('Error uploading photo:', error);
      Alert.alert('Error', 'Cannot connect to server');
      setPhotoUri(null);
    } finally {
      setIsUploading(false);
    }
  }, [trackingNumber, warehouseId, token]);

  const handleCameraPress = () => {
    if (!trackingNumber.trim()) {
      Alert.alert('Error', 'Please enter tracking number first');
      return;
    }
    router.push('/camera');
  };

  const handleCreate = async () => {
    if (!trackingNumber.trim()) {
      Alert.alert('Error', 'Tracking number is required');
      return;
    }

    if (!weight.trim()) {
      Alert.alert('Error', 'Weight is required');
      return;
    }

    if (!warehouseId.trim()) {
      Alert.alert('Error', 'Warehouse is required');
      return;
    }

    // Validate tracking number format
    if (!/^\d{1,12}$/.test(trackingNumber)) {
      Alert.alert('Error', 'Tracking number must be numeric and contain maximum 12 digits');
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/trackingItems/receivedAtWarehouse`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          trackingNumber,
          weight,
          warehouseId,
          file: uploadedFileName || null,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        Alert.alert('Success', 'Tracking item created successfully', [
          {
            text: 'OK',
            onPress: () => router.push('/(tabs)'),
          },
        ]);
      } else {
        Alert.alert('Error', data.message || 'Failed to create tracking item');
      }
    } catch (error) {
      console.error('Error creating tracking item:', error);
      Alert.alert('Error', 'Cannot connect to server');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <Text style={styles.title}>Create Tracking Item</Text>
            <Text style={styles.subtitle}>Fill in the details below</Text>
          </View>

          <View style={styles.form}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                Tracking Number <Text style={styles.required}>*</Text>
              </Text>
              <TextInput
                style={[styles.input, photoUri && styles.disabledInput]}
                placeholder="Enter tracking number"
                placeholderTextColor="#999"
                value={trackingNumber}
                onChangeText={setTrackingNumber}
                keyboardType="numeric"
                maxLength={12}
                editable={!photoUri}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                Weight <Text style={styles.required}>*</Text>
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Enter weight"
                placeholderTextColor="#999"
                value={weight}
                onChangeText={setWeight}
                keyboardType="decimal-pad"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                Warehouse <Text style={styles.required}>*</Text>
              </Text>
              <TextInput
                style={[styles.input, styles.disabledInput]}
                placeholder="Warehouse ID"
                placeholderTextColor="#999"
                value={warehouseId}
                editable={false}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Photo</Text>
              <TouchableOpacity
                style={styles.cameraButton}
                onPress={handleCameraPress}
                disabled={isUploading}
              >
                {isUploading ? (
                  <ActivityIndicator color="#007AFF" />
                ) : photoUri ? (
                  <Image source={{ uri: photoUri }} style={styles.photoPreview} />
                ) : (
                  <View style={styles.cameraIconContainer}>
                    <IconSymbol name="camera" size={40} color="#007AFF" />
                    <Text style={styles.cameraText}>Take Photo</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={[styles.createButton, isLoading && styles.buttonDisabled]}
              onPress={handleCreate}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.createButtonText}>Create</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => router.back()}
              disabled={isLoading}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  keyboardView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    marginBottom: 30,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
  },
  form: {
    gap: 20,
  },
  inputGroup: {
    gap: 8,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  required: {
    color: '#FF3B30',
  },
  input: {
    backgroundColor: '#fff',
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: 8,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  disabledInput: {
    backgroundColor: '#f0f0f0',
    color: '#666',
  },
  cameraButton: {
    backgroundColor: '#f5f5f5',
    borderWidth: 2,
    borderColor: '#007AFF',
    borderStyle: 'dashed',
    borderRadius: 8,
    height: 150,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  cameraIconContainer: {
    alignItems: 'center',
  },
  cameraIcon: {
    fontSize: 40,
    marginBottom: 8,
  },
  cameraText: {
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '600',
  },
  photoPreview: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  buttonContainer: {
    marginTop: 30,
    gap: 12,
  },
  createButton: {
    backgroundColor: '#007AFF',
    paddingVertical: 15,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  createButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  cancelButton: {
    backgroundColor: '#fff',
    paddingVertical: 15,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  cancelButtonText: {
    color: '#666',
    fontSize: 18,
    fontWeight: '600',
  },
});
