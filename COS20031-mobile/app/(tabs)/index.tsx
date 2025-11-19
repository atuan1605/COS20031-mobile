import { useAuth } from '@/contexts/AuthContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAudioPlayer } from 'expo-audio';
import { Camera, CameraView } from 'expo-camera';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000';

export default function ScanScreen() {
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [scanned, setScanned] = useState(false);
  const [scannedData, setScannedData] = useState<{ type: string; data: string } | null>(null);
  const [showWarehouseModal, setShowWarehouseModal] = useState(false);
  const [warehouses, setWarehouses] = useState<string[]>([]);
  const [selectedWarehouse, setSelectedWarehouse] = useState<string | null>(null);
  const [isLoadingWarehouses, setIsLoadingWarehouses] = useState(false);
  const router = useRouter();
  const { logout, token } = useAuth();
  const player = useAudioPlayer('https://www.soundjay.com/buttons/sounds/beep-07a.mp3');

  useEffect(() => {
    const getCameraPermissions = async () => {
      const { status } = await Camera.requestCameraPermissionsAsync();
      setHasPermission(status === 'granted');
    };

    getCameraPermissions();
    loadStoredWarehouse();
  }, []);

  const loadStoredWarehouse = async () => {
    try {
      const stored = await AsyncStorage.getItem('selected_warehouse');
      if (stored) {
        setSelectedWarehouse(stored);
      }
    } catch (error) {
      console.error('Error loading warehouse:', error);
    }
  };

  const fetchWarehouses = async () => {
    setIsLoadingWarehouses(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/warehouses`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      const data = await response.json();
      setWarehouses(data);
    } catch (error) {
      console.error('Error fetching warehouses:', error);
    } finally {
      setIsLoadingWarehouses(false);
    }
  };

  const handleBarcodeScanned = ({ type, data }: { type: string; data: string }) => {
    setScanned(true);
    setScannedData({ type, data });
    console.log(`Bar code with type ${type} and data ${data} has been scanned!`);

    // Play beep sound
    try {
      player.play();
    } catch (error) {
      console.log('Error playing sound:', error);
    }
  };

  const handleSuggestionPress = async () => {
    if (!scannedData) return;

    // Check if warehouse is already selected
    if (selectedWarehouse) {
      router.push(`/(tabs)/trackingNumber?number=${scannedData.data}` as any);
    } else {
      // Show warehouse selection modal
      await fetchWarehouses();
      setShowWarehouseModal(true);
    }
  };

  const handleWarehouseSelect = async (warehouseId: string) => {
    try {
      await AsyncStorage.setItem('selected_warehouse', warehouseId);
      setSelectedWarehouse(warehouseId);
      setShowWarehouseModal(false);

      if (scannedData) {
        router.push(`/(tabs)/trackingNumber?number=${scannedData.data}` as any);
      }
    } catch (error) {
      console.error('Error saving warehouse:', error);
    }
  };

  const handleScanAgain = () => {
    setScanned(false);
    setScannedData(null);
  };

  if (hasPermission === null) {
    return (
      <SafeAreaView style={styles.container}>
        <Text>Requesting for camera permission</Text>
      </SafeAreaView>
    );
  }

  if (hasPermission === false) {
    return (
      <SafeAreaView style={styles.container}>
        <Text>No access to camera</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Scan Barcode</Text>
        <Text style={styles.subtitle}>Point camera at barcode to scan</Text>

        <TouchableOpacity
          style={styles.logoutButton}
          onPress={async () => {
            await AsyncStorage.removeItem('selected_warehouse');
            await logout();
            router.replace('/login');
          }}
        >
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.scannerContainer}>
        <CameraView
          onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
          barcodeScannerSettings={{
            barcodeTypes: ["code128", "code39", "qr"],
          }}
          style={styles.scanner}
        />

        {/* Overlay frame */}
        <View style={styles.overlay}>
          <View style={styles.scanFrame} />
        </View>
      </View>

      {scanned && scannedData && (
        <View style={styles.suggestionContainer}>
          <Text style={styles.suggestionTitle}>Scanned Code:</Text>
          <TouchableOpacity
            style={styles.suggestionButton}
            onPress={handleSuggestionPress}
          >
            <Text style={styles.suggestionText}>{scannedData.data}</Text>
            <Text style={styles.suggestionSubText}>Tap to create tracking</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.scanAgainButton}
            onPress={handleScanAgain}
          >
            <Text style={styles.scanAgainText}>Scan Again</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Warehouse Selection Modal */}
      <Modal
        visible={showWarehouseModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowWarehouseModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Warehouse</Text>

            {isLoadingWarehouses ? (
              <ActivityIndicator size="large" color="#007AFF" style={styles.modalLoader} />
            ) : (
              <View style={styles.warehouseList}>
                {warehouses.map((warehouseId) => (
                  <TouchableOpacity
                    key={warehouseId}
                    style={styles.warehouseItem}
                    onPress={() => handleWarehouseSelect(warehouseId)}
                  >
                    <Text style={styles.warehouseText}>{warehouseId}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <TouchableOpacity
              style={styles.modalCancelButton}
              onPress={() => setShowWarehouseModal(false)}
            >
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {!scanned && (
        <TouchableOpacity
          style={styles.testButton}
          onPress={() => {
            const testNumber = '123456789';
            setScanned(true);
            setScannedData({ type: 'test', data: testNumber });
          }}
        >
          <Text style={styles.testButtonText}>Test with sample number</Text>
        </TouchableOpacity>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    padding: 20,
    alignItems: 'center',
    position: 'relative',
  },
  logoutButton: {
    position: 'absolute',
    top: 20,
    right: 20,
    backgroundColor: '#FF3B30',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 6,
  },
  logoutText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#ccc',
  },
  scannerContainer: {
    flex: 1,
    position: 'relative',
  },
  scanner: {
    flex: 1,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanFrame: {
    width: 250,
    height: 250,
    borderWidth: 2,
    borderColor: '#00ff00',
    backgroundColor: 'transparent',
  },
  suggestionContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    margin: 20,
    borderRadius: 12,
    padding: 20,
  },
  suggestionTitle: {
    color: '#fff',
    fontSize: 16,
    marginBottom: 15,
    textAlign: 'center',
  },
  suggestionButton: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 8,
    marginBottom: 15,
    alignItems: 'center',
  },
  suggestionText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  suggestionSubText: {
    color: '#ccc',
    fontSize: 14,
  },
  scanAgainButton: {
    backgroundColor: '#FF3B30',
    margin: 0,
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
  },
  scanAgainText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  testButton: {
    backgroundColor: '#FF9500',
    margin: 20,
    marginTop: 0,
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
  },
  testButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    width: '80%',
    maxHeight: '70%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 20,
    textAlign: 'center',
  },
  modalLoader: {
    marginVertical: 30,
  },
  warehouseList: {
    maxHeight: 300,
  },
  warehouseItem: {
    backgroundColor: '#f5f5f5',
    padding: 15,
    borderRadius: 8,
    marginBottom: 10,
  },
  warehouseText: {
    fontSize: 16,
    color: '#333',
    textAlign: 'center',
  },
  modalCancelButton: {
    backgroundColor: '#FF3B30',
    padding: 15,
    borderRadius: 8,
    marginTop: 15,
  },
  modalCancelText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
});
