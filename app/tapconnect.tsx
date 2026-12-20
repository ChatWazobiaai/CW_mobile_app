import { useRouter } from '@/hooks/useRouter';
import { AtSign, Check, X, Image as ImageIcon, MapPin, Phone, Smartphone, User as UserIcon, Wifi } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, Image, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Avatar, BoldText, Button, MediumText, RegularText, Screen, ScreenHeader } from '@/components/ui';
import { useReduceMotion } from '@/components/home/motion';
import { useToast } from '@/providers/ToastProvider';
import { getSocket, withAck } from '@/services/socket';
import { takeWaitingTap } from '@/services/tapIncoming';
import { currentSpot } from '@/services/tapLocation';
import { toApiError } from '@/services/api';
import { useAppDispatch } from '@/store/hooks';
import { openConversation } from '@/store/slices/conversationsSlice';
import { colors, radius } from '@/theme';
import type { TapCard, TapField, TapPerson, TapRequest } from '@/types/shared';

/** TapConnect's one accent, as in its designs. */
const GLOW = colors.switchOn;
const GLOW_SOFT = '#25C26E26';
const GLOW_DISCS = Array.from({ length: 14 }, (_, index) => 340 - index * 22);

type Step = 'intro' | 'choose' | 'together' | 'nearby' | 'confirm' | 'waiting' | 'incoming' | 'done';

const STEP_NUMBER: Record<Step, number> = { intro: 1, choose: 2, together: 3, nearby: 4, confirm: 5, waiting: 5, incoming: 5, done: 6 };
const FIELDS: TapField[] = ['name', 'phone', 'photo', 'username'];
const FIELD_ICON: Record<TapField, typeof UserIcon> = { name: UserIcon, phone: Phone, photo: ImageIcon, username: AtSign };
const FIELD_KEY = { name: 'Name', phone: 'Phone', photo: 'Photo', username: 'Username' } as const;

