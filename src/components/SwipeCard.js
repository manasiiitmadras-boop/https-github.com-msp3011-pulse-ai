import React, { useRef, useCallback } from 'react';
import {
  View,
  Text,
  PanResponder,
  Animated,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { COLORS, TOPIC_CONFIG, TOPIC_LABELS, SWIPE_THRESHOLD, SWIPE_OUT_DISTANCE } from '../constants';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = SCREEN_WIDTH - 32;
const ROTATION_FACTOR = 15;

export default function SwipeCard({ card, onSwipe, onAsk, isTop, stackIndex = 0 }) {
  const pan = useRef(new Animated.ValueXY()).current;
  const gestureActive = useRef(false);
  const hapticFired = useRef(false);

  const topic = TOPIC_CONFIG[card.topic] || TOPIC_CONFIG.technical;

  // ─── Derived Animations ────────────────────────────────────────────────────

  const rotate = pan.x.interpolate({
    inputRange: [-SCREEN_WIDTH / 2, 0, SCREEN_WIDTH / 2],
    outputRange: [`-${ROTATION_FACTOR}deg`, '0deg', `${ROTATION_FACTOR}deg`],
    extrapolate: 'clamp',
  });

  const savedOpacity = pan.x.interpolate({
    inputRange: [0, SWIPE_THRESHOLD / 2],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  const skipOpacity = pan.x.interpolate({
    inputRange: [-SWIPE_THRESHOLD / 2, 0],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  const cardScale = pan.x.interpolate({
    inputRange: [-SWIPE_THRESHOLD, 0, SWIPE_THRESHOLD],
    outputRange: [0.96, 1, 0.96],
    extrapolate: 'clamp',
  });

  // ─── PanResponder ─────────────────────────────────────────────────────────

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => isTop,
      onMoveShouldSetPanResponder: (_, gestureState) =>
        isTop && Math.abs(gestureState.dx) > 8,

      onPanResponderGrant: () => {
        gestureActive.current = true;
        hapticFired.current = false;
        pan.setOffset({ x: pan.x._value, y: pan.y._value });
      },

      onPanResponderMove: (_, gestureState) => {
        pan.setValue({ x: gestureState.dx, y: gestureState.dy * 0.3 });

        // Haptic at threshold crossing
        if (!hapticFired.current && Math.abs(gestureState.dx) >= SWIPE_THRESHOLD) {
          hapticFired.current = true;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        }
      },

      onPanResponderRelease: (_, gestureState) => {
        gestureActive.current = false;
        pan.flattenOffset();

        const direction = gestureState.dx > 0 ? 'right' : 'left';

        if (Math.abs(gestureState.dx) >= SWIPE_THRESHOLD) {
          // Fly card off screen
          Animated.spring(pan, {
            toValue: {
              x: direction === 'right' ? SWIPE_OUT_DISTANCE : -SWIPE_OUT_DISTANCE,
              y: gestureState.dy,
            },
            useNativeDriver: false,
            tension: 60,
            friction: 8,
          }).start(() => {
            Haptics.notificationAsync(
              direction === 'right'
                ? Haptics.NotificationFeedbackType.Success
                : Haptics.NotificationFeedbackType.Warning
            );
            onSwipe(card, direction);
          });
        } else {
          // Snap back
          Animated.spring(pan, {
            toValue: { x: 0, y: 0 },
            useNativeDriver: false,
            tension: 80,
            friction: 10,
          }).start();
        }
      },

      onPanResponderTerminate: () => {
        gestureActive.current = false;
        pan.flattenOffset();
        Animated.spring(pan, {
          toValue: { x: 0, y: 0 },
          useNativeDriver: false,
        }).start();
      },
    })
  ).current;

  // ─── Stack visual offset ───────────────────────────────────────────────────

  const stackScale = isTop ? 1 : Math.max(0.9, 1 - stackIndex * 0.04);
  const stackTranslateY = isTop ? 0 : stackIndex * -10;

  return (
    <Animated.View
      style={[
        styles.cardContainer,
        {
          transform: isTop
            ? [
                { translateX: pan.x },
                { translateY: pan.y },
                { rotate },
                { scale: cardScale },
              ]
            : [
                { scale: stackScale },
                { translateY: stackTranslateY },
              ],
          zIndex: isTop ? 10 : 10 - stackIndex,
        },
      ]}
      {...(isTop ? panResponder.panHandlers : {})}
    >
      {/* Card surface */}
      <View style={[styles.card, { borderColor: topic.accent + '44' }]}>
        {/* Gradient background */}
        <LinearGradient
          colors={[topic.bgDark, topic.gradientStart, topic.gradientEnd, topic.bgDark]}
          locations={[0, 0.3, 0.7, 1]}
          style={StyleSheet.absoluteFill}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
        />

        {/* Glow overlay */}
        <View style={[styles.glow, { backgroundColor: topic.glowColor }]} />

        {/* SAVED label */}
        {isTop && (
          <Animated.View style={[styles.swipeLabel, styles.savedLabel, { opacity: savedOpacity }]}>
            <Text style={[styles.swipeLabelText, { color: COLORS.saved }]}>SAVED</Text>
          </Animated.View>
        )}

        {/* SKIP label */}
        {isTop && (
          <Animated.View style={[styles.swipeLabel, styles.skipLabel, { opacity: skipOpacity }]}>
            <Text style={[styles.swipeLabelText, { color: COLORS.skip }]}>SKIP</Text>
          </Animated.View>
        )}

        {/* Card content */}
        <View style={styles.content}>
          {/* Topic tag */}
          <View style={[styles.topicTag, { borderColor: topic.accent + '66', backgroundColor: topic.accent + '18' }]}>
            <Text style={[styles.topicTagText, { color: topic.accent }]}>
              {TOPIC_LABELS[card.topic] || card.topic}
            </Text>
          </View>

          {/* Headline */}
          <Text style={styles.headline}>{card.headline}</Text>

          {/* Body */}
          <Text style={styles.body}>{card.body}</Text>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <View style={styles.footerLeft}>
            <Text style={styles.sourceIcon}>◉</Text>
            <Text style={styles.source}>{card.source}</Text>
          </View>
          {isTop && onAsk && (
            <TouchableOpacity style={[styles.askButton, { borderColor: topic.accent + '88' }]} onPress={onAsk}>
              <Text style={[styles.askButtonText, { color: topic.accent }]}>ASK AI ›</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Swipe hint on top card */}
        {isTop && (
          <View style={styles.swipeHint}>
            <Text style={styles.swipeHintText}>← skip · save →</Text>
          </View>
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    position: 'absolute',
    width: CARD_WIDTH,
    alignSelf: 'center',
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
    backgroundColor: '#0a0a14',
    minHeight: 420,
  },
  glow: {
    position: 'absolute',
    top: -40,
    left: -40,
    right: -40,
    height: 200,
    borderRadius: 100,
  },
  content: {
    padding: 24,
    paddingTop: 28,
    flex: 1,
  },
  topicTag: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 16,
  },
  topicTagText: {
    fontSize: 10,
    letterSpacing: 1.2,
    fontFamily: 'SpaceMono_400Regular',
    textTransform: 'uppercase',
  },
  headline: {
    fontSize: 22,
    lineHeight: 30,
    color: COLORS.textPrimary,
    fontFamily: 'PlayfairDisplay_700Bold',
    marginBottom: 16,
  },
  body: {
    fontSize: 15,
    lineHeight: 24,
    color: COLORS.textSecondary,
    fontFamily: 'DMSans_400Regular',
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingBottom: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sourceIcon: {
    color: COLORS.textMuted,
    fontSize: 10,
  },
  source: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontFamily: 'SpaceMono_400Regular',
  },
  askButton: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  askButtonText: {
    fontSize: 11,
    fontFamily: 'SpaceMono_400Regular',
    letterSpacing: 0.5,
  },
  swipeLabel: {
    position: 'absolute',
    top: 24,
    zIndex: 10,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderWidth: 2,
    borderRadius: 8,
  },
  savedLabel: {
    right: 20,
    borderColor: COLORS.saved,
    transform: [{ rotate: '12deg' }],
  },
  skipLabel: {
    left: 20,
    borderColor: COLORS.skip,
    transform: [{ rotate: '-12deg' }],
  },
  swipeLabelText: {
    fontSize: 18,
    fontFamily: 'SpaceMono_400Regular',
    fontWeight: 'bold',
    letterSpacing: 2,
  },
  swipeHint: {
    alignItems: 'center',
    paddingBottom: 10,
  },
  swipeHintText: {
    fontSize: 10,
    color: COLORS.textMuted,
    fontFamily: 'SpaceMono_400Regular',
    letterSpacing: 0.8,
  },
});
