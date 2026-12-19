import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Platform,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { FitnessProvider, useFitness } from './src/context/FitnessContext';
import { AppTabKey } from './src/types';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { AuthScreen } from './src/screens/AuthScreen';
import { OnboardingQuestionnaireScreen } from './src/screens/OnboardingQuestionnaireScreen';
import { DashboardScreen } from './src/screens/DashboardScreen';
import { NutritionScreen } from './src/screens/NutritionScreen';
import { FastingScreen } from './src/screens/FastingScreen';
import { WorkoutsScreen } from './src/screens/WorkoutsScreen';
import { MindfulnessScreen } from './src/screens/MindfulnessScreen';
import { AnalyticsProfileScreen } from './src/screens/AnalyticsProfileScreen';
import { COLORS } from './src/theme/tokens';

const TABS: {
  key: AppTabKey;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    key: 'dashboard',
    label: 'Balance',
    icon: 'speedometer-outline',
    activeIcon: 'speedometer',
  },
  {
    key: 'nutrition',
    label: 'Nutrición',
    icon: 'restaurant-outline',
    activeIcon: 'restaurant',
  },
  {
    key: 'fasting',
    label: 'Ayuno',
    icon: 'timer-outline',
    activeIcon: 'timer',
  },
  {
    key: 'workouts',
    label: 'Entrenar',
    icon: 'barbell-outline',
    activeIcon: 'barbell',
  },
  {
    key: 'mindfulness',
    label: 'Mindfulness',
    icon: 'leaf-outline',
    activeIcon: 'leaf',
  },
  {
    key: 'analytics',
    label: 'Resumen',
    icon: 'stats-chart-outline',
    activeIcon: 'stats-chart',
  },
];

const MainShell: React.FC = () => {
  const { currentAccount, authLoading, onboardingModalOpen } = useFitness();
  const [activeTab, setActiveTab] = useState<AppTabKey>('dashboard');
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setIsKeyboardVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setIsKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  if (authLoading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <StatusBar style="light" />
        <View style={styles.loadingGate}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Iniciando ArgonFit...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!currentAccount) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <StatusBar style="light" />
        <AuthScreen />
      </SafeAreaView>
    );
  }

  if (!currentAccount.onboardingCompleted || onboardingModalOpen) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <StatusBar style="light" />
        <OnboardingQuestionnaireScreen />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="light" />

      <View style={styles.mainContent}>
        <ErrorBoundary>
          {activeTab === 'dashboard' && (
            <DashboardScreen onNavigate={(t) => setActiveTab(t)} />
          )}
          {activeTab === 'nutrition' && (
            <NutritionScreen onNavigate={(t) => setActiveTab(t)} />
          )}
          {activeTab === 'fasting' && <FastingScreen />}
          {activeTab === 'workouts' && <WorkoutsScreen />}
          {activeTab === 'mindfulness' && <MindfulnessScreen />}
          {activeTab === 'analytics' && (
            <AnalyticsProfileScreen onNavigate={(t) => setActiveTab(t)} />
          )}
        </ErrorBoundary>
      </View>

      {!isKeyboardVisible && (
        <View
          style={[
            styles.bottomBar,
            { paddingBottom: Math.max(insets.bottom, 10) },
          ]}
          accessibilityRole="tablist"
        >
          {TABS.map((tab) => {
            const isFocused = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={styles.tabItem}
                onPress={() => setActiveTab(tab.key)}
                activeOpacity={0.8}
                accessibilityRole="tab"
                accessibilityState={{ selected: isFocused }}
                accessibilityLabel={tab.label}
              >
                <View
                  style={[styles.iconPill, isFocused && styles.iconPillActive]}
                >
                  <Ionicons
                    name={isFocused ? tab.activeIcon : tab.icon}
                    size={20}
                    color={isFocused ? COLORS.primary : COLORS.textMuted}
                  />
                </View>
                <Text
                  style={[styles.tabLabel, isFocused && styles.tabLabelActive]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </SafeAreaView>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <FitnessProvider>
          <MainShell />
        </FitnessProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bgPrimary,
    paddingTop: Platform.OS === 'android' ? RNStatusBar.currentHeight || 0 : 0,
  },
  mainContent: {
    flex: 1,
  },
  bottomBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.bgSurface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
  },
  tabItem: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 16,
  },
  iconPillActive: {
    backgroundColor: COLORS.primarySoft,
  },
  tabLabel: {
    color: COLORS.textMuted,
    fontSize: 9.5,
    fontWeight: '600',
    marginTop: 2,
  },
  tabLabelActive: {
    color: COLORS.primary,
    fontWeight: '800',
  },
  loadingGate: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: COLORS.bgPrimary,
  },
  loadingText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
});