export default function TapConnectScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const dispatch = useAppDispatch();
  // A request that came in elsewhere in the app opens straight on it.
  const [first] = useState(() => takeWaitingTap());
  const [step, setStep] = useState<Step>(first ? 'incoming' : 'intro');
  // Every detail is shared; screen 2 only shows what goes across.
  const fields = FIELDS;
  const [people, setPeople] = useState<TapPerson[]>([]);
  const [target, setTarget] = useState<TapPerson | null>(null);
  const [incoming, setIncoming] = useState<TapRequest | null>(first);
  const [card, setCard] = useState<TapCard | null>(null);
  const [busy, setBusy] = useState(false);
  const [noLocation, setNoLocation] = useState(false);
  const requestRef = useRef<string | null>(null);
  const fieldsRef = useRef(fields);
  const listening = step === 'nearby' || step === 'confirm' || step === 'waiting' || step === 'incoming';

  useEffect(() => {
    fieldsRef.current = fields;
  }, [fields]);

  const incomingRef = useRef<TapRequest | null>(null);
  useEffect(() => {
    incomingRef.current = incoming;
  }, [incoming]);

  // While on the nearby steps, this phone is visible to people nearby and hears their requests.
  useEffect(() => {
    if (!listening) return;
    const socket = getSocket();
    let alive = true;
    // Location narrows "nearby" to 50 m; without it, only people here with TapConnect open on this Wi‑Fi match.
    const open = async () => {
      const spot = await currentSpot(true);
      if (!alive) return;
      setNoLocation(!spot);
      withAck<TapPerson[]>((ack) => socket.emit('tap:open', { fields: fieldsRef.current, spot: spot ?? undefined }, ack))
        .then(setPeople)
        .catch((error) => toast.showError(toApiError(error).code));
    };
    const here = setInterval(() => {
      void currentSpot(false).then((spot) => {
        if (spot && alive) socket.emit('tap:here', spot, () => undefined);
      });
    }, 45_000);
    const onNearby = (list: TapPerson[]) => setPeople(list);
    const onIncoming = (request: TapRequest) => {
      setIncoming(request);
      setStep('incoming');
    };
    const onResult = (payload: { requestId: string; accepted: boolean; card: TapCard | null }) => {
      if (payload.requestId !== requestRef.current) return;
      requestRef.current = null;
      if (payload.accepted && payload.card) {
        setCard(payload.card);
        setStep('done');
      } else {
        toast.show(t('tapConnect.declined'), 'warning');
        setStep('nearby');
      }
    };
    const onCancelled = (payload: { requestId: string }) => {
      if (incomingRef.current?.requestId !== payload.requestId) return;
      setIncoming(null);
      setStep('nearby');
      toast.show(t('tapConnect.expired'), 'warning');
    };
    void open();
    const reopen = () => void open();
    socket.on('connect', reopen);
    socket.on('tap:nearby', onNearby);
    socket.on('tap:incoming', onIncoming);
    socket.on('tap:result', onResult);
    socket.on('tap:cancelled', onCancelled);
    return () => {
      alive = false;
      clearInterval(here);
      socket.off('connect', reopen);
      socket.off('tap:nearby', onNearby);
      socket.off('tap:incoming', onIncoming);
      socket.off('tap:result', onResult);
      socket.off('tap:cancelled', onCancelled);
      if (requestRef.current) socket.emit('tap:cancel', { requestId: requestRef.current });
      requestRef.current = null;
      socket.emit('tap:close', {});
    };
  }, [listening, t, toast]);

  const back = () => {
    if (step === 'choose') setStep('intro');
    else if (step === 'together') setStep('choose');
    else if (step === 'nearby') setStep('together');
    else if (step === 'confirm') setStep('nearby');
    else if (step === 'waiting') cancelRequest();
    else router.back();
  };

  const sendRequest = async () => {
    if (!target || busy) return;
    setBusy(true);
    try {
      const { requestId } = await withAck<{ requestId: string }>((ack) => getSocket().emit('tap:request', { to: target.userId, fields }, ack));
      requestRef.current = requestId;
      setStep('waiting');
    } catch (error) {
      toast.showError(toApiError(error).code);
      setStep('nearby');
    }
    setBusy(false);
  };

  const cancelRequest = () => {
    if (requestRef.current) getSocket().emit('tap:cancel', { requestId: requestRef.current });
    requestRef.current = null;
    setStep('nearby');
  };

  const answer = async (accept: boolean) => {
    if (!incoming || busy) return;
    setBusy(true);
    try {
      const theirs = await withAck<TapCard | null>((ack) =>
        getSocket().emit('tap:respond', { requestId: incoming.requestId, accept, fields }, ack),
      );
      if (accept && theirs) {
        setCard(theirs);
        setTarget(incoming.from);
        setStep('done');
      } else {
        setStep('nearby');
      }
    } catch (error) {
      toast.showError(toApiError(error).code);
      setStep('nearby');
    }
    setIncoming(null);
    setBusy(false);
  };

  const startChat = async () => {
    if (!card || busy) return;
    setBusy(true);
    const result = await dispatch(openConversation({ userId: card.userId }));
    setBusy(false);
    if (openConversation.fulfilled.match(result)) {
      router.replace({ pathname: '/chat/[id]', params: { id: result.payload.messagesArrayID } });
    } else {
      toast.showError(result.payload);
    }
  };

  const fieldList = (list: TapField[]) => list.map((field) => t(`tapConnect.field${FIELD_KEY[field]}`)).join(', ');
  const otherName = (incoming?.from ?? target)?.name || t('tapConnect.someone');

  return (
    <Screen>
      <ScreenHeader
        title={t('tapConnect.title')}
        titleSize={18}
        onBack={back}
        right={
          <MediumText fontSize={13} color={GLOW}>
            {t('tapConnect.step', { n: STEP_NUMBER[step] })}
          </MediumText>
        }
      />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {/* Each step slides in fresh: keyed by step, so it re-enters when the step changes. */}
        <StepIn key={step}>
        {step === 'intro' ? (
          <>
            <Heading title={t('tapConnect.introTitle')} body={t('tapConnect.introBody')} />
            <Waves>
              <View style={styles.phonesRow}>
                <Smartphone size={70} color={GLOW} strokeWidth={1.4} style={styles.tiltLeft} />
                <Smartphone size={70} color={GLOW} strokeWidth={1.4} style={styles.tiltRight} />
              </View>
            </Waves>
            <RegularText fontSize={15} color={colors.white} style={styles.center}>
              {t('tapConnect.introTagline')}
            </RegularText>
            <Note title={t('tapConnect.introSafeTitle')} body={t('tapConnect.introSafeBody')} />
          </>
        ) : null}

        {step === 'choose' ? (
          <>
            <Heading title={t('tapConnect.chooseTitle')} body={t('tapConnect.chooseBody')} />
            {FIELDS.map((field, index) => {
              const Icon = FIELD_ICON[field];
              return (
                <Rise key={field} delay={120 + index * 70}>
                <View accessible accessibilityLabel={t(`tapConnect.field${FIELD_KEY[field]}`)} style={styles.option}>
                  <Icon size={24} color={GLOW} />
                  <View style={styles.optionText}>
                    <BoldText fontSize={16}>{t(`tapConnect.field${FIELD_KEY[field]}`)}</BoldText>
                    <RegularText fontSize={12} color={colors.gray}>
                      {t(`tapConnect.field${FIELD_KEY[field]}Hint`)}
                    </RegularText>
                  </View>
                  <View style={[styles.box, styles.boxOn]}>
                    <Check size={16} color={colors.black} strokeWidth={3} />
                  </View>
                </View>
                </Rise>
              );
            })}
            <Note body={t('tapConnect.chooseNote')} />
          </>
        ) : null}

        {step === 'together' ? (
          <>
            <Heading title={t('tapConnect.togetherTitle')} body={t('tapConnect.togetherBody')} />
            <Waves>
              <View style={styles.phonesRow}>
                <Smartphone size={84} color={GLOW} strokeWidth={1.2} />
                <Wifi size={34} color={GLOW} style={styles.signal} />
                <Smartphone size={84} color={GLOW} strokeWidth={1.2} />
              </View>
            </Waves>
            <View style={styles.note}>
              {(['togetherTip1', 'togetherTip2', 'togetherTip3'] as const).map((key) => (
                <RegularText key={key} fontSize={14} color={colors.white}>
                  {t(`tapConnect.${key}`)}
                </RegularText>
              ))}
            </View>
          </>
        ) : null}

        {step === 'nearby' ? (
          <>
            <Heading title={t('tapConnect.nearbyTitle')} body={t('tapConnect.nearbyBody')} />
            {noLocation ? (
              <Pressable accessibilityRole="button" onPress={() => void Linking.openSettings()} style={styles.locationNote}>
                <MapPin size={18} color={GLOW} />
                <RegularText fontSize={13} color={colors.white} style={styles.flex}>
                  {t('tapConnect.locationOff')}
                </RegularText>
              </Pressable>
            ) : null}
            <Radar />
            {people.length === 0 ? (
              <View style={styles.looking}>
                <MediumText fontSize={15} color={colors.white} style={styles.center}>
                  {t('tapConnect.looking')}
                </MediumText>
                <SearchTimer />
              </View>
            ) : (
              <View style={styles.people}>
                {people.map((person, index) => (
                  <Rise key={person.userId} delay={index * 60} pop>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={person.name}
                    onPress={() => {
                      setTarget(person);
                      setStep('confirm');
                    }}
                    style={styles.person}
                  >
                    <Avatar uri={person.photoUrl} name={person.name} size={62} />
                    <MediumText fontSize={13} numberOfLines={1} style={styles.center}>
                      {person.name}
                    </MediumText>
                  </Pressable>
                  </Rise>
                ))}
              </View>
            )}
          </>
        ) : null}

        {(step === 'confirm' || step === 'waiting') && target ? (
          <>
            <Heading
              title={step === 'confirm' ? t('tapConnect.confirmTitle') : t('tapConnect.waitingTitle', { name: target.name })}
              body={step === 'confirm' ? t('tapConnect.confirmBody') : t('tapConnect.waitingBody', { name: target.name })}
            />
            <PersonCard person={target} note={t('tapConnect.hiddenNote')} />
            <View style={styles.note}>
              <Status who={t('tapConnect.you')} state={step === 'waiting' ? 'approved' : 'not'} />
              <Status who={target.name} state={step === 'waiting' ? 'awaiting' : 'not'} />
              <View style={styles.divider} />
              <RegularText fontSize={14} color={colors.white}>
                {step === 'confirm' ? t('tapConnect.acceptBody') : t('tapConnect.nothingYet')}
              </RegularText>
              {step === 'confirm' ? (
                <RegularText fontSize={12} color={colors.gray}>
                  {t('tapConnect.acceptNote', { name: target.name })}
                </RegularText>
              ) : null}
            </View>
          </>
        ) : null}

        {step === 'incoming' && incoming ? (
          <>
            <Heading title={t('tapConnect.incomingTitle', { name: otherName })} body={t('tapConnect.incomingBody')} />
            <PersonCard person={incoming.from} note={t('tapConnect.theyShare', { name: otherName, list: fieldList(incoming.fields) })} />
            <View style={styles.note}>
              <Status who={otherName} state="approved" />
              <Status who={t('tapConnect.you')} state="needed" />
              <View style={styles.divider} />
              <RegularText fontSize={14} color={colors.white}>
                {t('tapConnect.youShare', { list: fields.length ? fieldList(fields) : '—' })}
              </RegularText>
            </View>
          </>
        ) : null}

        {step === 'done' && card ? (
          <>
            <Heading title={t('tapConnect.doneTitle')} body={t('tapConnect.doneBody')} />
            <DoneMark />
            <View style={styles.doneCard}>
              <CornerGlow />
              <Photo uri={card.photoUrl} name={card.name ?? otherName} size={104} />
              <BoldText fontSize={19} style={styles.center}>
                {card.name ?? otherName}
              </BoldText>
              <Details username={card.username} phone={card.phoneNumber} />
              <RegularText fontSize={12} color={colors.gray} style={styles.center}>
                {t('tapConnect.sharedWithYou', { name: card.name ?? otherName })}
              </RegularText>
            </View>
          </>
        ) : null}
        </StepIn>
      </ScrollView>

      <View style={styles.footer}>
        {step === 'intro' ? <Button title={t('tapConnect.getStarted')} onPress={() => setStep('choose')} /> : null}
        {step === 'choose' ? (
          <Button title={t('tapConnect.continue')} onPress={() => setStep('together')} />
        ) : null}
        {step === 'together' ? <Button title={t('tapConnect.continue')} onPress={() => setStep('nearby')} /> : null}
        {step === 'nearby' ? (
          <>
            <RegularText fontSize={12} color={colors.gray}>
              {t('tapConnect.nothingShared')}
            </RegularText>
            <Button variant="dark" title={t('tapConnect.cancel')} onPress={() => router.back()} />
          </>
        ) : null}
        {step === 'confirm' ? (
          <>
            <Button title={t('tapConnect.acceptConnect')} loading={busy} onPress={() => void sendRequest()} />
            <Button variant="dark" title={t('tapConnect.cancel')} onPress={() => setStep('nearby')} />
          </>
        ) : null}
        {step === 'waiting' ? <Button variant="dark" title={t('tapConnect.cancel')} onPress={cancelRequest} /> : null}
        {step === 'incoming' ? (
          <>
            <Button title={t('tapConnect.acceptConnect')} loading={busy} disabled={fields.length === 0} onPress={() => void answer(true)} style={styles.acceptGreen} />
            <Button variant="dark" title={t('tapConnect.decline')} disabled={busy} onPress={() => void answer(false)} />
          </>
        ) : null}
        {step === 'done' ? (
          <>
            <Button title={t('tapConnect.startChat')} loading={busy} onPress={() => void startChat()} />
            <Button variant="dark" title={t('tapConnect.done')} onPress={() => router.back()} />
          </>
        ) : null}
      </View>
    </Screen>
  );
}

