import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Animated,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, TOPIC_CONFIG, TOPIC_LABELS } from '../constants';
import { streamChat } from '../api';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const DRAWER_HEIGHT = SCREEN_HEIGHT * 0.72;

const QUICK_PROMPTS = [
  'Explain this like I\'m 5',
  'What are real-world examples?',
  'What should I read next?',
  'What are the key risks?',
  'How does this impact developers?',
];

function renderMarkdown(text, textColor) {
  // Simple bold parsing: **text** → bold
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <Text key={i} style={{ fontWeight: 'bold', color: textColor || COLORS.textPrimary }}>
          {part.slice(2, -2)}
        </Text>
      );
    }
    return (
      <Text key={i} style={{ color: textColor || COLORS.textPrimary }}>
        {part}
      </Text>
    );
  });
}

function MessageBubble({ message, accentColor }) {
  const isUser = message.role === 'user';
  return (
    <View style={[styles.bubbleRow, isUser ? styles.bubbleRowUser : styles.bubbleRowAssistant]}>
      {!isUser && (
        <View style={[styles.avatarDot, { backgroundColor: accentColor }]} />
      )}
      <View
        style={[
          styles.bubble,
          isUser
            ? [styles.bubbleUser, { backgroundColor: accentColor + '22', borderColor: accentColor + '44' }]
            : styles.bubbleAssistant,
        ]}
      >
        <Text style={styles.bubbleText}>
          {renderMarkdown(message.content, isUser ? accentColor : COLORS.textPrimary)}
        </Text>
        {message.streaming && (
          <Text style={[styles.cursor, { color: accentColor }]}>▌</Text>
        )}
      </View>
    </View>
  );
}

