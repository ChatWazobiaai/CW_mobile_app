import { useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useRouter } from '@/hooks/useRouter';
import { Bot, Share2 } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share, StyleSheet, View, useWindowDimensions } from 'react-native';

import { Avatar, BoldText, Button, MediumText, ProgressBar, RegularText, Screen, ScreenHeader, Sheet } from '@/components/ui';
import { AyoBoard } from '@/games/ayo/Board';
import { LagosScene } from '@/games/ayo/LagosScene';
import { ayoOnline, useAyoMatch } from '@/games/ayo/online';
import { chooseAyoMove, legalMoves, newAyoGame, playAyo, type AyoLevel, type AyoState, type Player } from '@/games/ayo/rules';
import { PlayerAvatar } from '@/games/PlayerActions';
import { updateProgress } from '@/games/progress';
import { gameColors } from '@/games/theme';
import { useDialog } from '@/providers/DialogProvider';
import { useToast } from '@/providers/ToastProvider';
import { toApiError } from '@/services/api';
import { useAppSelector } from '@/store/hooks';
import { colors, radius } from '@/theme';
import type { AyoBoard as Board, AyoEndReason, AyoLastMove } from '@/types/shared';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const LEVELS: AyoLevel[] = ['easy', 'medium', 'hard'];

interface Shown {
  pits: number[];
  stores: [number, number];
  active: number | null;
  taking: number[];
}

const shownFrom = (board: Pick<Board, 'pits' | 'stores'>): Shown => ({ pits: [...board.pits], stores: [...board.stores], active: null, taking: [] });

/** Plays a move out seed by seed, then lifts any captured pits, ending exactly on `final`. */
function useSowing() {
  const [shown, setShown] = useState<Shown>(() => shownFrom(newAyoGame(0)));
  const [busy, setBusy] = useState(false);
  const run = useRef(0);
  useEffect(
    () => () => {
      run.current += 1;
    },
    [],
  );

  const snap = useCallback((board: Pick<Board, 'pits' | 'stores'>) => {
    run.current += 1;
    setBusy(false);
    setShown(shownFrom(board));
  }, []);

  const animate = useCallback(async (from: Pick<Board, 'pits' | 'stores'>, move: AyoLastMove, final: Pick<Board, 'pits' | 'stores'>) => {
    const token = (run.current += 1);
    const alive = () => run.current === token;
    setBusy(true);
    const pits = [...from.pits];
    const stores: [number, number] = [...from.stores];
    pits[move.pit] = 0;
    setShown({ pits: [...pits], stores: [...stores], active: move.pit, taking: [] });
    const step = Math.max(70, Math.min(190, 2600 / Math.max(1, move.sown.length)));
    await wait(step);
    for (const pit of move.sown) {
      if (!alive()) return;
      pits[pit]! += 1;
      setShown({ pits: [...pits], stores: [...stores], active: pit, taking: [] });
      await wait(step);
    }
    if (move.captured.length > 0 && alive()) {
      setShown({ pits: [...pits], stores: [...stores], active: null, taking: move.captured });
      await wait(520);
    }
    if (!alive()) return;
    setShown(shownFrom(final));
    setBusy(false);
  }, []);

  return { shown, busy, animate, snap };
}

export default function AyoPlayScreen() {
  const params = useLocalSearchParams<{ mode?: string; level?: string }>();
  return params.mode === 'online' ? <OnlineGame /> : <ComputerGame level={LEVELS.find((l) => l === params.level) ?? 'easy'} />;
}

function recordResult(outcome: 'win' | 'loss' | 'draw') {
  void updateProgress((current) => ({
    ...current,
    ayo: {
      wins: current.ayo.wins + (outcome === 'win' ? 1 : 0),
      losses: current.ayo.losses + (outcome === 'loss' ? 1 : 0),
      draws: current.ayo.draws + (outcome === 'draw' ? 1 : 0),
    },
  }));
}