/** A step's content fading and sliding up into place. */
function StepIn({ children }: { children: ReactNode }) {
  const reduce = useReduceMotion();
  const enter = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  useEffect(() => {
    if (reduce) return;
    Animated.timing(enter, { toValue: 1, duration: 360, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [enter, reduce]);
  return (
    <Animated.View style={[styles.stepIn, { opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/** One item arriving a little after the one before it; `pop` scales up instead of sliding. */
function Rise({ children, delay = 0, pop = false }: { children: ReactNode; delay?: number; pop?: boolean }) {
  const reduce = useReduceMotion();
  const enter = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  useEffect(() => {
    if (reduce) return;
    const animation = pop
      ? Animated.spring(enter, { toValue: 1, delay, friction: 6, tension: 120, useNativeDriver: true })
      : Animated.timing(enter, { toValue: 1, delay, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [delay, enter, pop, reduce]);
  const transform = pop
    ? [{ scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }]
    : [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }];
  return <Animated.View style={{ opacity: enter, transform }}>{children}</Animated.View>;
}

/** Screen 6's mark: a green disc springs in, a ring bursts out, then the check pops and the glow breathes. */
function DoneMark() {
  const disc = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const tick = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const intro = Animated.sequence([
      Animated.spring(disc, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }),
      Animated.parallel([
        Animated.timing(burst, { toValue: 1, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.spring(tick, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }),
      ]),
    ]);
    const glow = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 0, duration: 1300, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    intro.start(() => glow.start());
    return () => {
      intro.stop();
      glow.stop();
    };
  }, [breathe, burst, disc, tick]);
  return (
    <View style={styles.doneMark}>
      <Animated.View
        style={[
          styles.doneHalo,
          { opacity: breathe.interpolate({ inputRange: [0, 1], outputRange: [0.25, 0.55] }), transform: [{ scale: breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }] },
        ]}
      />
      <Animated.View
        style={[
          styles.doneBurst,
          { opacity: burst.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.9, 0] }), transform: [{ scale: burst.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.9] }) }] },
        ]}
      />
      <Animated.View style={[styles.doneDisc, { transform: [{ scale: disc }] }]}>
        <Animated.View style={{ opacity: tick, transform: [{ scale: tick.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }, { rotate: tick.interpolate({ inputRange: [0, 1], outputRange: ['-25deg', '0deg'] }) }] }}>
          <Check size={46} color={colors.black} strokeWidth={3.6} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/** How long this phone has been looking, counting up until someone appears. */
function SearchTimer() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <BoldText fontSize={28} color={GLOW} style={styles.timer}>
      {`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`}
    </BoldText>
  );
}

function Heading({ title, body }: { title: string; body: string }) {
  return (
    <View style={styles.heading}>
      <BoldText fontSize={26}>{title}</BoldText>
      <RegularText fontSize={15} color={colors.gray}>
        {body}
      </RegularText>
    </View>
  );
}

function Note({ title, body }: { title?: string; body: string }) {
  return (
    <View style={styles.note}>
      {title ? (
        <MediumText fontSize={15} color={colors.white}>
          {title}
        </MediumText>
      ) : null}
      <RegularText fontSize={title ? 12 : 14} color={title ? colors.gray : colors.white}>
        {body}
      </RegularText>
    </View>
  );
}

/** A rounded-square photo, or initials, as in TapConnect's designs. */
function Photo({ uri, name, size }: { uri?: string | null; name: string; size: number }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('');
  return (
    <View style={[styles.photo, { width: size, height: size, borderRadius: size * 0.28 }]}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} />
      ) : (
        <BoldText fontSize={size * 0.34}>{initials}</BoldText>
      )}
    </View>
  );
}

