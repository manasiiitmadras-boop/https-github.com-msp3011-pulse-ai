import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, TOPIC_CONFIG, TOPIC_LABELS, ANTHROPIC_MODEL } from '../constants';
import { getApiKey, saveApiKey, deleteApiKey, validateKeyFormat, validateApiKey, buildProfile } from '../api';

function InfoRow({ label, value, accent }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={[styles.infoValue, accent ? { color: accent } : {}]}>{value}</Text>
    </View>
  );
}

function Section({ title, children }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionCard}>{children}</View>
    </View>
  );
}

export default function SettingsScreen({ onBack, storage }) {
  const insets = useSafeAreaInsets();
  const { swipeHistory, streak, savedCards, clearAll } = storage;

  const [apiKey, setApiKey] = useState('');
  const [savedKey, setSavedKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [validating, setValidating] = useState(false);
  const [keyStatus, setKeyStatus] = useState(null); // null | 'valid' | 'invalid' | 'format-error'

  // ─── Load saved key ───────────────────────────────────────────────────────

  useEffect(() => {
    (async () => {
      const stored = await getApiKey();
      if (stored) {
        setSavedKey(stored);
        setApiKey(stored);
        setKeyStatus('valid');
      }
    })();
  }, []);

  // ─── Save key ─────────────────────────────────────────────────────────────

  const handleSaveKey = async () => {
    const trimmed = apiKey.trim();
    if (!validateKeyFormat(trimmed)) {
      setKeyStatus('format-error');
      Alert.alert('Invalid Format', 'API keys must start with "sk-ant-". Check your Anthropic console.');
      return;
    }

    setValidating(true);
    setKeyStatus(null);

    const isValid = await validateApiKey(trimmed);

    if (isValid) {
      await saveApiKey(trimmed);
      setSavedKey(trimmed);
      setKeyStatus('valid');
      Alert.alert('Key Saved', 'Your Anthropic API key has been saved securely in the iOS Keychain / Android Keystore.');
    } else {
      setKeyStatus('invalid');
      Alert.alert('Invalid Key', 'The API key was rejected by Anthropic. Please check it and try again.');
    }
    setValidating(false);
  };

  // ─── Remove key ───────────────────────────────────────────────────────────

  const handleRemoveKey = () => {
    Alert.alert(
      'Remove API Key',
      'This will remove your key from secure storage. You will need to re-enter it to use AI features.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            await deleteApiKey();
            setApiKey('');
            setSavedKey('');
            setKeyStatus(null);
          },
        },
      ]
    );
  };

  // ─── Clear all data ───────────────────────────────────────────────────────

  const handleClearAll = () => {
    Alert.alert(
      'Clear All Data',
      'This will delete all cards, swipe history, and streak data. Your API key will be kept. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: async () => {
            await clearAll();
            Alert.alert('Cleared', 'All data has been reset. Seed cards loaded.');
          },
        },
      ]
    );
  };

  // ─── Profile stats ────────────────────────────────────────────────────────

  const profile = buildProfile(swipeHistory);
  const totalSaves = swipeHistory.filter((h) => h.direction === 'right').length;
  const totalSkips = swipeHistory.filter((h) => h.direction === 'left').length;

  // ─── Key status display ───────────────────────────────────────────────────

  const keyStatusLabel = () => {
    if (keyStatus === 'valid') return { text: '✓ Connected', color: COLORS.governance };
    if (keyStatus === 'invalid') return { text: '✗ Rejected by API', color: COLORS.skip };
    if (keyStatus === 'format-error') return { text: '✗ Invalid format', color: COLORS.skip };
    return null;
  };
  const statusDisplay = keyStatusLabel();

  const maskedKey = (key) => {
    if (!key || key.length < 12) return key;
    return `${key.slice(0, 10)}${'•'.repeat(Math.min(20, key.length - 14))}${key.slice(-4)}`;
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={onBack}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Settings</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>

        {/* API Key Section */}
        <Section title="API KEY">
          <Text style={styles.keyInfo}>
            Pulse AI uses the Anthropic API for card generation and chat. Your key is stored in{' '}
            <Text style={{ color: COLORS.technical }}>iOS Keychain / Android Keystore</Text> and never
            leaves your device.
          </Text>

          <View style={styles.keyInputRow}>
            <TextInput
              style={styles.keyInput}
              placeholder="sk-ant-..."
              placeholderTextColor={COLORS.textMuted}
              value={showKey ? apiKey : (apiKey && apiKey !== savedKey ? apiKey : maskedKey(apiKey))}
              onChangeText={setApiKey}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry={!showKey}
            />
            <TouchableOpacity style={styles.showButton} onPress={() => setShowKey((v) => !v)}>
              <Text style={styles.showButtonText}>{showKey ? 'Hide' : 'Show'}</Text>
            </TouchableOpacity>
          </View>

          {statusDisplay && (
            <Text style={[styles.keyStatus, { color: statusDisplay.color }]}>{statusDisplay.text}</Text>
          )}

          <View style={styles.keyActions}>
            <TouchableOpacity
              style={[styles.saveKeyButton, validating && styles.buttonDisabled]}
              onPress={handleSaveKey}
              disabled={validating}
            >
              {validating ? (
                <ActivityIndicator size="small" color={COLORS.technical} />
              ) : (
                <Text style={[styles.saveKeyText, { color: COLORS.technical }]}>Save & Validate</Text>
              )}
            </TouchableOpacity>

            {savedKey ? (
              <TouchableOpacity style={styles.removeKeyButton} onPress={handleRemoveKey}>
                <Text style={styles.removeKeyText}>Remove</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={styles.costInfo}>
            <Text style={styles.costTitle}>Estimated Costs (claude-sonnet-4)</Text>
            <InfoRow label="Card generation (4 cards)" value="~$0.002" />
            <InfoRow label="Chat message" value="~$0.001–0.003" />
            <InfoRow label="Model" value={ANTHROPIC_MODEL} />
          </View>
        </Section>

        {/* Stats Section */}
        <Section title="YOUR STATS">
          <InfoRow label="Current streak" value={`${streak.count} day${streak.count !== 1 ? 's' : ''} 🔥`} />
          <InfoRow label="Total swipes" value={swipeHistory.length.toString()} />
          <InfoRow label="Cards saved" value={totalSaves.toString()} accent={COLORS.saved} />
          <InfoRow label="Cards skipped" value={totalSkips.toString()} accent={COLORS.skip} />
          <InfoRow label="Saved library" value={`${savedCards.length} cards`} />
        </Section>

        {/* Topic Profile Section */}
        <Section title="TOPIC PROFILE">
          {profile.topicScores.map(({ topic, score }) => {
            const config = TOPIC_CONFIG[topic];
            const barWidth = Math.min(100, Math.max(0, ((score + 5) / 10) * 100));
            return (
              <View key={topic} style={styles.profileRow}>
                <Text style={[styles.profileTopic, { color: config.accent }]}>
                  {config.label}
                </Text>
                <View style={styles.profileBarBg}>
                  <View
                    style={[
                      styles.profileBarFill,
                      { width: `${barWidth}%`, backgroundColor: config.accent + '88' },
                    ]}
                  />
                </View>
                <Text style={[styles.profileScore, { color: score >= 0 ? config.accent : COLORS.skip }]}>
                  {score > 0 ? `+${score}` : score}
                </Text>
              </View>
            );
          })}
          {profile.totalSwipes === 0 && (
            <Text style={styles.profileEmpty}>Swipe some cards to build your profile</Text>
          )}
        </Section>

        {/* Data Section */}
        <Section title="DATA">
          <TouchableOpacity style={styles.dangerButton} onPress={handleClearAll}>
            <Text style={styles.dangerButtonText}>Clear All Data</Text>
            <Text style={styles.dangerButtonSub}>Resets cards, history, and streak</Text>
          </TouchableOpacity>
        </Section>

        {/* About */}
        <Section title="ABOUT">
          <InfoRow label="App" value="Pulse AI" />
          <InfoRow label="Version" value="1.0.0" />
          <InfoRow label="Built with" value="Expo + Anthropic" />
        </Section>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backButton: {
    width: 70,
  },
  backText: {
    fontSize: 16,
    color: COLORS.technical,
    fontFamily: 'DMSans_400Regular',
  },
  headerTitle: {
    fontSize: 17,
    color: COLORS.textPrimary,
    fontFamily: 'PlayfairDisplay_700Bold',
    letterSpacing: 1,
  },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, gap: 20 },
  section: { gap: 8 },
  sectionTitle: {
    fontSize: 10,
    color: COLORS.textMuted,
    fontFamily: 'SpaceMono_400Regular',
    letterSpacing: 1.5,
    paddingHorizontal: 4,
  },
  sectionCard: {
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  keyInfo: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontFamily: 'DMSans_400Regular',
    lineHeight: 20,
  },
  keyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  keyInput: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: COLORS.textPrimary,
    fontFamily: 'SpaceMono_400Regular',
  },
  showButton: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.border,
  },
  showButtonText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontFamily: 'SpaceMono_400Regular',
  },
  keyStatus: {
    fontSize: 12,
    fontFamily: 'SpaceMono_400Regular',
    letterSpacing: 0.3,
  },
  keyActions: {
    flexDirection: 'row',
    gap: 10,
  },
  saveKeyButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.technical + '66',
    alignItems: 'center',
    backgroundColor: COLORS.technical + '12',
  },
  buttonDisabled: { opacity: 0.5 },
  saveKeyText: {
    fontSize: 13,
    fontFamily: 'SpaceMono_400Regular',
    letterSpacing: 0.3,
  },
  removeKeyButton: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.skip + '55',
    alignItems: 'center',
  },
  removeKeyText: {
    fontSize: 13,
    color: COLORS.skip,
    fontFamily: 'SpaceMono_400Regular',
  },
  costInfo: {
    gap: 8,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  costTitle: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontFamily: 'SpaceMono_400Regular',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  infoLabel: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontFamily: 'DMSans_400Regular',
  },
  infoValue: {
    fontSize: 13,
    color: COLORS.textPrimary,
    fontFamily: 'SpaceMono_400Regular',
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  profileTopic: {
    fontSize: 11,
    fontFamily: 'SpaceMono_400Regular',
    width: 110,
  },
  profileBarBg: {
    flex: 1,
    height: 4,
    backgroundColor: COLORS.border,
    borderRadius: 2,
    overflow: 'hidden',
  },
  profileBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  profileScore: {
    fontSize: 11,
    fontFamily: 'SpaceMono_400Regular',
    width: 28,
    textAlign: 'right',
  },
  profileEmpty: {
    fontSize: 13,
    color: COLORS.textMuted,
    fontFamily: 'DMSans_400Regular',
    textAlign: 'center',
    paddingVertical: 8,
  },
  dangerButton: {
    paddingVertical: 14,
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.skip + '55',
    backgroundColor: COLORS.skip + '10',
    gap: 4,
  },
  dangerButtonText: {
    fontSize: 14,
    color: COLORS.skip,
    fontFamily: 'SpaceMono_400Regular',
    letterSpacing: 0.3,
  },
  dangerButtonSub: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontFamily: 'DMSans_400Regular',
  },
});