function ComputerGame({ level }: { level: AyoLevel }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const myName = useAppSelector((state) => state.user.user?.name ?? '');
  const myPhoto = useAppSelector((state) => state.user.user?.profilePictureUrl ?? null);
  const [round, setRound] = useState(0);
  const [game, setGame] = useState<AyoState>(() => newAyoGame(0));
  const { shown, busy, animate, snap } = useSowing();
  const recorded = useRef(false);
  const me: Player = 0;

  useEffect(() => {
    // The first move alternates between rounds.
    const fresh = newAyoGame(round % 2 === 0 ? 0 : 1);
    recorded.current = false;
    setGame(fresh);
    snap(fresh);
  }, [round, snap]);

  const play = useCallback(
    async (state: AyoState, pit: number) => {
      const move = playAyo(state, pit);
      if (!move) return;
      await animate(state, { by: state.turn, pit, sown: move.sown, captured: move.captured, capturedSeeds: move.capturedSeeds }, move.state);
      setGame(move.state);
    },
    [animate],
  );

  // The computer moves when it is its turn.
  useEffect(() => {
    if (game.winner !== null || game.turn === me || busy) return undefined;
    const timer = setTimeout(() => void play(game, chooseAyoMove(game, level)), 550);
    return () => clearTimeout(timer);
  }, [busy, game, level, me, play]);

  useEffect(() => {
    if (game.winner === null || recorded.current) return;
    recorded.current = true;
    recordResult(game.winner === 'draw' ? 'draw' : game.winner === me ? 'win' : 'loss');
  }, [game.winner, me]);

  const myTurn = game.turn === me && game.winner === null && !busy;
  const playable = myTurn ? legalMoves(game) : [];
  const mustFeed = myTurn && game.pits.slice(6).every((n) => n === 0);
  const over = game.winner !== null && !busy;

  return (
    <Screen backgroundColor={gameColors.night}>
      <ScreenHeader title={t('games.ayoTitle')} subtitle={t(`games.${level}`)} />
      <Table
        width={width}
        top={{
          name: t('games.computer'),
          avatar: (
            <View style={styles.botAvatar}>
              <Bot size={22} color={gameColors.night} />
            </View>
          ),
          seeds: shown.stores[1],
          status: game.turn === 1 && game.winner === null ? t('games.thinking') : null,
        }}
        bottom={{
          name: t('games.you'),
          avatar: <Avatar uri={myPhoto} name={myName} size={40} />,
          seeds: shown.stores[0],
          status: myTurn ? t('games.yourTurn') : null,
        }}
        board={
          <AyoBoard
            width={width - 32}
            pits={shown.pits}
            me={me}
            playable={playable}
            active={shown.active}
            taking={shown.taking}
            onPit={(pit) => void play(game, pit)}
            pitLabel={(_pit, count) => t('games.pitLabel', { count })}
          />
        }
        notice={mustFeed ? t('games.mustFeed') : null}
      />
      <Sheet visible={over} closeLabel={t('common.close')}>
        <ResultBody
          winner={game.winner}
          me={me}
          mine={game.stores[0]}
          theirs={game.stores[1]}
          reason="score"
          opponent={t('games.computer')}
        />
        <Button title={t('games.playAgain')} variant="primary" onPress={() => setRound((n) => n + 1)} />
        <Button title={t('games.backToGames')} variant="outline" onPress={() => router.dismissTo('/games/ayo')} />
      </Sheet>
    </Screen>
  );
}

