import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
  Animated,
  Alert,
  Dimensions,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import SwipeCard from '../components/SwipeCard';
import ChatDrawer from '../components/ChatDrawer';
import { COLORS, TOPIC_CONFIG, TOPIC_LABELS, ALL_TOPICS, LOW_CARD_THRESHOLD } from '../constants';
import { generateCards, buildProfile } from '../api';

const { height: SCREEN_HEIGHT, width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_STACK_HEIGHT = 480;

// ─── Toast ────────────────────────────────────────────────────────────────────

function Toast({ message, visible, color }) {
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true }),
        Animated.delay(1600),
        Animated.timing(opacity, { toValue: 0, duration: 300, useNativeDriver: true }),
      ]).start();
    }
  }, [visible, message]);

  return (
    <Animated.View style={[styles.toast, { opacity, borderColor: color + '88', backgroundColor: color + '18' }]}>
      <Text style={[styles.toastText, { color }]}>{message}</Text>
    </Animated.View>
  );
}

// ─── Topic Filter Bar ─────────────────────────────────────────────────────────

function TopicFilterBar({ selected, onToggle, profile }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.filterContent}
      style={styles.filterBar}
    >
      {ALL_TOPICS.map((topic) => {
        const config = TOPIC_CONFIG[topic];
        const isSelected = selected.includes(topic);
        const isPreferred = profile?.preferred?.includes(topic);
        return (
          <TouchableOpacity
            key={topic}
            style={[
              styles.filterChip,
              isSelected
                ? { backgroundColor: config.accent + '22', borderColor: config.accent }
                : { borderColor: COLORS.border },
            ]}
            onPress={() => onToggle(topic)}
          >
            {isPreferred && <View style={[styles.preferredDot, { backgroundColor: config.accent }]} />}
            <Text
              style={[
                styles.filterChipText,
                { color: isSelected ? config.accent : COLORS.textMuted },
              ]}
            >
              {config.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

// ─── Saved Library Tab ────────────────────────────────────────────────────────

function SavedLibrary({ savedCards, onUnsave }) {
  if (savedCards.length === 0) {
    return (
      <View style={styles.emptyLibrary}>
        <Text style={styles.emptyLibraryIcon}>◎</Text>
        <Text style={styles.emptyLibraryTitle}>No saved cards yet</Text>
        <Text style={styles.emptyLibraryHint}>Swipe right on cards you want to keep</Text>
      </View>
    );
  }
  return (
    <ScrollView style={styles.libraryList} contentContainerStyle={styles.libraryContent}>
      {savedCards.map((card) => {
        const config = TOPIC_CONFIG[card.topic] || TOPIC_CONFIG.technical;
        return (
          <View
            key={card.id}
            style={[styles.libraryCard, { borderLeftColor: config.accent, borderLeftWidth: 3 }]}
          >
            <View style={styles.libraryCardTop}>
              <Text style={[styles.libraryTopic, { color: config.accent }]}>
                {TOPIC_LABELS[card.topic]}
              </Text>
              <TouchableOpacity onPress={() => onUnsave(card.id)}>
                <Text style={styles.unsaveButton}>✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.libraryHeadline}>{card.headline}</Text>
            <Text style={styles.libraryBody} numberOfLines={3}>{card.body}</Text>
            <Text style={styles.librarySource}>{card.source}</Text>
          </View>
        );
      })}
    </ScrollView>
  );
}

// ─── Generate Modal ───────────────────────────────────────────────────────────

function GenerateModal({ visible, onClose, onGenerate, profile, generating }) {
  const [selectedTopics, setSelectedTopics] = useState([]);

  useEffect(() => {
    if (visible && profile?.preferred?.length > 0) {
      setSelectedTopics(profile.preferred.slice(0, 3));
    }
  }, [visible]);

  const toggleTopic = (topic) => {
    setSelectedTopics((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]
    );
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalSheet}>
          <Text style={styles.modalTitle}>Generate New Cards</Text>
          <Text style={styles.modalSubtitle}>
            Choose topics to focus on. Leave all unselected to balance across topics.
          </Text>

          <View style={styles.modalTopics}>
            {ALL_TOPICS.map((topic) => {
              const config = TOPIC_CONFIG[topic];
              const isSelected = selectedTopics.includes(topic);
              const isPreferred = profile?.preferred?.includes(topic);
              return (
                <TouchableOpacity
                  key={topic}
                  style={[
                    styles.modalTopicChip,
                    isSelected
                      ? { backgroundColor: config.accent + '25', borderColor: config.accent }
                      : { borderColor: COLORS.border },
                  ]}
                  onPress={() => toggleTopic(topic)}
                >
                  <Text style={[styles.modalTopicText, { color: isSelected ? config.accent : COLORS.textSecondary }]}>
                    {isPreferred ? '★ ' : ''}{config.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.modalActions}>
            <TouchableOpacity style={styles.modalCancel} onPress={onClose}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modalGenerate, generating && styles.modalGenerateDisabled]}
              onPress={() => onGenerate(selectedTopics)}
              disabled={generating}
            >
              <Text style={styles.modalGenerateText}>
                {generating ? 'Generating...' : 'Generate 4 Cards'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ─── FeedScreen ────────────────────────────────────────────────────────────────

export default function FeedScreen({ onOpenSettings, storage }) {
  const insets = useSafeAreaInsets();
  const { cards, swipeHistory, streak, savedCards, recordSwipe, addCards, unsaveCard } = storage;

  const [activeTab, setActiveTab] = useState('feed'); // 'feed' | 'saved'
  const [topicFilter, setTopicFilter] = useState([]); // empty = all topics shown
  const [chatVisible, setChatVisible] = useState(false);
  const [activeCard, setActiveCard] = useState(null);
  const [generateModalVisible, setGenerateModalVisible] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [toast, setToast] = useState({ message: '', visible: false, color: COLORS.saved, key: 0 });

  const profile = buildProfile(swipeHistory);

  // ─── Filtered cards for display ───────────────────────────────────────────

  const displayCards = topicFilter.length > 0
    ? cards.filter((c) => topicFilter.includes(c.topic))
    : cards;

  // ─── Auto-refill when low ─────────────────────────────────────────────────

  const autoRefillRef = useRef(false);
  useEffect(() => {
    if (displayCards.length <= LOW_CARD_THRESHOLD && !generating && !autoRefillRef.current) {
      autoRefillRef.current = true;
      handleGenerate(topicFilter, /* silent */ true);
    } else if (displayCards.length > LOW_CARD_THRESHOLD) {
      autoRefillRef.current = false;
    }
  }, [displayCards.length]);

  // ─── Swipe handler ────────────────────────────────────────────────────────

  const handleSwipe = useCallback(
    (card, direction) => {
      recordSwipe(card, direction);
      if (direction === 'right') {
        showToast('Saved!', COLORS.saved);
      }
    },
    [recordSwipe]
  );

  // ─── Toast ────────────────────────────────────────────────────────────────

  const showToast = (message, color = COLORS.saved) => {
    setToast((prev) => ({ message, visible: true, color, key: prev.key + 1 }));
  };

  // ─── Topic filter toggle ──────────────────────────────────────────────────

  const toggleTopicFilter = (topic) => {
    setTopicFilter((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]
    );
  };

  // ─── Generate handler ─────────────────────────────────────────────────────

  const handleGenerate = useCallback(
    async (selectedTopics = [], silent = false) => {
      if (generating) return;
      setGenerating(true);
      if (!silent) setGenerateModalVisible(false);

      const existingHeadlines = cards.map((c) => c.headline);

      const newCards = await generateCards({
        swipeHistory,
        selectedTopics,
        existingHeadlines,
      });

      if (newCards) {
        addCards(newCards);
        if (!silent) showToast(`${newCards.length} new cards added!`, COLORS.technical);
      }
      setGenerating(false);
    },
    [generating, cards, swipeHistory, addCards]
  );

  // ─── Open chat for top card ───────────────────────────────────────────────

  const handleAsk = useCallback(() => {
    if (displayCards.length > 0) {
      setActiveCard(displayCards[0]);
      setChatVisible(true);
    }
  }, [displayCards]);

  // ─── Render card stack ────────────────────────────────────────────────────

  const renderCardStack = () => {
    if (displayCards.length === 0) {
      return (
        <View style={styles.emptyDeck}>
          <Text style={styles.emptyDeckIcon}>⊙</Text>
          <Text style={styles.emptyDeckTitle}>You're all caught up</Text>
          <Text style={styles.emptyDeckHint}>
            {generating ? 'Generating new cards...' : 'Tap Generate to load more AI insights'}
          </Text>
          {!generating && (
            <TouchableOpacity
              style={styles.emptyDeckButton}
              onPress={() => setGenerateModalVisible(true)}
            >
              <Text style={styles.emptyDeckButtonText}>Generate Cards</Text>
            </TouchableOpacity>
          )}
        </View>
      );
    }

    // Show top 3 cards as a stack
    const stackCards = displayCards.slice(0, 3);
    return (
      <View style={styles.cardStack}>
        {stackCards
          .slice()
          .reverse()
          .map((card, reversedIdx) => {
            const stackIndex = stackCards.length - 1 - reversedIdx;
            const isTop = stackIndex === 0;
            return (
              <SwipeCard
                key={card.id}
                card={card}
                isTop={isTop}
                stackIndex={stackIndex}
                onSwipe={handleSwipe}
                onAsk={isTop ? handleAsk : undefined}
              />
            );
          })}
      </View>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.logo}>PULSE</Text>
          <View style={styles.streakBadge}>
            <Text style={styles.streakFire}>🔥</Text>
            <Text style={styles.streakCount}>{streak.count}</Text>
          </View>
        </View>
        <TouchableOpacity style={styles.settingsButton} onPress={onOpenSettings}>
          <Text style={styles.settingsIcon}>⚙</Text>
        </TouchableOpacity>
      </View>

      {/* Tab bar */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'feed' && styles.tabActive]}
          onPress={() => setActiveTab('feed')}
        >
          <Text style={[styles.tabText, activeTab === 'feed' && styles.tabTextActive]}>Feed</Text>
          {activeTab === 'feed' && <View style={styles.tabIndicator} />}
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'saved' && styles.tabActive]}
          onPress={() => setActiveTab('saved')}
        >
          <Text style={[styles.tabText, activeTab === 'saved' && styles.tabTextActive]}>
            Saved {savedCards.length > 0 ? `(${savedCards.length})` : ''}
          </Text>
          {activeTab === 'saved' && <View style={styles.tabIndicator} />}
        </TouchableOpacity>
      </View>

      {activeTab === 'feed' ? (
        <>
          {/* Topic filter */}
          <TopicFilterBar
            selected={topicFilter}
            onToggle={toggleTopicFilter}
            profile={profile}
          />

          {/* Card stack area */}
          <View style={styles.stackArea}>
            {renderCardStack()}

            {/* Card count indicator */}
            {displayCards.length > 0 && (
              <Text style={styles.cardCount}>{displayCards.length} cards remaining</Text>
            )}
          </View>

          {/* Bottom action bar */}
          <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 8 }]}>
            <TouchableOpacity
              style={styles.bottomBarButton}
              onPress={() => setGenerateModalVisible(true)}
              disabled={generating}
            >
              <LinearGradient
                colors={['#00d4ff22', '#00d4ff08']}
                style={styles.bottomBarGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                <Text style={[styles.bottomBarIcon, { color: COLORS.technical }]}>⊕</Text>
                <Text style={[styles.bottomBarText, { color: COLORS.technical }]}>
                  {generating ? 'Generating...' : 'Generate'}
                </Text>
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.bottomBarButton}
              onPress={handleAsk}
              disabled={displayCards.length === 0}
            >
              <LinearGradient
                colors={['#c084fc22', '#c084fc08']}
                style={styles.bottomBarGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                <Text style={[styles.bottomBarIcon, { color: COLORS.business }]}>◈</Text>
                <Text style={[styles.bottomBarText, { color: COLORS.business }]}>Ask AI</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </>
      ) : (
        <SavedLibrary savedCards={savedCards} onUnsave={unsaveCard} />
      )}

      {/* Toast */}
      <Toast key={toast.key} message={toast.message} visible={toast.visible} color={toast.color} />

      {/* Generate Modal */}
      <GenerateModal
        visible={generateModalVisible}
        onClose={() => setGenerateModalVisible(false)}
        onGenerate={handleGenerate}
        profile={profile}
        generating={generating}
      />

      {/* Chat Drawer */}
      {chatVisible && (
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <ChatDrawer
            card={activeCard}
            swipeHistory={swipeHistory}
            visible={chatVisible}
            onClose={() => setChatVisible(false)}
          />
        </View>
      )}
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
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logo: {
    fontSize: 22,
    fontFamily: 'PlayfairDisplay_700Bold',
    color: COLORS.textPrimary,
    letterSpacing: 4,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ff6b3520',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    gap: 3,
  },
  streakFire: {
    fontSize: 12,
  },
  streakCount: {
    fontSize: 12,
    color: COLORS.enterprise,
    fontFamily: 'SpaceMono_400Regular',
    fontWeight: 'bold',
  },
  settingsButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsIcon: {
    fontSize: 16,
    color: COLORS.textSecondary,
  },
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  tab: {
    paddingVertical: 10,
    paddingRight: 24,
    position: 'relative',
  },
  tabActive: {},
  tabText: {
    fontSize: 14,
    color: COLORS.textMuted,
    fontFamily: 'DMSans_400Regular',
  },
  tabTextActive: {
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 24,
    height: 2,
    backgroundColor: COLORS.textPrimary,
    borderRadius: 1,
  },
  filterBar: {
    maxHeight: 44,
    marginVertical: 10,
  },
  filterContent: {
    paddingHorizontal: 16,
    gap: 8,
    alignItems: 'center',
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 5,
  },
  preferredDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  filterChipText: {
    fontSize: 11,
    fontFamily: 'SpaceMono_400Regular',
    letterSpacing: 0.3,
  },
  stackArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardStack: {
    width: '100%',
    height: CARD_STACK_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardCount: {
    position: 'absolute',
    bottom: -20,
    fontSize: 11,
    color: COLORS.textMuted,
    fontFamily: 'SpaceMono_400Regular',
  },
  emptyDeck: {
    alignItems: 'center',
    paddingHorizontal: 32,
    gap: 12,
  },
  emptyDeckIcon: {
    fontSize: 48,
    color: COLORS.textMuted,
  },
  emptyDeckTitle: {
    fontSize: 20,
    color: COLORS.textPrimary,
    fontFamily: 'PlayfairDisplay_700Bold',
  },
  emptyDeckHint: {
    fontSize: 14,
    color: COLORS.textMuted,
    fontFamily: 'DMSans_400Regular',
    textAlign: 'center',
    lineHeight: 22,
  },
  emptyDeckButton: {
    marginTop: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: COLORS.technical + '20',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.technical + '44',
  },
  emptyDeckButtonText: {
    color: COLORS.technical,
    fontFamily: 'SpaceMono_400Regular',
    fontSize: 13,
  },
  bottomBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  bottomBarButton: {
    flex: 1,
    borderRadius: 14,
    overflow: 'hidden',
  },
  bottomBarGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  bottomBarIcon: {
    fontSize: 18,
  },
  bottomBarText: {
    fontSize: 14,
    fontFamily: 'SpaceMono_400Regular',
    letterSpacing: 0.5,
  },
  toast: {
    position: 'absolute',
    top: 100,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    zIndex: 100,
  },
  toastText: {
    fontSize: 13,
    fontFamily: 'SpaceMono_400Regular',
    letterSpacing: 0.5,
  },
  // Saved Library
  emptyLibrary: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 32,
  },
  emptyLibraryIcon: {
    fontSize: 48,
    color: COLORS.textMuted,
  },
  emptyLibraryTitle: {
    fontSize: 20,
    color: COLORS.textPrimary,
    fontFamily: 'PlayfairDisplay_700Bold',
  },
  emptyLibraryHint: {
    fontSize: 14,
    color: COLORS.textMuted,
    fontFamily: 'DMSans_400Regular',
    textAlign: 'center',
  },
  libraryList: {
    flex: 1,
  },
  libraryContent: {
    padding: 16,
    gap: 12,
  },
  libraryCard: {
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  libraryCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  libraryTopic: {
    fontSize: 10,
    fontFamily: 'SpaceMono_400Regular',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  unsaveButton: {
    fontSize: 14,
    color: COLORS.textMuted,
    padding: 4,
  },
  libraryHeadline: {
    fontSize: 16,
    color: COLORS.textPrimary,
    fontFamily: 'PlayfairDisplay_700Bold',
    lineHeight: 22,
    marginBottom: 8,
  },
  libraryBody: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontFamily: 'DMSans_400Regular',
    lineHeight: 20,
    marginBottom: 8,
  },
  librarySource: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontFamily: 'SpaceMono_400Regular',
  },
  // Generate modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#0f0f1e',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  modalTitle: {
    fontSize: 20,
    color: COLORS.textPrimary,
    fontFamily: 'PlayfairDisplay_700Bold',
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: 13,
    color: COLORS.textMuted,
    fontFamily: 'DMSans_400Regular',
    marginBottom: 20,
    lineHeight: 20,
  },
  modalTopics: {
    gap: 10,
    marginBottom: 24,
  },
  modalTopicChip: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  modalTopicText: {
    fontSize: 14,
    fontFamily: 'DMSans_400Regular',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    paddingBottom: 8,
  },
  modalCancel: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modalCancelText: {
    color: COLORS.textSecondary,
    fontFamily: 'DMSans_400Regular',
    fontSize: 15,
  },
  modalGenerate: {
    flex: 2,
    paddingVertical: 14,
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: COLORS.technical + '22',
    borderWidth: 1,
    borderColor: COLORS.technical,
  },
  modalGenerateDisabled: {
    opacity: 0.5,
  },
  modalGenerateText: {
    color: COLORS.technical,
    fontFamily: 'SpaceMono_400Regular',
    fontSize: 14,
    letterSpacing: 0.3,
  },
});
