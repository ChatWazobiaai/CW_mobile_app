import { useEffect, useState } from 'react';
import { useRouter } from "@/hooks/useRouter";
import { ArrowLeftRight, CircleHelp, Coins, FileText, Globe, Languages, LogOut, Server, ShieldCheck, SlidersHorizontal, Sparkles, Trash2, Users, Eye, Volume2, HardDrive, PhoneCall, AtSign, IdCard, KeyRound, Ban, ShieldAlert, Siren, Phone, Mail, Megaphone, Gamepad2, Radar, UsersRound, ChevronRight } from 'lucide-react-native';
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet, Switch, View, AppState } from 'react-native';

import {
  Avatar,
  BoldText,
  IconButton,
  MediumText,
  RegularText,
  Screen,
  SettingsGroup,
  SettingsRow,
} from "@/components/ui";
import { TapRadar, TapDot } from "@/components/settings/TapRadar";
import { useLanguageName } from "@/hooks/useLanguageName";
import { builtInLanguageName, currentLanguage } from "@/i18n";
import { useCredits } from "@/providers/CreditsProvider";
import { useDialog } from "@/providers/DialogProvider";
import { useToast } from "@/providers/ToastProvider";
import { API_URL, APP_VERSION, WEBSITE_URL } from "@/services/config";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  deleteAccount,
  logoutUser,
  updateProfile,
} from "@/store/slices/userSlice";
import { openLink } from "@/services/openLink";
import { canUseFullScreenCalls, nativeIncomingCallAvailable, openFullScreenCallSettings } from '@/services/incomingCall';
import { colors, radius } from "@/theme";
import { useBlocked, useWarnings } from '@/hooks/useModeration';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { blocked } = useBlocked();
  const { unread: unreadWarnings } = useWarnings();
  const { credits } = useCredits();
  const toast = useToast();
  const dialog = useDialog();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.user.user);
  const emergencyCount = user?.emergencyContacts?.length ?? 0;
  const languageName = useLanguageName();

  const toggleAutoTranslate = async (value: boolean) => {
    const result = await dispatch(updateProfile({ autoTranslate: value }));
    if (updateProfile.rejected.match(result)) toast.showError(result.payload);
  };

  const toggleTapDiscoverable = async (value: boolean) => {
    const result = await dispatch(updateProfile({ tapDiscoverable: value }));
    if (updateProfile.rejected.match(result)) toast.showError(result.payload);
  };

  const togglePromoPushes = async (value: boolean) => {
    const result = await dispatch(updateProfile({ promoPushes: value }));
    if (updateProfile.rejected.match(result)) toast.showError(result.payload);
  };

  const chooseReadAloudVoice = () => {
    const pick = async (voice: "aunty" | "uncle") => {
      const result = await dispatch(updateProfile({ readAloudVoice: voice }));
      if (updateProfile.rejected.match(result)) toast.showError(result.payload);
    };
    dialog.show({
      title: t("settings.readAloudVoice"),
      message: t("settings.readAloudVoiceHint"),
      actions: [
        { label: t("assistant.title"), onPress: () => void pick("aunty") },
        { label: t("assistant.uncleTitle"), onPress: () => void pick("uncle") },
        { label: t("common.cancel"), style: "cancel" },
      ],
    });
  };

  // Who may put me straight into a group; anyone else sends an invitation I accept or decline.
  const chooseGroupAdds = (policy: 'everyone' | 'contacts' | 'nobody') => {
    if (policy === (user?.groupAdds ?? 'everyone')) return;
    void dispatch(updateProfile({ groupAdds: policy })).then((result) => {
      if (updateProfile.rejected.match(result)) toast.showError(result.payload);
    });
  };

  const toggleReadReceipts = async (value: boolean) => {
    const result = await dispatch(updateProfile({ readReceipts: value }));
    if (updateProfile.rejected.match(result)) toast.showError(result.payload);
  };

  const confirmLogout = () => {
    dialog.confirm({
      title: t("settings.logout"),
      message: t("settings.logoutConfirm"),
      confirmLabel: t("settings.logout"),
      onConfirm: () => void dispatch(logoutUser()),
    });
  };

  // Android 14+: full-screen calls can be switched off; offer the way back in.
  const [fullScreenBlocked, setFullScreenBlocked] = useState(() => nativeIncomingCallAvailable() && !canUseFullScreenCalls());
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setFullScreenBlocked(nativeIncomingCallAvailable() && !canUseFullScreenCalls());
    });
    return () => sub.remove();
  }, []);

  const confirmDelete = () => {
    dialog.confirm({
      title: t("settings.deleteAccount"),
      message: t("settings.deleteAccountConfirm"),
      confirmLabel: t("settings.deleteAccountButton"),
      // Two steps, so one stray tap can never erase an account.
      onConfirm: () =>
        setTimeout(
          () =>
            dialog.confirm({
              title: t("settings.deleteAccountFinalTitle"),
              message: t("settings.deleteAccountFinal"),
              confirmLabel: t("settings.deleteAccountFinalButton"),
              onConfirm: () => {
                void dispatch(deleteAccount()).then((result) => {
                  if (deleteAccount.rejected.match(result))
                    toast.showError(result.payload);
                  else toast.show(t("settings.accountDeleted"), "success");
                });
              },
            }),
          350,
        ),
    });
  };

  // Terms and Privacy open inside the app, from the website.
  const openPage = (path: string, title: string) =>
    openLink(router, `${WEBSITE_URL}${path}`, title);

  return (
    <Screen edges={["top"]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.titleRow}>
          <BoldText fontSize={28}>{t("settings.title")}</BoldText>
          {/* One tap to switch or add an account. */}
          <IconButton label={t("accounts.title")} onPress={() => router.push("/settings/accounts")} size={42}>
            <ArrowLeftRight size={19} color={colors.white} />
          </IconButton>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("settings.profile")}
          onPress={() => router.push("/settings/profile")}
          style={({ pressed }) => [styles.profile, pressed ? styles.pressed : null]}
        >
          <Avatar uri={user?.profilePictureUrl} name={user?.username ?? ""} size={64} />
          <View style={styles.profileText}>
            <BoldText fontSize={20} numberOfLines={1}>
              {user?.username ?? ""}
            </BoldText>
            <RegularText fontSize={14} color={colors.gray} numberOfLines={1}>
              {[user?.handle ? `@${user.handle}` : null, user?.phoneNumber].filter(Boolean).join(" · ")}
            </RegularText>
          </View>
          <View style={styles.editPill}>
            <MediumText fontSize={13}>{t("settings.editProfile")}</MediumText>
          </View>
        </Pressable>

        {/* TapConnect stands apart at the top: a dark card with its green radar, so it is easy to find. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t("tapConnect.title")}. ${t("tapConnect.settingsHint")}`}
          onPress={() => router.push("/tapconnect")}
          style={({ pressed }) => [styles.tapCard, pressed ? styles.pressed : null]}
        >
          {/* Green light spilling from the corner, as on the TapConnect screens. */}
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {[260, 220, 180, 140, 100, 60].map((size) => (
              <View key={size} style={[styles.glow, { width: size, height: size, borderRadius: size / 2, left: -size / 2, top: -size / 2 }]} />
            ))}
          </View>
          <View style={styles.tapText}>
            <View style={styles.tapBadge}>
              <TapDot />
              <MediumText fontSize={12} color={TAP_GREEN}>
                {t("tapConnect.nearby")}
              </MediumText>
            </View>
            <BoldText fontSize={22}>{t("tapConnect.title")}</BoldText>
            <RegularText fontSize={13} color={colors.gray}>
              {t("tapConnect.settingsHint")}
            </RegularText>
            <View style={styles.tapButton}>
              <MediumText fontSize={14} color={colors.black}>
                {t("tapConnect.open")}
              </MediumText>
              <ChevronRight size={16} color={colors.black} />
            </View>
          </View>
          <TapRadar />
        </Pressable>

        <SettingsGroup title={t("settings.identity")}>
          <SettingsRow
            icon={<AtSign size={18} color={colors.primary} />}
            title={t('username.title')}
            value={user?.handle ? `@${user.handle}` : t('username.notSet')}
            onPress={() => router.push('/settings/username')}
          />
          <SettingsRow
            icon={<Phone size={18} color={colors.primary} />}
            title={t('contactChange.phoneRow')}
            value={user?.phoneNumber}
            onPress={() => router.push({ pathname: '/settings/change-contact', params: { kind: 'phone' } })}
          />
          <SettingsRow
            icon={<Mail size={18} color={colors.primary} />}
            title={t('contactChange.emailRow')}
            value={user?.email ?? t('contactChange.addEmailShort')}
            onPress={() => router.push({ pathname: '/settings/change-contact', params: { kind: 'email' } })}
          />
          <SettingsRow
            icon={<IdCard size={18} color={colors.primary} />}
            title={t('proProfile.title')}
            hint={t('proProfile.settingsHint')}
            onPress={() => router.push({ pathname: '/pro-profile/[id]', params: { id: 'me' } })}
          />
          <SettingsRow
            icon={<UsersRound size={18} color={colors.white} />}
            title={t("accounts.title")}
            hint={t("accounts.hint")}
            onPress={() => router.push("/settings/accounts")}
          />
        </SettingsGroup>

        <SettingsGroup title={t("settings.languageGroup")}>
          <SettingsRow
            icon={<Globe size={18} color={colors.primary} />}
            title={t("settings.appLanguage")}
            value={builtInLanguageName(currentLanguage()) ?? languageName(currentLanguage())}
            onPress={() => router.push("/settings/language")}
          />
          <SettingsRow
            icon={<Languages size={18} color={colors.primary} />}
            title={t("settings.translationLanguage")}
            hint={t("settings.translationLanguageHint")}
            value={languageName(user?.translationLanguage)}
            onPress={() => router.push("/settings/translation-language")}
          />
          <SettingsRow
            icon={<Sparkles size={18} color={colors.primary} />}
            title={t("settings.autoTranslate")}
            hint={t("settings.autoTranslateHint")}
            right={
              <Switch
                value={user?.autoTranslate ?? false}
                onValueChange={toggleAutoTranslate}
                trackColor={{ true: colors.switchOn, false: colors.gray65 }}
                ios_backgroundColor={colors.gray65}
                thumbColor={colors.pureWhite}
              />
            }
          />
          <SettingsRow
            icon={<Volume2 size={18} color={colors.primary} />}
            title={t("settings.readAloudVoice")}
            hint={t("settings.readAloudVoiceHint")}
            onPress={chooseReadAloudVoice}
            value={user?.readAloudVoice === "uncle" ? t("assistant.uncleTitle") : t("assistant.title")}
          />
        </SettingsGroup>

        <SettingsGroup title={t("settings.chatsCallsGroup")}>
          {fullScreenBlocked ? (
            <SettingsRow
              icon={<PhoneCall size={18} color={colors.primary} />}
              title={t('calls.fullScreenTitle')}
              hint={t('calls.fullScreenHint')}
              onPress={openFullScreenCallSettings}
            />
          ) : null}
          <SettingsRow
            icon={<Eye size={18} color={colors.primary} />}
            title={t("settings.readReceipts")}
            hint={t("settings.readReceiptsHint")}
            right={
              <Switch
                value={user?.readReceipts ?? true}
                onValueChange={toggleReadReceipts}
                trackColor={{ true: colors.switchOn, false: colors.gray65 }}
                ios_backgroundColor={colors.gray65}
                thumbColor={colors.pureWhite}
              />
            }
          />
          <SettingsRow
            icon={<UsersRound size={18} color={colors.primary} />}
            title={t('groupInvite.whoCanAdd')}
            hint={t('groupInvite.whoCanAddHint')}
            below={
              // The choices sit right in the row and wrap onto a new line on narrow phones.
              <View style={styles.choices} accessibilityRole="radiogroup">
                {(['everyone', 'contacts', 'nobody'] as const).map((policy) => {
                  const on = (user?.groupAdds ?? 'everyone') === policy;
                  return (
                    <Pressable
                      key={policy}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      onPress={() => chooseGroupAdds(policy)}
                      style={({ pressed }) => [styles.choice, on ? styles.choiceOn : null, pressed ? styles.pressed : null]}
                    >
                      <MediumText fontSize={13} color={on ? colors.black : colors.white} numberOfLines={1}>
                        {t(`groupInvite.policy.${policy}`)}
                      </MediumText>
                    </Pressable>
                  );
                })}
              </View>
            }
          />
          <SettingsRow
            icon={<Radar size={18} color={colors.primary} />}
            title={t('tapConnect.discoverable')}
            hint={t('tapConnect.discoverableHint')}
            right={
              <Switch
                value={user?.tapDiscoverable ?? true}
                onValueChange={toggleTapDiscoverable}
                trackColor={{ true: colors.switchOn, false: colors.gray65 }}
                ios_backgroundColor={colors.gray65}
                thumbColor={colors.pureWhite}
                accessibilityLabel={t('tapConnect.discoverable')}
              />
            }
          />
          <SettingsRow
            icon={<Gamepad2 size={18} color={colors.primary} />}
            title={t('settings.promoPushes')}
            hint={t('settings.promoPushesHint')}
            right={
              <Switch
                value={user?.promoPushes ?? true}
                onValueChange={togglePromoPushes}
                trackColor={{ true: colors.switchOn, false: colors.gray65 }}
                ios_backgroundColor={colors.gray65}
                thumbColor={colors.pureWhite}
              />
            }
          />
          <SettingsRow
            icon={<SlidersHorizontal size={18} color={colors.primary} />}
            title={t("settings.floatingButton")}
            hint={t("settings.controlSize")}
            onPress={() => router.push("/settings/floating-button")}
          />
          <SettingsRow
            icon={<HardDrive size={18} color={colors.primary} />}
            title={t("storage.title")}
            hint={t("storage.settingsHint")}
            onPress={() => router.push("/settings/storage")}
          />
        </SettingsGroup>

        <SettingsGroup title={t("settings.creditsGroup")}>
          <SettingsRow
            icon={<Coins size={18} color={colors.white} />}
            title={t("settings.credits")}
            hint={
              credits === null
                ? undefined
                : credits.balance === null
                  ? t("settings.creditsUnlimited")
                  : t("settings.creditsLeft", { count: credits.balance })
            }
            onPress={() => router.push("/pricing")}
          />
          <SettingsRow
            icon={<Coins size={18} color={colors.primary} />}
            title={t('shareCredits.title')}
            hint={t('shareCredits.settingsHint')}
            onPress={() => router.push('/credits/share')}
          />
          <SettingsRow
            icon={<KeyRound size={18} color={colors.primary} />}
            title={t('pin.title')}
            value={user?.transferPinSet ? t('pin.on') : t('pin.off')}
            onPress={() => router.push('/settings/transfer-pin')}
          />
        </SettingsGroup>

        <SettingsGroup title={t("settings.peopleGroup")}>
          <SettingsRow
            icon={<Users size={18} color={colors.white} />}
            title={t("contacts.title")}
            hint={t("contacts.settingsHint")}
            onPress={() => router.push("/contacts")}
          />
          <SettingsRow
            icon={<Ban size={18} color={colors.primary} />}
            title={t('block.listTitle')}
            value={blocked.length ? String(blocked.length) : undefined}
            onPress={() => router.push('/settings/blocked')}
          />
        </SettingsGroup>

        <SettingsGroup title={t("settings.safetyGroup")}>
          <SettingsRow
            icon={<Siren size={18} color={colors.primary} />}
            title={t('emergency.title')}
            hint={t('emergency.settingsHint')}
            value={emergencyCount > 0 ? String(emergencyCount) : undefined}
            onPress={() => router.push('/emergency')}
          />
          <SettingsRow
            icon={<ShieldAlert size={18} color={colors.primary} />}
            title={t('warnings.title')}
            value={unreadWarnings ? t('warnings.unread', { count: unreadWarnings }) : undefined}
            onPress={() => router.push('/settings/warnings')}
          />
          <SettingsRow
            icon={<ShieldCheck size={18} color={colors.primary} />}
            title={t("settings.privacy")}
            onPress={() => openPage("/privacy", t("settings.privacy"))}
          />
          <SettingsRow
            icon={<FileText size={18} color={colors.primary} />}
            title={t("settings.terms")}
            onPress={() => openPage("/terms", t("settings.terms"))}
          />
        </SettingsGroup>

        {user?.isAdmin ? (
          <SettingsGroup title={t('admin.title')}>
            <SettingsRow icon={<Megaphone size={18} color={colors.primary} />} title={t('admin.open')} hint={t('admin.openHint')} onPress={() => router.push('/admin')} />
          </SettingsGroup>
        ) : null}

        <SettingsGroup title={t("settings.helpGroup")}>
          <SettingsRow
            icon={<CircleHelp size={18} color={colors.white} />}
            title={t("help.title")}
            hint={t("help.settingsHint")}
            onPress={() => router.push("/help")}
          />
          <SettingsRow
            icon={<Server size={18} color={colors.gray} />}
            title={t("settings.server")}
            hint={API_URL}
          />
        </SettingsGroup>

        <SettingsGroup title={t("settings.account")}>
          <SettingsRow
            icon={<LogOut size={18} color="#E5383B" />}
            title={t("settings.logout")}
            tone="danger"
            onPress={confirmLogout}
          />
          <SettingsRow
            icon={<Trash2 size={18} color="#E5383B" />}
            title={t("settings.deleteAccount")}
            tone="danger"
            onPress={confirmDelete}
          />
        </SettingsGroup>

        <RegularText fontSize={13} color={colors.gray} center>
          {t("settings.version", { version: APP_VERSION })}
        </RegularText>
      </ScrollView>
    </Screen>
  );
}

const TAP_GREEN = '#25C26E';

const styles = StyleSheet.create({
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { paddingHorizontal: 14, height: 34, borderRadius: 17, justifyContent: 'center', backgroundColor: colors.cardStrong },
  choiceOn: { backgroundColor: colors.white },
  pressed: { opacity: 0.8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  content: { paddingTop: 12, paddingBottom: 120, gap: 24 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.card, borderRadius: radius.lg, padding: 16 },
  profileText: { flex: 1, gap: 3 },
  editPill: { paddingHorizontal: 12, height: 32, borderRadius: 16, justifyContent: 'center', backgroundColor: colors.cardStrong },
  glow: { position: 'absolute', backgroundColor: TAP_GREEN, opacity: 0.05 },
  tapCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 18, borderRadius: radius.xl, backgroundColor: colors.card, borderWidth: 1, borderColor: '#25C26E40', overflow: 'hidden' },
  tapText: { flex: 1, gap: 6 },
  tapBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 10, height: 24, borderRadius: 12, backgroundColor: '#25C26E1F' },
  tapButton: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', marginTop: 6, paddingHorizontal: 14, height: 34, borderRadius: 17, backgroundColor: TAP_GREEN },
});