function OnlineGame() {
  const { t } = useTranslation();
  const router = useRouter();
  const dialog = useDialog();
  const toast = useToast();
  const { width } = useWindowDimensions();
  const myId = useAppSelector((state) => state.user.user?._id ?? '');
  const match = useAyoMatch();
  const { shown, busy, animate, snap } = useSowing();
  const shownPlies = useRef(-1);
  const shownMatch = useRef<string | null>(null);
  const lastBoard = useRef<Board | null>(null);
  const recorded = useRef<string | null>(null);
  const [sending, setSending] = useState(false);
  const [checked, setChecked] = useState(match !== null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (match) return;
    ayoOnline
      .refresh()
      .catch(() => null)
      .finally(() => setChecked(true));
    // Only on opening the screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const me: Player = match && match.seats[1]?.userId === myId ? 1 : 0;
  const opponent = match ? match.seats[me === 0 ? 1 : 0] : null;

  // Follow the referee: animate a single new move, jump straight to anything else.
  useEffect(() => {
    if (!match) return;
    const board = match.board;
    const previous = lastBoard.current;
    const sameGame = shownMatch.current === match.matchId;
    if (sameGame && board.plies === shownPlies.current) return;
    if (sameGame && previous && match.lastMove && board.plies === shownPlies.current + 1) void animate(previous, match.lastMove, board);
    else snap(board);
    shownMatch.current = match.matchId;
    shownPlies.current = board.plies;
    lastBoard.current = board;
  }, [animate, match, snap]);

  useEffect(() => {
    if (!match?.turnEndsAt) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [match?.turnEndsAt]);

  useEffect(() => {
    if (!match || match.status !== 'over' || recorded.current === match.matchId || !match.seats[1]) return;
    recorded.current = match.matchId;
    const { winner } = match.board;
    recordResult(winner === 'draw' ? 'draw' : winner === me ? 'win' : 'loss');
  }, [match, me]);

  // Leaving a waiting table closes it; leaving a game in progress resigns it, after asking.
  const [leaving, setLeaving] = useState(false);
  const pendingLeave = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!leaving || !pendingLeave.current) return;
    const repeat = pendingLeave.current;
    pendingLeave.current = null;
    repeat();
  }, [leaving]);
  usePreventRemove(!!match && match.status !== 'over' && !leaving, ({ repeat }) => {
    if (!match) return;
    const go = () => {
      void ayoOnline.leave(match.matchId).catch(() => undefined);
      if (match.status === 'waiting') ayoOnline.forget();
      pendingLeave.current = repeat;
      setLeaving(true);
    };
    if (match.status === 'waiting') {
      go();
      return;
    }
    dialog.confirm({ title: t('games.resignTitle'), message: t('games.resignMessage'), confirmLabel: t('games.resign'), onConfirm: go });
  });

  const onPit = async (pit: number) => {
    if (!match) return;
    setSending(true);
    try {
      await ayoOnline.move(match.matchId, pit);
    } catch (error) {
      toast.show(toApiError(error).message, 'error');
    } finally {
      setSending(false);
    }
  };

  const findAnother = async () => {
    try {
      await ayoOnline.quick();
    } catch (error) {
      toast.show(toApiError(error).message, 'error');
    }
  };

  if (!match) {
    return (
      <Screen backgroundColor={gameColors.night}>
        <ScreenHeader title={t('games.ayoTitle')} />
        <View style={styles.center}>
          {checked ? (
            <>
              <RegularText fontSize={15} color={colors.gray} center>
                {t('games.gameGone')}
              </RegularText>
              <Button title={t('games.backToGames')} variant="outline" onPress={() => router.dismissTo('/games/ayo')} />
            </>
          ) : (
            <ProgressBar style={{ width: 120 }} accessibilityLabel={t('common.loading')} />
          )}
        </View>
      </Screen>
    );
  }

  if (match.status === 'waiting') {
    return (
      <Screen backgroundColor={gameColors.night}>
        <ScreenHeader title={t('games.ayoTitle')} subtitle={t('games.online')} />
        <View style={styles.center}>
          <LagosScene width={width - 32} height={120} />
          <BoldText fontSize={22} center>
            {t('games.waitingTitle')}
          </BoldText>
          {match.code ? (
            <>
              <RegularText fontSize={15} color={colors.gray} center>
                {t('games.waitingCode')}
              </RegularText>
              <View style={styles.codeBox}>
                <BoldText fontSize={36} color={gameColors.gold} style={styles.code}>
                  {match.code}
                </BoldText>
              </View>
              <Button
                title={t('games.share')}
                variant="primary"
                icon={<Share2 size={18} color={colors.black} />}
                onPress={() => void Share.share({ message: t('games.shareMessage', { code: match.code }) })}
              />
            </>
          ) : (
            <RegularText fontSize={15} color={colors.gray} center>
              {t('games.waitingQuick')}
            </RegularText>
          )}
          <ProgressBar style={{ width: 160 }} color={gameColors.gold} accessibilityLabel={t('games.waitingQuick')} />
          <Button title={t('games.cancelWaiting')} variant="outline" onPress={() => router.back()} />
        </View>
      </Screen>
    );
  }

  const myTurn = match.status === 'playing' && match.board.turn === me && !busy && !sending;
  const playable = myTurn ? legalMoves(match.board) : [];
  const theirRow = match.board.pits.slice((me === 0 ? 1 : 0) * 6, (me === 0 ? 1 : 0) * 6 + 6);
  const mustFeed = myTurn && theirRow.every((n) => n === 0);
  const secondsLeft = match.turnEndsAt ? Math.max(0, Math.ceil((Date.parse(match.turnEndsAt) - now) / 1000)) : null;
  const clock = secondsLeft !== null ? t('games.secondsLeft', { seconds: secondsLeft }) : '';
  const them = opponent?.name ?? '';
  const over = match.status === 'over' && !busy;

  return (
    <Screen backgroundColor={gameColors.night}>
      <ScreenHeader title={t('games.ayoTitle')} subtitle={t('games.online')} />
      <Table
        width={width}
        top={{
          name: them,
          avatar: <PlayerAvatar player={opponent} />,
          seeds: shown.stores[me === 0 ? 1 : 0],
          status: match.status === 'playing' && match.board.turn !== me ? `${t('games.theirTurn')} · ${clock}` : null,
        }}
        bottom={{
          name: t('games.you'),
          avatar: <Avatar uri={match.seats[me]?.profilePictureUrl ?? null} name={match.seats[me]?.name ?? ''} size={40} />,
          seeds: shown.stores[me],
          status: match.status === 'playing' && match.board.turn === me ? `${t('games.yourTurn')} · ${clock}` : null,
          urgent: match.board.turn === me && secondsLeft !== null && secondsLeft <= 10,
        }}
        board={
          <AyoBoard
            width={width - 32}
            pits={shown.pits}
            me={me}
            playable={playable}
            active={shown.active}
            taking={shown.taking}
            onPit={(pit) => void onPit(pit)}
            pitLabel={(_pit, count) => t('games.pitLabel', { count })}
          />
        }
        notice={mustFeed ? t('games.mustFeed') : null}
      />
      <Sheet visible={over} closeLabel={t('common.close')}>
        <ResultBody
          winner={match.board.winner}
          me={me}
          mine={match.board.stores[me]}
          theirs={match.board.stores[me === 0 ? 1 : 0]}
          reason={match.endReason ?? 'score'}
          opponent={them}
        />
        <Button title={t('games.newOpponent')} variant="primary" onPress={() => void findAnother()} />
        <Button
          title={t('games.backToGames')}
          variant="outline"
          onPress={() => {
            ayoOnline.forget();
            router.dismissTo('/games/ayo');
          }}
        />
      </Sheet>
    </Screen>
  );
}

