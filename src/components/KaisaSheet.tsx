import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Send } from 'lucide-react-native';
import { useFinance } from '../context/FinanceContext';
import { colors, radius, spacing, type } from '../theme';
import { diagnose, KAISA_PROMPTS, kaisaAnswer, kaisaGreeting } from '../utils/kaisa';
import { haptic } from '../utils/haptics';
import { BottomSheet } from './BottomSheet';
import { KaisaAvatar } from './KaisaAvatar';
import { Chip, ScalePress } from './ui';

interface Message {
  id: number;
  from: 'kaisa' | 'user';
  text: string;
}

export function KaisaSheet({ visible, onClose, initialPrompt }: { visible: boolean; onClose: () => void; initialPrompt?: string }) {
  const { state } = useFinance();
  const names = `${state.partners[0].name} y ${state.partners[1].name}`;
  // The parent remounts this sheet (via `key`) on every open: a fresh chat each time.
  const [messages, setMessages] = useState<Message[]>(() => [
    { id: 1, from: 'kaisa', text: kaisaGreeting(state, names) },
    ...(initialPrompt ? [{ id: 2, from: 'user' as const, text: initialPrompt }] : []),
  ]);
  /** Question Kaisa is "thinking" about; null when idle. */
  const [pending, setPending] = useState<string | null>(initialPrompt ?? null);
  const [draft, setDraft] = useState('');
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const typing = pending !== null;

  const mood = diagnose(state).mood;

  const push = (from: Message['from'], text: string) =>
    setMessages((m) => [...m, { id: m.length + 1, from, text }]);

  const ask = (question: string) => {
    const q = question.trim();
    if (!q || typing) return;
    haptic.tap();
    push('user', q);
    setDraft('');
    setPending(q);
  };

  // Answer after a short "typing" pause, reading the live numbers.
  useEffect(() => {
    if (pending === null) return;
    const t = setTimeout(() => {
      push('kaisa', kaisaAnswer(state, pending));
      setPending(null);
      haptic.soft();
    }, 650 + Math.random() * 400);
    return () => clearTimeout(t);
  }, [pending, state]);

  useEffect(() => {
    const t = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 60);
    return () => clearTimeout(t);
  }, [messages, typing]);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      tall
      title="Kaisa"
      subtitle="Tu gata financiera · lee sus números en vivo"
      headerRight={<KaisaAvatar mood={mood} size={40} />}
    >
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: spacing.xl, paddingTop: spacing.sm, gap: spacing.md }}
        keyboardShouldPersistTaps="handled"
      >
        {messages.map((m) =>
          m.from === 'kaisa' ? (
            <View key={m.id} style={styles.kaisaRow}>
              <KaisaAvatar mood={mood} size={30} animated={false} />
              <View style={[styles.bubble, styles.kaisaBubble]}>
                <Text style={styles.kaisaText}>{m.text}</Text>
              </View>
            </View>
          ) : (
            <View key={m.id} style={[styles.bubble, styles.userBubble]}>
              <Text style={styles.userText}>{m.text}</Text>
            </View>
          ),
        )}
        {typing && (
          <View style={styles.kaisaRow}>
            <KaisaAvatar mood="thoughtful" size={30} animated={false} />
            <View style={[styles.bubble, styles.kaisaBubble]}>
              <Text style={[styles.kaisaText, { color: colors.textMute }]}>Kaisa está pensando… miau</Text>
            </View>
          </View>
        )}
      </ScrollView>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.xl, paddingVertical: spacing.sm }}
        keyboardShouldPersistTaps="handled"
      >
        {KAISA_PROMPTS.map((p) => (
          <Chip key={p} label={p} compact onPress={() => ask(p)} />
        ))}
      </ScrollView>

      <View style={styles.inputRow}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Preguntale a Kaisa…"
          placeholderTextColor={colors.textMute}
          style={styles.input}
          onSubmitEditing={() => ask(draft)}
          returnKeyType="send"
          selectionColor={colors.green}
        />
        <ScalePress onPress={() => ask(draft)} style={[styles.send, !draft.trim() && { opacity: 0.4 }]}>
          <Send size={18} color="#04130D" strokeWidth={2.4} />
        </ScalePress>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  kaisaRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, maxWidth: '92%' },
  bubble: { borderRadius: radius.lg, paddingHorizontal: 14, paddingVertical: 11 },
  kaisaBubble: { backgroundColor: colors.card2, borderBottomLeftRadius: 6, borderWidth: 1, borderColor: colors.border, flexShrink: 1 },
  userBubble: { backgroundColor: colors.green, alignSelf: 'flex-end', borderBottomRightRadius: 6, maxWidth: '80%' },
  kaisaText: { ...type.body, fontWeight: '400', lineHeight: 21 },
  userText: { color: '#04130D', fontSize: 15, fontWeight: '600' },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.xl, paddingTop: spacing.xs },
  input: {
    flex: 1,
    backgroundColor: colors.card2,
    borderRadius: radius.squircle,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
    fontSize: 15,
    paddingHorizontal: spacing.lg,
    paddingVertical: 13,
  },
  send: {
    width: 48,
    height: 48,
    borderRadius: radius.squircle - 2,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