/** The green light that spills from a card's top-left corner. */
function CornerGlow() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* Many faint discs stacked: brightest in the corner, fading out smoothly. */}
      {GLOW_DISCS.map((size) => (
        <View
          key={size}
          style={{ position: 'absolute', left: -size / 2, top: -size / 2, width: size, height: size, borderRadius: size / 2, backgroundColor: GLOW, opacity: 0.045 }}
        />
      ))}
    </View>
  );
}

/** Username and masked number in a dark box, with the green person mark. */
function Details({ username, phone }: { username?: string | null; phone?: string | null }) {
  if (!username && !phone) return null;
  return (
    <View style={styles.details}>
      <View style={styles.detailsText}>
        {username ? (
          <RegularText fontSize={14} color={colors.white} numberOfLines={1}>
            @{username}
          </RegularText>
        ) : null}
        {phone ? (
          <RegularText fontSize={13} color={colors.gray} numberOfLines={1}>
            {phone}
          </RegularText>
        ) : null}
      </View>
      <UserIcon size={26} color={GLOW} fill={GLOW} />
    </View>
  );
}

function PersonCard({ person, note }: { person: TapPerson; note: string }) {
  return (
    <View style={styles.personCard}>
      <CornerGlow />
      <View style={styles.personRow}>
        <Photo uri={person.photoUrl} name={person.name} size={96} />
        <View style={styles.personText}>
          <BoldText fontSize={18} numberOfLines={1}>
            {person.name}
          </BoldText>
          <Details username={person.username} phone={person.phoneTail ? `•••• ${person.phoneTail}` : null} />
        </View>
      </View>
      <RegularText fontSize={12} color={colors.gray}>
        {note}
      </RegularText>
    </View>
  );
}