export default function ChatDrawer({ card, swipeHistory, visible, onClose }) {
  const insets = useSafeAreaInsets();
  const slideAnim = useRef(new Animated.Value(DRAWER_HEIGHT)).current;
  const [conversation, setConversation] = useState([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [showQuickPrompts, setShowQuickPrompts] = useState(true);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  const topic = TOPIC_CONFIG[card?.topic] || TOPIC_CONFIG.technical;
  const accentColor = topic.accent;

  // ─── Drawer slide animation ───────────────────────────────────────────────

  useEffect(() => {
    if (visible) {
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: true,
        tension: 65,
        friction: 11,
      }).start();
    } else {
      Animated.spring(slideAnim, {
        toValue: DRAWER_HEIGHT,
        useNativeDriver: true,
        tension: 70,
        friction: 12,
      }).start(() => {
        setConversation([]);
        setShowQuickPrompts(true);
        setInput('');
      });
    }
  }, [visible]);

  // ─── Auto-scroll on new message ───────────────────────────────────────────

  useEffect(() => {
    if (conversation.length > 0) {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    }
  }, [conversation]);

  // ─── Send Message ─────────────────────────────────────────────────────────

  const sendMessage = useCallback(
    async (text) => {
      if (!text.trim() || streaming) return;

      const userMsg = { role: 'user', content: text.trim() };
      setConversation((prev) => [...prev, userMsg]);
      setInput('');
      setShowQuickPrompts(false);
      setStreaming(true);

      // Placeholder for assistant streaming response
      const placeholderId = Date.now();
      setConversation((prev) => [
        ...prev,
        { role: 'assistant', content: '', streaming: true, id: placeholderId },
      ]);

      // Build message array for API (exclude streaming placeholder)
      const historyForApi = [...conversation, userMsg].map(({ role, content }) => ({ role, content }));

      await streamChat({
        card,
        conversation: historyForApi,
        swipeHistory,
        onChunk: (_, fullText) => {
          setConversation((prev) =>
            prev.map((m) =>
              m.id === placeholderId ? { ...m, content: fullText } : m
            )
          );
        },
        onDone: (fullText) => {
          setConversation((prev) =>
            prev.map((m) =>
              m.id === placeholderId
                ? { role: 'assistant', content: fullText, streaming: false }
                : m
            )
          );
          setStreaming(false);
        },
        onError: (errMsg) => {
          setConversation((prev) =>
            prev.map((m) =>
              m.id === placeholderId
                ? { role: 'assistant', content: `Error: ${errMsg}`, streaming: false }
                : m
            )
          );
          setStreaming(false);
        },
      });
    },
    [card, conversation, swipeHistory, streaming]
  );

  if (!visible && slideAnim.__getValue() >= DRAWER_HEIGHT) return null;

  return (
    <>
      {/* Backdrop */}
      <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />

      {/* Drawer */}
      <Animated.View
        style={[
          styles.drawer,
          {
            transform: [{ translateY: slideAnim }],
            paddingBottom: insets.bottom + 8,
            borderTopColor: accentColor + '44',
          },
        ]}
      >
        {/* Handle */}
        <View style={styles.handleArea}>
          <View style={[styles.handle, { backgroundColor: accentColor + '66' }]} />
        </View>

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={[styles.headerDot, { backgroundColor: accentColor }]} />
            <View>
              <Text style={styles.headerTitle}>Ask AI</Text>
              {card && (
                <Text style={[styles.headerSubtitle, { color: accentColor }]} numberOfLines={1}>
                  {card.headline}
                </Text>
              )}
            </View>
          </View>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Text style={styles.closeText}>✕</Text>
          </TouchableOpacity>
        </View>

        {/* Card context chip */}
        {card && conversation.length === 0 && (
          <View style={[styles.contextChip, { borderColor: accentColor + '44', backgroundColor: accentColor + '10' }]}>
            <Text style={[styles.contextLabel, { color: accentColor }]}>
              {TOPIC_LABELS[card.topic] || card.topic}
            </Text>
            <Text style={styles.contextText} numberOfLines={2}>
              {card.headline}
            </Text>
          </View>
        )}

        {/* Messages */}
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={0}
        >
          <ScrollView
            ref={scrollRef}
            style={styles.messages}
            contentContainerStyle={styles.messagesContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {conversation.length === 0 && (
              <Text style={styles.emptyHint}>
                Ask anything about this topic. Your swipe history personalizes every answer.
              </Text>
            )}
            {conversation.map((msg, i) => (
              <MessageBubble key={msg.id || i} message={msg} accentColor={accentColor} />
            ))}
            {streaming && conversation[conversation.length - 1]?.content === '' && (
              <View style={styles.typingRow}>
                <ActivityIndicator size="small" color={accentColor} />
                <Text style={[styles.typingText, { color: accentColor }]}>thinking...</Text>
              </View>
            )}
          </ScrollView>

          {/* Quick Prompts */}
          {showQuickPrompts && conversation.length === 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.quickRow}
              contentContainerStyle={styles.quickContent}
            >
              {QUICK_PROMPTS.map((prompt) => (
                <TouchableOpacity
                  key={prompt}
                  style={[styles.quickChip, { borderColor: accentColor + '55', backgroundColor: accentColor + '12' }]}
                  onPress={() => sendMessage(prompt)}
                >
                  <Text style={[styles.quickChipText, { color: accentColor }]}>{prompt}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}

          {/* Input bar */}
          <View style={[styles.inputBar, { borderTopColor: COLORS.border }]}>
            <TextInput
              ref={inputRef}
              style={[styles.input, { borderColor: accentColor + '44' }]}
              placeholder="Ask a follow-up question..."
              placeholderTextColor={COLORS.textMuted}
              value={input}
              onChangeText={setInput}
              multiline
              maxLength={500}
              returnKeyType="send"
              onSubmitEditing={() => sendMessage(input)}
              editable={!streaming}
            />
            <TouchableOpacity
              style={[
                styles.sendButton,
                { backgroundColor: accentColor },
                (streaming || !input.trim()) && styles.sendButtonDisabled,
              ]}
              onPress={() => sendMessage(input)}
              disabled={streaming || !input.trim()}
            >
              {streaming ? (
                <ActivityIndicator size="small" color="#000" />
              ) : (
                <Text style={styles.sendIcon}>↑</Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  drawer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: DRAWER_HEIGHT,
    backgroundColor: '#0d0d1a',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    overflow: 'hidden',
  },
  handleArea: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 4,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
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
    flex: 1,
    marginRight: 12,
  },
  headerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontFamily: 'DMSans_400Regular',
  },
  headerSubtitle: {
    fontSize: 11,
    fontFamily: 'SpaceMono_400Regular',
    marginTop: 2,
    maxWidth: 240,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    color: COLORS.textSecondary,
    fontSize: 14,
  },
  contextChip: {
    marginHorizontal: 20,
    marginBottom: 8,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  contextLabel: {
    fontSize: 10,
    fontFamily: 'SpaceMono_400Regular',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 4,
  },
  contextText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontFamily: 'DMSans_400Regular',
    lineHeight: 18,
  },
  messages: {
    flex: 1,
  },
  messagesContent: {
    padding: 16,
    paddingBottom: 8,
    gap: 12,
  },
  emptyHint: {
    fontSize: 13,
    color: COLORS.textMuted,
    fontFamily: 'DMSans_400Regular',
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 8,
    lineHeight: 20,
  },
  bubbleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    marginBottom: 4,
  },
  bubbleRowUser: {
    justifyContent: 'flex-end',
  },
  bubbleRowAssistant: {
    justifyContent: 'flex-start',
  },
  avatarDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginBottom: 8,
  },
  bubble: {
    maxWidth: '85%',
    borderRadius: 14,
    padding: 12,
  },
  bubbleUser: {
    borderWidth: 1,
    borderBottomRightRadius: 4,
  },
  bubbleAssistant: {
    backgroundColor: COLORS.surfaceAlt,
    borderBottomLeftRadius: 4,
  },
  bubbleText: {
    fontSize: 14,
    lineHeight: 22,
    fontFamily: 'DMSans_400Regular',
    color: COLORS.textPrimary,
  },
  cursor: {
    fontSize: 16,
  },
  typingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 14,
    paddingVertical: 8,
  },
  typingText: {
    fontSize: 12,
    fontFamily: 'SpaceMono_400Regular',
  },
  quickRow: {
    maxHeight: 44,
    marginBottom: 8,
  },
  quickContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  quickChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  quickChipText: {
    fontSize: 12,
    fontFamily: 'DMSans_400Regular',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
    borderTopWidth: 1,
  },
  input: {
    flex: 1,
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.textPrimary,
    fontFamily: 'DMSans_400Regular',
    maxHeight: 100,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.4,
  },
  sendIcon: {
    fontSize: 18,
    color: '#000',
    fontWeight: 'bold',
  },
});