interface Side {
  name: string;
  avatar: React.ReactNode;
  seeds: number;
  status: string | null;
  urgent?: boolean;
}

function SidePanel({ side }: { side: Side }) {
  const { t } = useTranslation();
  return (
    <View style={[styles.panel, side.status ? styles.panelTurn : null]}>
      {side.avatar}
      <View style={styles.panelText}>
        <MediumText fontSize={15} numberOfLines={1}>
          {side.name}
        </MediumText>
        <RegularText fontSize={12} color={side.urgent ? gameColors.red : side.status ? gameColors.gold : colors.gray} numberOfLines={1}>
          {side.status ?? ' '}
        </RegularText>
      </View>
      <View style={styles.store}>
        <BoldText fontSize={20} color={gameColors.cream}>
          {side.seeds}
        </BoldText>
        <RegularText fontSize={11} color={colors.gray}>
          {t('games.seeds')}
        </RegularText>
      </View>
    </View>
  );
}

function Table({ width, top, bottom, board, notice }: { width: number; top: Side; bottom: Side; board: React.ReactNode; notice: string | null }) {
  return (
    <View style={styles.table}>
      <View style={styles.scene}>
        <LagosScene width={width - 32} height={96} />
      </View>
      <SidePanel side={top} />
      {board}
      <SidePanel side={bottom} />
      <View style={styles.noticeRow}>
        {notice ? (
          <MediumText fontSize={13} color={gameColors.gold} center>
            {notice}
          </MediumText>
        ) : null}
      </View>
    </View>
  );
}

function ResultBody({
  winner,
  me,
  mine,
  theirs,
  reason,
  opponent,
}: {
  winner: Player | 'draw' | null;
  me: Player;
  mine: number;
  theirs: number;
  reason: AyoEndReason;
  opponent: string;
}) {
  const { t } = useTranslation();
  const won = winner === me;
  const title = winner === 'draw' ? t('games.draw') : won ? t('games.youWon') : t('games.youLost');
  const detail =
    reason === 'score'
      ? t('games.endScore', { mine, theirs })
      : reason === 'resigned'
        ? won
          ? t('games.endResigned', { name: opponent })
          : t('games.endYouResigned')
        : reason === 'timeout'
          ? won
            ? t('games.endTimeout', { name: opponent })
            : t('games.endYouTimeout')
          : t('games.endLeft', { name: opponent });
  return (
    <>
      <BoldText fontSize={26} center color={won ? gameColors.gold : colors.white}>
        {title}
      </BoldText>
      <RegularText fontSize={15} color={colors.gray} center>
        {detail}
      </RegularText>
    </>
  );
}

const styles = StyleSheet.create({
  table: { flex: 1, gap: 12 },
  scene: { borderRadius: radius.lg, overflow: 'hidden' },
  panel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: radius.lg,
    backgroundColor: gameColors.panel,
    borderWidth: 1,
    borderColor: gameColors.panelEdge,
  },
  panelTurn: { borderColor: gameColors.gold },
  panelText: { flex: 1, gap: 2 },
  store: { alignItems: 'center', minWidth: 52 },
  botAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: gameColors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeRow: { minHeight: 36, justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  codeBox: {
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: gameColors.gold,
  },
  code: { letterSpacing: 6 },
});