const STATUS_TONE = {
  approved: { color: GLOW, tint: '#25C26E1F' },
  not: { color: '#E5383B', tint: '#E5383B1F' },
  awaiting: { color: '#F2A93B', tint: '#F2A93B1F' },
  needed: { color: '#F2A93B', tint: '#F2A93B1F' },
} as const;

/** One person's approval: name on the left, a coloured status pill that pops in when it changes. */
function Status({ who, state }: { who: string; state: keyof typeof STATUS_TONE }) {
  const { t } = useTranslation();
  const tone = STATUS_TONE[state];
  const pop = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const waiting = state === 'awaiting' || state === 'needed';

  useEffect(() => {
    pop.setValue(0);
    Animated.spring(pop, { toValue: 1, friction: 6, tension: 120, useNativeDriver: true }).start();
  }, [pop, state]);

  useEffect(() => {
    if (!waiting) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, waiting]);

  const Icon = state === 'approved' ? Check : state === 'not' ? X : null;
  const label =
    state === 'approved'
      ? t('tapConnect.approved')
      : state === 'not'
        ? t('tapConnect.notApproved')
        : state === 'awaiting'
          ? t('tapConnect.awaiting')
          : t('tapConnect.yourApproval');
  return (
    <View style={styles.statusRow}>
      <View style={styles.whoMark}>
        <BoldText fontSize={14}>{who.trim().charAt(0).toUpperCase()}</BoldText>
      </View>
      <MediumText fontSize={15} numberOfLines={1} style={styles.whoName}>
        {who}
      </MediumText>
      <Animated.View
        style={[
          styles.chip,
          { backgroundColor: tone.tint, borderColor: tone.color, opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] },
        ]}
      >
        {Icon ? (
          <View style={[styles.chipDot, { backgroundColor: tone.color }]}>
            <Icon size={12} color={colors.black} strokeWidth={3.4} />
          </View>
        ) : (
          <Animated.View
            style={[
              styles.chipPulse,
              { backgroundColor: tone.color, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.15] }) }] },
            ]}
          />
        )}
        <MediumText fontSize={13} color={tone.color} numberOfLines={1} style={styles.chipLabel}>
          {label}
        </MediumText>
      </Animated.View>
    </View>
  );
}

