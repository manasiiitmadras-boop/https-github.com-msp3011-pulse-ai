import { useState, useEffect, useCallback, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS, SEED_CARDS, MAX_SWIPE_HISTORY } from '../constants';

function todayDateString() {
  return new Date().toISOString().slice(0, 10); // "YYYY-MM-DD"
}

function yesterdayDateString() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function useStorage() {
  const [cards, setCards] = useState([]);
  const [swipeHistory, setSwipeHistory] = useState([]);
  const [streak, setStreak] = useState({ count: 0, lastDate: null });
  const [savedCards, setSavedCards] = useState([]);
  const [ready, setReady] = useState(false);
  const initialized = useRef(false);

  // ─── Load from AsyncStorage ────────────────────────────────────────────────

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    (async () => {
      try {
        const [cardsRaw, historyRaw, streakRaw] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.cards),
          AsyncStorage.getItem(STORAGE_KEYS.swipeHistory),
          AsyncStorage.getItem(STORAGE_KEYS.streak),
        ]);

        // Cards
        let loadedCards = cardsRaw ? JSON.parse(cardsRaw) : [];
        if (loadedCards.length === 0) {
          loadedCards = [...SEED_CARDS];
        }
        setCards(loadedCards);

        // Swipe history
        const loadedHistory = historyRaw ? JSON.parse(historyRaw) : [];
        setSwipeHistory(loadedHistory);

        // Saved cards (right-swiped)
        const saved = loadedHistory
          .filter((h) => h.direction === 'right' && h.card)
          .map((h) => h.card);
        // Deduplicate by id
        const uniqueSaved = saved.filter((c, i, arr) => arr.findIndex((x) => x.id === c.id) === i);
        setSavedCards(uniqueSaved);

        // Streak
        let streakData = streakRaw ? JSON.parse(streakRaw) : { count: 0, lastDate: null };
        const today = todayDateString();
        const yesterday = yesterdayDateString();
        if (streakData.lastDate !== today) {
          if (streakData.lastDate === yesterday) {
            streakData = { count: streakData.count + 1, lastDate: today };
          } else if (streakData.lastDate === null) {
            streakData = { count: 1, lastDate: today };
          } else {
            // Streak broken
            streakData = { count: 1, lastDate: today };
          }
          await AsyncStorage.setItem(STORAGE_KEYS.streak, JSON.stringify(streakData));
        }
        setStreak(streakData);
      } catch (err) {
        console.error('[useStorage] load error', err);
        setCards([...SEED_CARDS]);
      } finally {
        setReady(true);
      }
    })();
  }, []);

  // ─── Persist Cards ─────────────────────────────────────────────────────────

  const persistCards = useCallback(async (newCards) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.cards, JSON.stringify(newCards));
    } catch (err) {
      console.error('[useStorage] persistCards', err);
    }
  }, []);

  // ─── Record Swipe ──────────────────────────────────────────────────────────

  const recordSwipe = useCallback(
    async (card, direction) => {
      const entry = {
        id: card.id,
        topic: card.topic,
        headline: card.headline,
        direction,
        timestamp: Date.now(),
        card: direction === 'right' ? card : undefined, // store full card only for saves
      };

      setSwipeHistory((prev) => {
        const updated = [entry, ...prev].slice(0, MAX_SWIPE_HISTORY);
        AsyncStorage.setItem(STORAGE_KEYS.swipeHistory, JSON.stringify(updated)).catch(console.error);
        return updated;
      });

      if (direction === 'right') {
        setSavedCards((prev) => {
          if (prev.find((c) => c.id === card.id)) return prev;
          return [card, ...prev];
        });
      }

      // Remove the swiped card from the deck
      setCards((prev) => {
        const updated = prev.filter((c) => c.id !== card.id);
        persistCards(updated);
        return updated;
      });
    },
    [persistCards]
  );

  // ─── Add Generated Cards ───────────────────────────────────────────────────

  const addCards = useCallback(
    (newCards) => {
      setCards((prev) => {
        // Avoid duplicates by id
        const existingIds = new Set(prev.map((c) => c.id));
        const fresh = newCards.filter((c) => !existingIds.has(c.id));
        const updated = [...prev, ...fresh];
        persistCards(updated);
        return updated;
      });
    },
    [persistCards]
  );

  // ─── Reset / Clear All ────────────────────────────────────────────────────

  const clearAll = useCallback(async () => {
    try {
      await AsyncStorage.multiRemove([STORAGE_KEYS.cards, STORAGE_KEYS.swipeHistory, STORAGE_KEYS.streak]);
      setCards([...SEED_CARDS]);
      setSwipeHistory([]);
      setSavedCards([]);
      setStreak({ count: 1, lastDate: todayDateString() });
    } catch (err) {
      console.error('[useStorage] clearAll', err);
    }
  }, []);

  // ─── Unsave a Card ────────────────────────────────────────────────────────

  const unsaveCard = useCallback((cardId) => {
    setSavedCards((prev) => prev.filter((c) => c.id !== cardId));
    setSwipeHistory((prev) => {
      const updated = prev.filter((h) => !(h.id === cardId && h.direction === 'right'));
      AsyncStorage.setItem(STORAGE_KEYS.swipeHistory, JSON.stringify(updated)).catch(console.error);
      return updated;
    });
  }, []);

  return {
    cards,
    swipeHistory,
    streak,
    savedCards,
    ready,
    recordSwipe,
    addCards,
    clearAll,
    unsaveCard,
  };
}
