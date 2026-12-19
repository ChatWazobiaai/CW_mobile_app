import { useEffect, useState } from 'react';
import { useRouter } from "@/hooks/useRouter";
import { Coins, FileText, Globe, Languages, LogOut, Server, ShieldCheck, SlidersHorizontal, Sparkles, Trash2, Users, Eye, Volume2, HardDrive, PhoneCall, AtSign, IdCard, KeyRound, Ban, ShieldAlert, Phone, Mail, Megaphone, Gamepad2, Radar, UsersRound } from 'lucide-react-native';
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet, Switch, View, AppState } from 'react-native';

import {
  Avatar,
  BoldText,
  RegularText,
  Screen,
  SettingsGroup,
  SettingsRow,
} from "@/components/ui";
import { useLanguageName } from "@/hooks/useLanguageName";
import { NATIVE_LANGUAGE_NAMES, currentLanguage } from "@/i18n";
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
  const languageName = useLanguageName();

  const toggleAutoTranslate = async (value: boolean) => {
    const result = await dispatch(updateProfile({ autoTranslate: value }));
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
        <BoldText fontSize={28}>{t("settings.title")}</BoldText>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("settings.profile")}
          onPress={() => router.push("/settings/profile")}
          style={styles.profile}
        >
          <Avatar
            uri={user?.profilePictureUrl}
            name={user?.username ?? ""}
            size={60}
          />
          <View style={styles.profileText}>
            <BoldText fontSize={19} numberOfLines={1}>
              {user?.username ?? ""}
            </BoldText>
            <RegularText fontSize={14} color={colors.gray}>
              {user?.phoneNumber ?? ""}
            </RegularText>
          </View>
        </Pressable>

        <SettingsGroup>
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
            icon={<UsersRound size={18} color={colors.white} />}
            title={t("accounts.title")}
            hint={t("accounts.hint")}
            onPress={() => router.push("/settings/accounts")}
          />
          <SettingsRow
            icon={<Radar size={18} color={colors.white} />}
            title={t("tapConnect.title")}
            hint={t("tapConnect.settingsHint")}
            onPress={() => router.push("/tapconnect")}
          />
          <SettingsRow
            icon={<Users size={18} color={colors.white} />}
            title={t("contacts.title")}
            hint={t("contacts.settingsHint")}
            onPress={() => router.push("/contacts")}
          />
        </SettingsGroup>

        <SettingsGroup title={t('settings.identity')}>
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
          <SettingsRow
            icon={<Ban size={18} color={colors.primary} />}
            title={t('block.listTitle')}
            value={blocked.length ? String(blocked.length) : undefined}
            onPress={() => router.push('/settings/blocked')}
          />
          <SettingsRow
            icon={<ShieldAlert size={18} color={colors.primary} />}
            title={t('warnings.title')}
            value={unreadWarnings ? t('warnings.unread', { count: unreadWarnings }) : undefined}
            onPress={() => router.push('/settings/warnings')}
          />
        </SettingsGroup>

        {user?.isAdmin ? (
          <SettingsGroup title={t('admin.title')}>
            <SettingsRow icon={<Megaphone size={18} color={colors.primary} />} title={t('admin.open')} hint={t('admin.openHint')} onPress={() => router.push('/admin')} />
          </SettingsGroup>
        ) : null}

        <SettingsGroup title={t("settings.preferences")}>
          {fullScreenBlocked ? (
            <SettingsRow
              icon={<PhoneCall size={18} color={colors.primary} />}
              title={t('calls.fullScreenTitle')}
              hint={t('calls.fullScreenHint')}
              onPress={openFullScreenCallSettings}
            />
          ) : null}
          <SettingsRow
            icon={<Globe size={18} color={colors.primary} />}
            title={t("settings.appLanguage")}
            value={NATIVE_LANGUAGE_NAMES[currentLanguage()]}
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

        <SettingsGroup title={t("settings.about")}>
          <SettingsRow
            icon={<Server size={18} color={colors.gray} />}
            title={t("settings.server")}
            hint={API_URL}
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

        <SettingsGroup title={t("settings.account")}>
          <SettingsRow
            icon={<LogOut size={18} color={colors.white} />}
            title={t("settings.logout")}
            tone="danger"
            onPress={confirmLogout}
          />
          <SettingsRow
            icon={<Trash2 size={18} color={colors.white} />}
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

const styles = StyleSheet.create({
  content: { paddingTop: 12, paddingBottom: 120, gap: 22 },
  profile: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 14,
  },
  profileText: { flex: 1, gap: 2 },
});