/** A soft green glow with ripples behind an illustration. */
function Waves({ children }: { children: ReactNode }) {
  return (
    <View style={styles.stage}>
      <Ripples size={220} />
      {children}
    </View>
  );
}

function Radar() {
  return (
    <View style={styles.stage}>
      <Ripples size={240} />
      <View style={styles.radarCore}>
        <Smartphone size={40} color={GLOW} strokeWidth={1.6} />
      </View>
    </View>
  );
}

function Ripples({ size }: { size: number }) {
  const rings = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  const run = useCallback(() => {
    const loops = rings.map((value, index) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(index * 700),
          Animated.timing(value, { toValue: 1, duration: 2100, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(value, { toValue: 0, duration: 0, useNativeDriver: true }),
        ]),
      ),
    );
    loops.forEach((loop) => loop.start());
    return () => loops.forEach((loop) => loop.stop());
  }, [rings]);
  useEffect(run, [run]);
  return (
    <>
      {rings.map((value, index) => (
        <Animated.View
          key={index}
          pointerEvents="none"
          style={[
            styles.ring,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              opacity: value.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.8, 0] }),
              transform: [{ scale: value.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }) }],
            },
          ]}
        />
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 20, paddingBottom: 24 },
  stepIn: { gap: 16 },
  heading: { gap: 8, marginTop: 8 },
  center: { textAlign: 'center' },
  flex: { flex: 1 },
  locationNote: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: radius.lg, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: '#25C26E40' },
  looking: { alignItems: 'center', gap: 6 },
  timer: { fontVariant: ['tabular-nums'] },
  stage: { height: 260, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', borderWidth: 2, borderColor: GLOW, backgroundColor: GLOW_SOFT },
  phonesRow: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  tiltLeft: { transform: [{ rotate: '-12deg' }] },
  tiltRight: { transform: [{ rotate: '12deg' }] },
  signal: { transform: [{ rotate: '90deg' }] },
  radarCore: { width: 84, height: 84, borderRadius: 42, borderWidth: 2, borderColor: GLOW, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.black },
  note: { backgroundColor: colors.surfaceAlt, borderRadius: radius.lg, padding: 16, gap: 8 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.surfaceAlt, borderRadius: radius.lg, padding: 16 },
  optionText: { flex: 1, gap: 2 },
  box: { width: 26, height: 26, borderRadius: 7, borderWidth: 2, borderColor: colors.gray, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.white, borderColor: colors.white },
  people: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 18 },
  person: { width: 84, alignItems: 'center', gap: 6 },
  personCard: { backgroundColor: colors.surfaceAlt, borderRadius: radius.xl, padding: 16, gap: 14, overflow: 'hidden' },
  photo: { backgroundColor: colors.surfaceRaised, borderWidth: 2, borderColor: colors.white, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  personRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  personText: { flex: 1, gap: 8 },
  details: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.black, borderRadius: radius.lg, paddingHorizontal: 14, paddingVertical: 12, alignSelf: 'stretch' },
  detailsText: { flex: 1, gap: 4 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  whoMark: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  whoName: { flex: 1 },
  chipLabel: { flexShrink: 1 },
  chipDot: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  chipPulse: { width: 10, height: 10, borderRadius: 5, marginHorizontal: 4 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 8, maxWidth: '62%' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.surfaceRaised, marginVertical: 4 },
  doneMark: { height: 150, alignItems: 'center', justifyContent: 'center' },
  doneHalo: { position: 'absolute', width: 120, height: 120, borderRadius: 60, backgroundColor: GLOW_SOFT },
  doneBurst: { position: 'absolute', width: 88, height: 88, borderRadius: 44, borderWidth: 3, borderColor: GLOW },
  doneDisc: { width: 88, height: 88, borderRadius: 44, backgroundColor: GLOW, alignItems: 'center', justifyContent: 'center' },
  doneCard: { backgroundColor: colors.surfaceAlt, borderRadius: radius.xl, padding: 20, gap: 14, alignItems: 'center', overflow: 'hidden', marginHorizontal: 20 },
  footer: { paddingHorizontal: 20, paddingBottom: 12, gap: 10 },
  acceptGreen: { backgroundColor: GLOW },
});
