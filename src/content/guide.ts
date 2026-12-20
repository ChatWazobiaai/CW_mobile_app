/**
 * What the app does, written once per app language. The feature guide (status viewer), the
 * How it works overview, the operation manual and the FAQs all read from here.
 */

export type GuideIcon = 'translate' | 'voice' | 'speak' | 'sabi' | 'call' | 'group' | 'hidden' | 'shield' | 'games' | 'credits';

export interface GuideFeature {
  icon: GuideIcon;
  title: string;
  body: string;
  steps: string[];
}

export interface GuideFaq {
  q: string;
  a: string;
}

export interface GuideContent {
  overview: string;
  features: GuideFeature[];
  faqs: GuideFaq[];
}

const ICONS: GuideIcon[] = ['translate', 'voice', 'speak', 'sabi', 'call', 'group', 'hidden', 'shield', 'games', 'credits'];

type Raw = { overview: string; features: [string, string, string[]][]; faqs: [string, string][] };

const RAW: Record<string, Raw> = {
  en: {
    overview:
      'ChatWazobia lets you chat, talk and call in your own language while the other person reads and hears theirs. Every message arrives in two forms: the words as sent, and their translation.',
    features: [
      ['Translated chats', 'Messages you receive show the original and a translation into your language.', ['Open a chat and turn on translation from the language button.', 'Tap the language chip on any message to read it in another language.', 'Set your default language in Settings, Translation language.']],
      ['Voice notes', 'Record a voice note; it is written out and translated for the listener.', ['Hold the microphone in a chat and speak.', 'Slide up to the lock to keep recording hands-free.', 'Let go, or tap send, to send it.']],
      ['Hear it read aloud', 'Any translation can be spoken by an AI voice, in the language you picked.', ['Tap the speaker on a translated message.', 'Change the message language first to hear it in that language.', 'Pick Uncle or Aunty voice in Settings, Read-aloud voice.']],
      ['Aunty and Uncle Sabi', 'Your AI assistant answers questions, translates and explains, by text or voice.', ['Open the Sabi tab at the bottom of Home.', 'Double-tap the Sabi tab to switch between Aunty and Uncle.', 'Type or hold the mic to talk.']],
      ['Calls', 'Voice and video calls with live captions, translated as you talk.', ['Tap the phone or camera at the top of a chat.', 'Use the floating button for speaker, camera, mute and end.', 'On a voice call, tap the camera to switch to video.']],
      ['Groups', 'Group chats and group calls, each member reading in their own language.', ['Tap New group in Chats and pick members.', 'Add people to a call from the top right during it.', 'Admins can approve requests and manage members.']],
      ['Hidden chats', 'Hide private chats behind a secret phrase only you know.', ['Swipe a chat left and tap Hide.', 'Set a secret phrase in Hidden chats.', 'Type the phrase in the chat search to see them again.']],
      ['Privacy shield', 'Screenshots and screen recordings are blocked, and the other person is told if someone tries.', ['Nothing to switch on: it protects every chat.', 'If you try to capture a chat, the other person gets a notice.', 'Calls are encrypted end to end.']],
      ['Games', 'Play original Nigerian-flavoured games alone or with friends.', ['Open Games from the Home banner.', 'Pick a game and play offline or invite a friend.', 'See your rank on the scoreboard.']],
      ['Credits and TapConnect', 'Credits pay for AI features; TapConnect finds people near you.', ['See your balance in Settings, Credits.', 'Share credits with a friend from their chat.', 'Open TapConnect to meet people nearby.']],
    ],
    faqs: [
      ['Why do I see two texts in a message?', 'The top one is what the sender wrote; the one under the line is the translation into your language.'],
      ['Can I change the language of one message?', 'Yes. Tap the language chip under the message and pick another language. The read-aloud voice follows it.'],
      ['Translation is not showing.', 'Check that translation is on in the chat, that you are online, and that you have credits left.'],
      ['I forgot my hidden chats phrase.', 'Open Hidden chats and tap Forgot phrase. This unhides those chats and removes the phrase.'],
      ['Why can\'t I take a screenshot?', 'ChatWazobia blocks screen capture to protect everyone\'s chats. The other person is told when someone tries.'],
      ['The other person can\'t hear me on a call.', 'Make sure ChatWazobia may use the microphone in your phone settings, and that you are not muted.'],
      ['How do I switch Aunty and Uncle Sabi?', 'Double-tap the Sabi tab on Home, or choose in the assistant screen.'],
      ['How do I see this guide again?', 'Tap the guide circle on Home, or open Settings, Help.'],
    ],
  },
  fr: {
    overview:
      'ChatWazobia vous permet d\'écrire, parler et appeler dans votre langue pendant que l\'autre lit et entend la sienne. Chaque message arrive sous deux formes : le texte envoyé et sa traduction.',
    features: [
      ['Discussions traduites', 'Les messages reçus montrent l\'original et une traduction dans votre langue.', ['Ouvrez une discussion et activez la traduction avec le bouton de langue.', 'Touchez la langue d\'un message pour le lire dans une autre langue.', 'Choisissez votre langue dans Réglages, Langue de traduction.']],
      ['Notes vocales', 'Enregistrez une note vocale ; elle est transcrite et traduite pour l\'auditeur.', ['Maintenez le micro dans une discussion et parlez.', 'Glissez vers le cadenas pour continuer sans les mains.', 'Relâchez, ou touchez envoyer.']],
      ['Lecture à voix haute', 'Toute traduction peut être lue par une voix IA, dans la langue choisie.', ['Touchez le haut-parleur d\'un message traduit.', 'Changez d\'abord la langue du message pour l\'entendre dans cette langue.', 'Choisissez la voix d\'Uncle ou d\'Aunty dans Réglages.']],
      ['Aunty et Uncle Sabi', 'Votre assistant IA répond, traduit et explique, à l\'écrit ou à l\'oral.', ['Ouvrez l\'onglet Sabi en bas de l\'accueil.', 'Touchez deux fois l\'onglet Sabi pour passer d\'Aunty à Uncle.', 'Écrivez ou maintenez le micro.']],
      ['Appels', 'Appels audio et vidéo avec sous-titres en direct, traduits pendant que vous parlez.', ['Touchez le téléphone ou la caméra en haut d\'une discussion.', 'Le bouton flottant gère haut-parleur, caméra, micro et fin.', 'En appel audio, touchez la caméra pour passer en vidéo.']],
      ['Groupes', 'Discussions et appels de groupe, chacun lisant dans sa langue.', ['Touchez Nouveau groupe dans Discussions.', 'Ajoutez des personnes à un appel depuis le coin en haut à droite.', 'Les admins valident les demandes et gèrent les membres.']],
      ['Discussions masquées', 'Cachez vos discussions privées derrière une phrase secrète.', ['Glissez une discussion vers la gauche et touchez Masquer.', 'Définissez une phrase secrète dans Discussions masquées.', 'Tapez la phrase dans la recherche pour les revoir.']],
      ['Protection', 'Captures et enregistrements d\'écran sont bloqués, et l\'autre est prévenu en cas de tentative.', ['Rien à activer : chaque discussion est protégée.', 'Si vous tentez une capture, l\'autre reçoit un avis.', 'Les appels sont chiffrés de bout en bout.']],
      ['Jeux', 'Des jeux originaux aux couleurs du Nigeria, seul ou entre amis.', ['Ouvrez Jeux depuis la bannière de l\'accueil.', 'Jouez hors ligne ou invitez un ami.', 'Consultez votre rang au classement.']],
      ['Crédits et TapConnect', 'Les crédits paient les fonctions IA ; TapConnect trouve des gens près de vous.', ['Voyez votre solde dans Réglages, Crédits.', 'Partagez des crédits depuis la discussion d\'un ami.', 'Ouvrez TapConnect pour rencontrer du monde.']],
    ],
    faqs: [
      ['Pourquoi deux textes dans un message ?', 'En haut, ce que l\'expéditeur a écrit ; sous la ligne, la traduction dans votre langue.'],
      ['Puis-je changer la langue d\'un seul message ?', 'Oui. Touchez la langue sous le message et choisissez-en une autre. La voix suit ce choix.'],
      ['La traduction ne s\'affiche pas.', 'Vérifiez que la traduction est activée, que vous êtes en ligne et qu\'il vous reste des crédits.'],
      ['J\'ai oublié ma phrase secrète.', 'Ouvrez Discussions masquées et touchez Phrase oubliée. Les discussions redeviennent visibles et la phrase est supprimée.'],
      ['Pourquoi pas de capture d\'écran ?', 'ChatWazobia bloque la capture pour protéger les discussions. L\'autre est prévenu en cas de tentative.'],
      ['On ne m\'entend pas en appel.', 'Autorisez le micro pour ChatWazobia dans les réglages du téléphone et vérifiez que vous n\'êtes pas en sourdine.'],
      ['Comment changer Aunty et Uncle Sabi ?', 'Touchez deux fois l\'onglet Sabi, ou choisissez dans l\'assistant.'],
      ['Comment revoir ce guide ?', 'Touchez le cercle du guide sur l\'accueil, ou Réglages, Aide.'],
    ],
  },
  es: {
    overview:
      'ChatWazobia te deja escribir, hablar y llamar en tu idioma mientras la otra persona lee y oye el suyo. Cada mensaje llega de dos formas: el texto enviado y su traducción.',
    features: [
      ['Chats traducidos', 'Los mensajes recibidos muestran el original y una traducción a tu idioma.', ['Abre un chat y activa la traducción con el botón de idioma.', 'Toca el idioma de un mensaje para leerlo en otro.', 'Elige tu idioma en Ajustes, Idioma de traducción.']],
      ['Notas de voz', 'Graba una nota de voz; se transcribe y se traduce para quien la escucha.', ['Mantén el micrófono en un chat y habla.', 'Desliza al candado para seguir sin manos.', 'Suelta, o toca enviar.']],
      ['Escúchalo en voz alta', 'Cualquier traducción puede leerla una voz de IA, en el idioma elegido.', ['Toca el altavoz de un mensaje traducido.', 'Cambia antes el idioma del mensaje para oírlo en ese idioma.', 'Elige la voz de Uncle o Aunty en Ajustes.']],
      ['Aunty y Uncle Sabi', 'Tu asistente de IA responde, traduce y explica, por texto o voz.', ['Abre la pestaña Sabi abajo en Inicio.', 'Toca dos veces la pestaña Sabi para cambiar entre Aunty y Uncle.', 'Escribe o mantén el micrófono.']],
      ['Llamadas', 'Llamadas de voz y video con subtítulos en vivo, traducidos mientras hablas.', ['Toca el teléfono o la cámara arriba en un chat.', 'El botón flotante controla altavoz, cámara, silencio y colgar.', 'En una llamada de voz, toca la cámara para pasar a video.']],
      ['Grupos', 'Chats y llamadas de grupo, cada uno leyendo en su idioma.', ['Toca Nuevo grupo en Chats.', 'Añade personas a una llamada desde arriba a la derecha.', 'Los admins aprueban solicitudes y gestionan miembros.']],
      ['Chats ocultos', 'Oculta chats privados tras una frase secreta.', ['Desliza un chat a la izquierda y toca Ocultar.', 'Pon una frase secreta en Chats ocultos.', 'Escribe la frase en la búsqueda para verlos.']],
      ['Protección', 'Las capturas y grabaciones de pantalla se bloquean y se avisa a la otra persona si alguien lo intenta.', ['No hay que activar nada: protege todos los chats.', 'Si intentas capturar un chat, la otra persona recibe un aviso.', 'Las llamadas van cifradas de extremo a extremo.']],
      ['Juegos', 'Juegos originales con sabor nigeriano, solo o con amigos.', ['Abre Juegos desde el banner de Inicio.', 'Juega sin conexión o invita a un amigo.', 'Mira tu puesto en la clasificación.']],
      ['Créditos y TapConnect', 'Los créditos pagan las funciones de IA; TapConnect encuentra gente cerca.', ['Mira tu saldo en Ajustes, Créditos.', 'Comparte créditos desde el chat de un amigo.', 'Abre TapConnect para conocer gente cerca.']],
    ],
    faqs: [
      ['¿Por qué veo dos textos en un mensaje?', 'Arriba, lo que escribió el remitente; bajo la línea, la traducción a tu idioma.'],
      ['¿Puedo cambiar el idioma de un solo mensaje?', 'Sí. Toca el idioma bajo el mensaje y elige otro. La voz sigue esa elección.'],
      ['No aparece la traducción.', 'Comprueba que la traducción está activada, que tienes conexión y que te quedan créditos.'],
      ['Olvidé mi frase secreta.', 'Abre Chats ocultos y toca Olvidé la frase. Los chats vuelven a verse y se quita la frase.'],
      ['¿Por qué no puedo hacer capturas?', 'ChatWazobia bloquea la captura para proteger los chats. Se avisa a la otra persona si alguien lo intenta.'],
      ['No me oyen en una llamada.', 'Permite el micrófono a ChatWazobia en los ajustes del teléfono y revisa que no estés en silencio.'],
      ['¿Cómo cambio entre Aunty y Uncle Sabi?', 'Toca dos veces la pestaña Sabi, o elige en el asistente.'],
      ['¿Cómo vuelvo a ver esta guía?', 'Toca el círculo de la guía en Inicio, o Ajustes, Ayuda.'],
    ],
  },
  de: {
    overview:
      'Mit ChatWazobia schreibst, sprichst und telefonierst du in deiner Sprache, während die andere Person ihre liest und hört. Jede Nachricht kommt zweifach an: der gesendete Text und seine Übersetzung.',
    features: [
      ['Übersetzte Chats', 'Empfangene Nachrichten zeigen das Original und eine Übersetzung in deine Sprache.', ['Öffne einen Chat und schalte die Übersetzung über die Sprachtaste ein.', 'Tippe auf die Sprache einer Nachricht, um sie in einer anderen zu lesen.', 'Lege deine Sprache in Einstellungen, Übersetzungssprache fest.']],
      ['Sprachnachrichten', 'Nimm eine Sprachnachricht auf; sie wird für die Hörenden verschriftet und übersetzt.', ['Halte im Chat das Mikrofon und sprich.', 'Schiebe zum Schloss, um freihändig weiterzusprechen.', 'Loslassen oder Senden tippen.']],
      ['Vorlesen lassen', 'Jede Übersetzung kann eine KI-Stimme vorlesen, in der gewählten Sprache.', ['Tippe auf den Lautsprecher einer übersetzten Nachricht.', 'Ändere zuerst die Sprache der Nachricht, um sie darin zu hören.', 'Wähle Uncle oder Aunty in den Einstellungen.']],
      ['Aunty und Uncle Sabi', 'Dein KI-Assistent beantwortet, übersetzt und erklärt, per Text oder Stimme.', ['Öffne den Sabi-Tab unten auf der Startseite.', 'Tippe zweimal auf den Sabi-Tab, um zwischen Aunty und Uncle zu wechseln.', 'Schreibe oder halte das Mikrofon.']],
      ['Anrufe', 'Sprach- und Videoanrufe mit Live-Untertiteln, übersetzt während du sprichst.', ['Tippe oben im Chat auf Telefon oder Kamera.', 'Die schwebende Taste steuert Lautsprecher, Kamera, Stumm und Auflegen.', 'Im Sprachanruf tippe auf die Kamera, um zu Video zu wechseln.']],
      ['Gruppen', 'Gruppenchats und -anrufe, jedes Mitglied liest in seiner Sprache.', ['Tippe in Chats auf Neue Gruppe.', 'Füge während eines Anrufs oben rechts Personen hinzu.', 'Admins bestätigen Anfragen und verwalten Mitglieder.']],
      ['Versteckte Chats', 'Verstecke private Chats hinter einem geheimen Satz.', ['Wische einen Chat nach links und tippe Verstecken.', 'Lege in Versteckte Chats einen geheimen Satz fest.', 'Gib den Satz in der Suche ein, um sie zu sehen.']],
      ['Schutz', 'Screenshots und Bildschirmaufnahmen sind gesperrt, und die andere Person erfährt von Versuchen.', ['Nichts einzuschalten: jeder Chat ist geschützt.', 'Versuchst du eine Aufnahme, bekommt die andere Person einen Hinweis.', 'Anrufe sind Ende-zu-Ende verschlüsselt.']],
      ['Spiele', 'Eigene Spiele mit nigerianischem Flair, allein oder mit Freunden.', ['Öffne Spiele über das Banner der Startseite.', 'Spiele offline oder lade einen Freund ein.', 'Sieh deinen Rang in der Bestenliste.']],
      ['Credits und TapConnect', 'Credits bezahlen KI-Funktionen; TapConnect findet Leute in deiner Nähe.', ['Sieh dein Guthaben in Einstellungen, Credits.', 'Teile Credits im Chat eines Freundes.', 'Öffne TapConnect, um Leute in der Nähe zu treffen.']],
    ],
    faqs: [
      ['Warum zwei Texte in einer Nachricht?', 'Oben steht, was gesendet wurde; unter der Linie die Übersetzung in deine Sprache.'],
      ['Kann ich die Sprache einer einzelnen Nachricht ändern?', 'Ja. Tippe auf die Sprache unter der Nachricht und wähle eine andere. Die Vorlesestimme folgt.'],
      ['Die Übersetzung fehlt.', 'Prüfe, ob die Übersetzung an ist, du online bist und noch Credits hast.'],
      ['Ich habe meinen geheimen Satz vergessen.', 'Öffne Versteckte Chats und tippe Satz vergessen. Die Chats werden wieder sichtbar und der Satz entfernt.'],
      ['Warum keine Screenshots?', 'ChatWazobia sperrt Bildschirmaufnahmen zum Schutz der Chats. Die andere Person erfährt von Versuchen.'],
      ['Man hört mich im Anruf nicht.', 'Erlaube ChatWazobia das Mikrofon in den Telefoneinstellungen und prüfe, ob du stumm bist.'],
      ['Wie wechsle ich Aunty und Uncle Sabi?', 'Tippe zweimal auf den Sabi-Tab oder wähle im Assistenten.'],
      ['Wie sehe ich diese Anleitung wieder?', 'Tippe auf den Anleitungskreis der Startseite oder Einstellungen, Hilfe.'],
    ],
  },
  yo: {
    overview:
      'ChatWazobia jẹ́ kí o kọ, sọ̀rọ̀ àti pè ní èdè rẹ, nígbà tí ẹnìkejì ń kà àti gbọ́ tirẹ̀. Gbogbo ìfiránṣẹ́ ń dé ní ọ̀nà méjì: ọ̀rọ̀ tí wọ́n fi ránṣẹ́ àti ìtumọ̀ rẹ̀.',
    features: [
      ['Ìjíròrò tí a túmọ̀', 'Ìfiránṣẹ́ tí o gbà ń fi ọ̀rọ̀ àkọ́kọ́ àti ìtumọ̀ sí èdè rẹ hàn.', ['Ṣí ìjíròrò kan kí o tan ìtumọ̀ láti bọ́tìnnì èdè.', 'Tẹ èdè lórí ìfiránṣẹ́ kan láti kà á ní èdè míì.', 'Yan èdè rẹ ní Ètò, Èdè ìtumọ̀.']],
      ['Ohùn tí a gbà sílẹ̀', 'Gba ohùn sílẹ̀; a máa kọ ọ́ sílẹ̀ a sì túmọ̀ rẹ̀ fún olùgbọ́.', ['Di gbohùngbohùn mú nínú ìjíròrò kí o sọ̀rọ̀.', 'Fà á sókè sí titiipa láti máa bá a lọ láìdi mú.', 'Fi sílẹ̀, tàbí tẹ fi ránṣẹ́.']],
      ['Gbọ́ ọ ní ohùn', 'Ohùn AI lè ka ìtumọ̀ èyíkéyìí, ní èdè tí o yàn.', ['Tẹ agbóhùnsókè lórí ìfiránṣẹ́ tí a túmọ̀.', 'Yí èdè ìfiránṣẹ́ padà kí o tó gbọ́ ọ ní èdè náà.', 'Yan ohùn Uncle tàbí Aunty ní Ètò.']],
      ['Aunty àti Uncle Sabi', 'Olùrànlọ́wọ́ AI rẹ ń dáhùn, ń túmọ̀ ó sì ń ṣàlàyé, ní ìkọ̀wé tàbí ohùn.', ['Ṣí táàbù Sabi ní ìsàlẹ̀ Ilé.', 'Tẹ táàbù Sabi lẹ́ẹ̀mejì láti yí láàrin Aunty àti Uncle.', 'Kọ tàbí di gbohùngbohùn mú.']],
      ['Ìpè', 'Ìpè ohùn àti fídíò pẹ̀lú àkọlé lẹ́sẹ̀kẹsẹ̀, tí a ń túmọ̀ bí o ṣe ń sọ̀rọ̀.', ['Tẹ fóònù tàbí kámẹ́rà lókè ìjíròrò.', 'Bọ́tìnnì tó ń léfòó ń ṣàkóso agbóhùnsókè, kámẹ́rà, ìdákẹ́ àti ìparí.', 'Nínú ìpè ohùn, tẹ kámẹ́rà láti yí sí fídíò.']],
      ['Ẹgbẹ́', 'Ìjíròrò àti ìpè ẹgbẹ́, olúkúlùkù ń kà ní èdè tirẹ̀.', ['Tẹ Ẹgbẹ́ tuntun nínú Ìjíròrò.', 'Fi ènìyàn kún ìpè láti òkè apá ọ̀tún.', 'Àwọn alákòóso ń fọwọ́ sí ìbéèrè wọ́n sì ń ṣàkóso ọmọ ẹgbẹ́.']],
      ['Ìjíròrò tí a fi pamọ́', 'Fi ìjíròrò àdáni pamọ́ lẹ́yìn gbólóhùn àṣírí.', ['Fa ìjíròrò sí òsì kí o tẹ Fi pamọ́.', 'Ṣètò gbólóhùn àṣírí nínú Ìjíròrò tí a fi pamọ́.', 'Kọ gbólóhùn náà sínú ìwádìí láti rí wọn.']],
      ['Ààbò', 'A dí àwòrán ojú-ìbòjú àti ìgbàsílẹ̀ rẹ̀ lọ́wọ́, a sì ń sọ fún ẹnìkejì bí ẹnìkan bá gbìyànjú.', ['Kò sí ohun tí o ní láti tan: gbogbo ìjíròrò ni a dáàbò bò.', 'Bí o bá gbìyànjú láti ya ìjíròrò, ẹnìkejì yóò gba ìkìlọ̀.', 'Ìpè ní ààbò láti òpin dé òpin.']],
      ['Eré', 'Eré àtilẹ̀wá pẹ̀lú adùn Nàìjíríà, nìkan tàbí pẹ̀lú ọ̀rẹ́.', ['Ṣí Eré láti àsíá Ilé.', 'Ṣeré láìsí íńtánẹ́ẹ̀tì tàbí pe ọ̀rẹ́.', 'Wo ipò rẹ lórí tábìlì àmì.']],
      ['Kírẹ́dítì àti TapConnect', 'Kírẹ́dítì ń sanwó fún iṣẹ́ AI; TapConnect ń rí ènìyàn nítòsí rẹ.', ['Wo iye rẹ ní Ètò, Kírẹ́dítì.', 'Pín kírẹ́dítì láti ìjíròrò ọ̀rẹ́ kan.', 'Ṣí TapConnect láti pàdé ènìyàn nítòsí.']],
    ],
    faqs: [
      ['Kí ló dé tí mo ń rí ọ̀rọ̀ méjì nínú ìfiránṣẹ́?', 'Òkè ni ohun tí olùfiránṣẹ́ kọ; èyí tó wà lábẹ́ ìlà ni ìtumọ̀ sí èdè rẹ.'],
      ['Ṣé mo lè yí èdè ìfiránṣẹ́ kan padà?', 'Bẹ́ẹ̀ ni. Tẹ èdè lábẹ́ ìfiránṣẹ́ kí o yan òmíràn. Ohùn kíkà ń tẹ̀lé e.'],
      ['Ìtumọ̀ kò hàn.', 'Rí i pé ìtumọ̀ wà ní títàn, pé o wà lórí íńtánẹ́ẹ̀tì, àti pé kírẹ́dítì rẹ kù.'],
      ['Mo gbàgbé gbólóhùn àṣírí mi.', 'Ṣí Ìjíròrò tí a fi pamọ́ kí o tẹ Mo gbàgbé gbólóhùn. Àwọn ìjíròrò yóò hàn, a ó sì yọ gbólóhùn náà.'],
      ['Kí ló dé tí n kò lè ya àwòrán ojú-ìbòjú?', 'ChatWazobia ń dí ìyàwòrán lọ́wọ́ láti dáàbò bo ìjíròrò. A ń sọ fún ẹnìkejì bí ẹnìkan bá gbìyànjú.'],
      ['Wọn kò gbọ́ mi nínú ìpè.', 'Gba ChatWazobia láàyè láti lo gbohùngbohùn nínú ètò fóònù, kí o sì rí i pé o kò dákẹ́.'],
      ['Báwo ni mo ṣe ń yí Aunty àti Uncle Sabi?', 'Tẹ táàbù Sabi lẹ́ẹ̀mejì, tàbí yan nínú olùrànlọ́wọ́.'],
      ['Báwo ni mo ṣe lè rí ìtọ́sọ́nà yìí lẹ́ẹ̀kan sí i?', 'Tẹ òbìrí ìtọ́sọ́nà ní Ilé, tàbí Ètò, Ìrànlọ́wọ́.'],
    ],
  },
  ig: {
    overview:
      'ChatWazobia na-eme ka i dee, kwuo ma kpọọ oku n\'asụsụ gị, ebe onye nke ọzọ na-agụ ma na-anụ nke ya. Ozi ọ bụla na-abịa n\'ụzọ abụọ: okwu e zitere na ntụgharị ya.',
    features: [
      ['Mkparịta ụka a tụgharịrị', 'Ozi ị natara na-egosi nke mbụ na ntụgharị n\'asụsụ gị.', ['Mepee mkparịta ụka wee gbanye ntụgharị site na bọtịnụ asụsụ.', 'Pịa asụsụ n\'ozi ọ bụla iji gụọ ya n\'asụsụ ọzọ.', 'Họrọ asụsụ gị na Ntọala, Asụsụ ntụgharị.']],
      ['Ozi olu', 'Dekọọ ozi olu; a na-ede ya ma tụgharịa ya maka onye na-ege ntị.', ['Jide igwe okwu na mkparịta ụka wee kwuo.', 'Dọkpụ gaa n\'ihe nkpọchi iji gaa n\'ihu na-ejideghị.', 'Hapụ, ma ọ bụ pịa zipu.']],
      ['Nụ ya n\'olu', 'Olu AI nwere ike ịgụ ntụgharị ọ bụla, n\'asụsụ ị họọrọ.', ['Pịa igwe okwu n\'ozi a tụgharịrị.', 'Gbanwee asụsụ ozi ahụ tupu ị nụ ya n\'asụsụ ahụ.', 'Họrọ olu Uncle ma ọ bụ Aunty na Ntọala.']],
      ['Aunty na Uncle Sabi', 'Onye inyeaka AI gị na-aza, na-atụgharị ma na-akọwa, site na ederede ma ọ bụ olu.', ['Mepee taabụ Sabi n\'okpuru Ụlọ.', 'Pịa taabụ Sabi ugboro abụọ iji gbanwee n\'etiti Aunty na Uncle.', 'Dee ma ọ bụ jide igwe okwu.']],
      ['Oku', 'Oku olu na vidiyo nwere ndepụta ozugbo, a na-atụgharị ka ị na-ekwu.', ['Pịa ekwentị ma ọ bụ igwefoto n\'elu mkparịta ụka.', 'Bọtịnụ na-ese n\'elu na-achịkwa igwe okwu, igwefoto, mgbachi na njedebe.', 'N\'oku olu, pịa igwefoto iji gbanwee gaa vidiyo.']],
      ['Otu', 'Mkparịta ụka na oku otu, onye ọ bụla na-agụ n\'asụsụ ya.', ['Pịa Otu ọhụrụ na Mkparịta ụka.', 'Tinye mmadụ n\'oku site n\'elu aka nri.', 'Ndị nchịkwa na-akwado arịrịọ ma na-achịkwa ndị otu.']],
      ['Mkparịta ụka zoro ezo', 'Zoo mkparịta ụka nzuzo n\'azụ ahịrịokwu nzuzo.', ['Dọkpụ mkparịta ụka gaa n\'aka ekpe wee pịa Zoo.', 'Tọọ ahịrịokwu nzuzo na Mkparịta ụka zoro ezo.', 'Dee ahịrịokwu ahụ na nchọta iji hụ ha.']],
      ['Nchebe', 'A na-egbochi foto ihuenyo na ndekọ ya, a na-agwakwa onye nke ọzọ ma mmadụ nwaa.', ['Ọ dịghị ihe ị ga-agbanye: e chebere mkparịta ụka niile.', 'Ọ bụrụ na ị nwaa iwere mkparịta ụka, onye nke ọzọ ga-anata ọkwa.', 'E zoro oku site na njedebe ruo njedebe.']],
      ['Egwuregwu', 'Egwuregwu mbụ nwere ụtọ Naịjirịa, naanị gị ma ọ bụ ya na ndị enyi.', ['Mepee Egwuregwu site na ọkọlọtọ Ụlọ.', 'Gwuo n\'enweghị ịntanetị ma ọ bụ kpọọ enyi.', 'Hụ ọkwa gị na bọọdụ akara.']],
      ['Kredit na TapConnect', 'Kredit na-akwụ ụgwọ ọrụ AI; TapConnect na-achọta ndị nọ gị nso.', ['Hụ ego gị na Ntọala, Kredit.', 'Kesaa kredit site na mkparịta ụka enyi.', 'Mepee TapConnect iji zute ndị nọ nso.']],
    ],
    faqs: [
      ['Gịnị mere m ji ahụ ederede abụọ n\'ozi?', 'Nke dị n\'elu bụ ihe onye zitere dere; nke dị n\'okpuru ahịrị bụ ntụgharị n\'asụsụ gị.'],
      ['Enwere m ike ịgbanwe asụsụ otu ozi?', 'Ee. Pịa asụsụ n\'okpuru ozi ahụ wee họrọ ọzọ. Olu ịgụ na-eso ya.'],
      ['Ntụgharị anaghị egosi.', 'Lelee na ntụgharị gbanyere, na ị nọ n\'ịntanetị, nakwa na kredit fọdụrụ gị.'],
      ['Echefuru m ahịrịokwu nzuzo m.', 'Mepee Mkparịta ụka zoro ezo wee pịa Echefuru m ahịrịokwu. A ga-egosi mkparịta ụka ndị ahụ ma wepụ ahịrịokwu ahụ.'],
      ['Gịnị mere m enweghị ike iwere foto ihuenyo?', 'ChatWazobia na-egbochi ya iji chebe mkparịta ụka. A na-agwa onye nke ọzọ ma mmadụ nwaa.'],
      ['Ha anaghị anụ m n\'oku.', 'Kwe ka ChatWazobia jiri igwe okwu na ntọala ekwentị, ma hụ na ị gbachighị nkịtị.'],
      ['Kedu ka m si agbanwe Aunty na Uncle Sabi?', 'Pịa taabụ Sabi ugboro abụọ, ma ọ bụ họrọ n\'ime onye inyeaka.'],
      ['Kedu ka m ga-esi hụ ntuziaka a ọzọ?', 'Pịa okirikiri ntuziaka na Ụlọ, ma ọ bụ Ntọala, Enyemaka.'],
    ],
  },
  ha: {
    overview:
      'ChatWazobia na ba ka damar rubutu, magana da kira da harshenka, yayin da ɗayan ke karantawa da jin nasa. Kowane saƙo yana zuwa ta hanyoyi biyu: kalmomin da aka aika da fassararsu.',
    features: [
      ['Hirarraki da aka fassara', 'Saƙonnin da ka karɓa suna nuna na asali da fassara zuwa harshenka.', ['Buɗe hira ka kunna fassara daga maɓallin harshe.', 'Taɓa harshe a kan saƙo don karanta shi da wani harshe.', 'Zaɓi harshenka a Saituna, Harshen fassara.']],
      ['Saƙon murya', 'Naɗi saƙon murya; ana rubuta shi kuma a fassara shi ga mai saurare.', ['Riƙe makirufo a cikin hira ka yi magana.', 'Ja sama zuwa makulli don ci gaba ba tare da riƙewa ba.', 'Saki, ko taɓa aika.']],
      ['Ji shi da murya', 'Muryar AI za ta iya karanta kowace fassara, da harshen da ka zaɓa.', ['Taɓa lasifika a kan saƙon da aka fassara.', 'Canza harshen saƙon tukuna don jin sa da wannan harshe.', 'Zaɓi muryar Uncle ko Aunty a Saituna.']],
      ['Aunty da Uncle Sabi', 'Mataimakinka na AI yana amsawa, fassara da bayani, ta rubutu ko murya.', ['Buɗe shafin Sabi a ƙasan Gida.', 'Taɓa shafin Sabi sau biyu don sauyawa tsakanin Aunty da Uncle.', 'Rubuta ko riƙe makirufo.']],
      ['Kira', 'Kiran murya da bidiyo da rubutun ƙasa kai tsaye, ana fassarawa yayin da kake magana.', ['Taɓa waya ko kyamara a saman hira.', 'Maɓallin da ke shawagi yana sarrafa lasifika, kyamara, shiru da ƙarewa.', 'A kiran murya, taɓa kyamara don komawa bidiyo.']],
      ['Ƙungiyoyi', 'Hirarraki da kiran ƙungiya, kowane ɗan ƙungiya yana karantawa da harshensa.', ['Taɓa Sabuwar ƙungiya a Hirarraki.', 'Ƙara mutane a kira daga saman dama.', 'Shugabanni suna amincewa da buƙatu kuma suna sarrafa membobi.']],
      ['Hirarrakin ɓoye', 'Ɓoye hirarrakin sirri a bayan kalmar sirri.', ['Ja hira hagu ka taɓa Ɓoye.', 'Saita kalmar sirri a Hirarrakin ɓoye.', 'Rubuta kalmar a binciken hira don ganin su.']],
      ['Kariya', 'An hana ɗaukar hoton allo da naɗar sa, kuma ana sanar da ɗayan idan wani ya gwada.', ['Babu abin da za ka kunna: ana kare kowace hira.', 'Idan ka gwada ɗaukar hira, ɗayan zai sami sanarwa.', 'Kira suna da ɓoyewa daga ƙarshe zuwa ƙarshe.']],
      ['Wasanni', 'Wasanni na asali masu ɗanɗanon Najeriya, kai kaɗai ko tare da abokai.', ['Buɗe Wasanni daga tutar Gida.', 'Yi wasa ba tare da intanet ba ko gayyaci aboki.', 'Duba matsayinka a allon maki.']],
      ['Kiredit da TapConnect', 'Kiredit suna biyan ayyukan AI; TapConnect yana nemo mutane kusa da kai.', ['Duba ma\'aunin ka a Saituna, Kiredit.', 'Raba kiredit daga hirar aboki.', 'Buɗe TapConnect don haɗuwa da mutane kusa.']],
    ],
    faqs: [
      ['Me yasa nake ganin rubutu biyu a saƙo?', 'Na sama shi ne abin da mai aikawa ya rubuta; na ƙarƙashin layi fassara ce zuwa harshenka.'],
      ['Zan iya canza harshen saƙo ɗaya?', 'Eh. Taɓa harshe a ƙarƙashin saƙon ka zaɓi wani. Muryar karatu tana bin sa.'],
      ['Fassara ba ta nunawa.', 'Tabbatar fassara tana kunne, kana kan intanet, kuma kana da sauran kiredit.'],
      ['Na manta kalmar sirrina.', 'Buɗe Hirarrakin ɓoye ka taɓa Na manta kalma. Za a bayyana hirarrakin kuma a cire kalmar.'],
      ['Me yasa ba zan iya ɗaukar hoton allo ba?', 'ChatWazobia na hana ɗaukar allo don kare hirarraki. Ana sanar da ɗayan idan wani ya gwada.'],
      ['Ba sa jina a kira.', 'Ba ChatWazobia izinin makirufo a saitunan waya, kuma ka tabbata ba ka yi shiru ba.'],
      ['Ta yaya zan sauya Aunty da Uncle Sabi?', 'Taɓa shafin Sabi sau biyu, ko zaɓi a cikin mataimaki.'],
      ['Ta yaya zan sake ganin wannan jagora?', 'Taɓa da\'irar jagora a Gida, ko Saituna, Taimako.'],
    ],
  },
  pcm: {
    overview:
      'ChatWazobia dey make you write, talk and call for your own language while the other person dey read and hear their own. Every message dey land two ways: the words wey dem send, and the translation.',
    features: [
      ['Translated chats', 'Message wey you receive dey show the original plus translation for your language.', ['Open chat, then on translation from the language button.', 'Tap the language for any message to read am for another language.', 'Set your language for Settings, Translation language.']],
      ['Voice notes', 'Record voice note; e go write am out and translate am for who dey listen.', ['Hold the mic for chat and talk.', 'Slide go the lock make you continue without holding.', 'Leave am, or tap send.']],
      ['Hear am loud', 'AI voice fit read any translation, for the language wey you pick.', ['Tap the speaker for translated message.', 'Change the message language first to hear am for that language.', 'Pick Uncle or Aunty voice for Settings.']],
      ['Aunty and Uncle Sabi', 'Your AI helper dey answer, translate and explain, by text or voice.', ['Open the Sabi tab for bottom of Home.', 'Double-tap the Sabi tab to change between Aunty and Uncle.', 'Type or hold the mic.']],
      ['Calls', 'Voice and video call with live captions, dem dey translate as you dey talk.', ['Tap phone or camera for top of chat.', 'The floating button dey control speaker, camera, mute and end.', 'For voice call, tap camera to change am to video.']],
      ['Groups', 'Group chat and group call, everybody dey read for their own language.', ['Tap New group for Chats.', 'Add people to call from top right.', 'Admins dey approve request and manage members.']],
      ['Hidden chats', 'Hide private chat behind secret phrase wey only you sabi.', ['Swipe chat go left and tap Hide.', 'Set secret phrase for Hidden chats.', 'Type the phrase for chat search to see dem.']],
      ['Privacy shield', 'Screenshot and screen recording no dey work, and the other person go know if person try.', ['Nothing to on: e dey protect every chat.', 'If you try capture chat, the other person go get notice.', 'Calls dey encrypted end to end.']],
      ['Games', 'Original games wey get Naija flavour, alone or with friends.', ['Open Games from the Home banner.', 'Play offline or invite friend.', 'Check your rank for scoreboard.']],
      ['Credits and TapConnect', 'Credits dey pay for AI features; TapConnect dey find people near you.', ['Check your balance for Settings, Credits.', 'Share credits from friend chat.', 'Open TapConnect to meet people nearby.']],
    ],
    faqs: [
      ['Why I dey see two text for one message?', 'The top one na wetin sender write; the one under the line na translation for your language.'],
      ['I fit change language for one message?', 'Yes. Tap the language under the message and pick another one. The voice go follow am.'],
      ['Translation no dey show.', 'Check say translation dey on, say you dey online, and say credits still remain.'],
      ['I forget my secret phrase.', 'Open Hidden chats and tap Forgot phrase. The chats go show again and the phrase go comot.'],
      ['Why I no fit screenshot?', 'ChatWazobia dey block screen capture to protect everybody chat. The other person go know if person try.'],
      ['Dem no dey hear me for call.', 'Allow ChatWazobia use mic for your phone settings, and check say you no mute.'],
      ['How I go change Aunty and Uncle Sabi?', 'Double-tap the Sabi tab, or choose inside the assistant.'],
      ['How I go see this guide again?', 'Tap the guide circle for Home, or Settings, Help.'],
    ],
  },
};


/** Newer descriptions and answers (calls, translation, privacy), laid over the originals. */
const UPDATES: Record<string, { features: Record<number, [string, string[]]>; faqs: [string, string][] }> = {
  en: { features: { 0: ["Messages you receive show the original and a translation, into any of 300+ languages and dialects.", ["Open a chat, tap the three dots and turn on Translate.", "Tap Translate to… to switch the whole chat's language; use the flags to find Nigerian, Ghanaian, South African, Cameroonian, Beninese and more.", "Tap the language chip under a received message to read just that one in another language."]], 4: ["Voice and video calls with live captions, quick reactions and screen sharing.", ["Tap the phone or camera at the top of a chat.", "The floating button holds speaker, camera, mute and end; on a voice call it switches to video.", "Tap the three dots in a call to react, share your screen (Android), flip the camera or add people."]], 5: ["Group chats and group calls: six people on screen, everyone else in a tray.", ["Tap New group in Chats and pick members.", "In a call, tap \"more in the call\" to open the tray, then tap someone to watch them.", "Admins can approve requests and manage members."]], 7: ["Screenshots and screen recordings are blocked, and if someone tries, everyone in the chat sees a notice.", ["Nothing to switch on: it protects every chat.", "A try leaves a notice in the chat and alerts the others.", "Calls are encrypted end to end."]] }, faqs: [["Why can't I see a shared screen?", "Screen sharing works from Android phones on the newest app version. iPhones can watch a shared screen but cannot share yet."], ["Why can I only translate messages I received?", "Your own messages are already in your words; the people you send them to translate them into theirs."]] },
  fr: { features: { 0: ["Les messages reçus montrent l'original et une traduction, dans plus de 300 langues et dialectes.", ["Ouvrez une discussion, touchez les trois points et activez Traduire.", "Touchez Traduire en… pour changer la langue de toute la discussion ; les drapeaux aident à trouver le Nigeria, le Ghana, l'Afrique du Sud, le Cameroun, le Bénin et d'autres.", "Touchez la langue sous un message reçu pour lire celui-ci dans une autre langue."]], 4: ["Appels audio et vidéo avec sous-titres en direct, réactions rapides et partage d'écran.", ["Touchez le téléphone ou la caméra en haut d'une discussion.", "Le bouton flottant gère haut-parleur, caméra, micro et fin ; en audio, il passe en vidéo.", "Touchez les trois points pendant l'appel pour réagir, partager l'écran (Android), retourner la caméra ou ajouter des personnes."]], 5: ["Discussions et appels de groupe : six personnes à l'écran, les autres dans un plateau.", ["Touchez Nouveau groupe dans Discussions.", "En appel, touchez « autres dans l'appel » pour ouvrir le plateau, puis une personne pour la voir.", "Les admins valident les demandes et gèrent les membres."]], 7: ["Captures et enregistrements d'écran sont bloqués ; en cas de tentative, tout le monde voit un avis dans la discussion.", ["Rien à activer : chaque discussion est protégée.", "Une tentative laisse un avis dans la discussion et prévient les autres.", "Les appels sont chiffrés de bout en bout."]] }, faqs: [["Pourquoi je ne vois pas l'écran partagé ?", "Le partage d'écran se fait depuis Android avec la dernière version. L'iPhone peut voir un écran partagé mais pas encore partager."], ["Pourquoi je ne traduis que les messages reçus ?", "Vos messages sont déjà dans vos mots ; vos destinataires les traduisent dans les leurs."]] },
  es: { features: { 0: ["Los mensajes recibidos muestran el original y una traducción, a más de 300 idiomas y dialectos.", ["Abre un chat, toca los tres puntos y activa Traducir.", "Toca Traducir a… para cambiar el idioma de todo el chat; las banderas ayudan a encontrar Nigeria, Ghana, Sudáfrica, Camerún, Benín y más.", "Toca el idioma bajo un mensaje recibido para leer solo ese en otro idioma."]], 4: ["Llamadas de voz y video con subtítulos en vivo, reacciones rápidas y pantalla compartida.", ["Toca el teléfono o la cámara arriba en un chat.", "El botón flotante tiene altavoz, cámara, silencio y colgar; en voz, pasa a video.", "Toca los tres puntos en la llamada para reaccionar, compartir pantalla (Android), girar la cámara o añadir personas."]], 5: ["Chats y llamadas de grupo: seis personas en pantalla y el resto en una bandeja.", ["Toca Nuevo grupo en Chats.", "En la llamada, toca «más en la llamada» para abrir la bandeja y toca a alguien para verlo.", "Los admins aprueban solicitudes y gestionan miembros."]], 7: ["Las capturas y grabaciones se bloquean; si alguien lo intenta, todos ven un aviso en el chat.", ["No hay que activar nada: protege todos los chats.", "Un intento deja un aviso en el chat y avisa a los demás.", "Las llamadas van cifradas de extremo a extremo."]] }, faqs: [["¿Por qué no veo la pantalla compartida?", "Se comparte desde Android con la última versión. El iPhone puede ver una pantalla compartida, pero aún no compartir."], ["¿Por qué solo traduzco mensajes recibidos?", "Tus mensajes ya están en tus palabras; quienes los reciben los traducen a las suyas."]] },
  de: { features: { 0: ["Empfangene Nachrichten zeigen das Original und eine Übersetzung, in über 300 Sprachen und Dialekte.", ["Öffne einen Chat, tippe auf die drei Punkte und schalte Übersetzen ein.", "Tippe auf Übersetzen in…, um die Sprache des ganzen Chats zu wechseln; Flaggen helfen bei Nigeria, Ghana, Südafrika, Kamerun, Benin und mehr.", "Tippe auf die Sprache unter einer empfangenen Nachricht, um nur sie anders zu lesen."]], 4: ["Sprach- und Videoanrufe mit Live-Untertiteln, schnellen Reaktionen und Bildschirmfreigabe.", ["Tippe oben im Chat auf Telefon oder Kamera.", "Die schwebende Taste hat Lautsprecher, Kamera, Stumm und Auflegen; im Sprachanruf wechselt sie zu Video.", "Tippe im Anruf auf die drei Punkte, um zu reagieren, den Bildschirm zu teilen (Android), die Kamera zu drehen oder Leute hinzuzufügen."]], 5: ["Gruppenchats und -anrufe: sechs Personen im Bild, alle anderen in einer Leiste.", ["Tippe in Chats auf Neue Gruppe.", "Tippe im Anruf auf „weitere im Anruf“, dann auf eine Person, um sie zu sehen.", "Admins bestätigen Anfragen und verwalten Mitglieder."]], 7: ["Screenshots und Aufnahmen sind gesperrt; bei einem Versuch sehen alle im Chat einen Hinweis.", ["Nichts einzuschalten: jeder Chat ist geschützt.", "Ein Versuch hinterlässt einen Hinweis im Chat und benachrichtigt die anderen.", "Anrufe sind Ende-zu-Ende verschlüsselt."]] }, faqs: [["Warum sehe ich den geteilten Bildschirm nicht?", "Teilen geht von Android-Handys mit der neuesten Version. iPhones können zusehen, aber noch nicht teilen."], ["Warum kann ich nur empfangene Nachrichten übersetzen?", "Deine Nachrichten sind schon in deinen Worten; die Empfänger übersetzen sie in ihre."]] },
  yo: { features: { 0: ["Ìfiránṣẹ́ tí o gbà ń fi ọ̀rọ̀ àkọ́kọ́ àti ìtumọ̀ hàn, sí èdè àti ẹ̀ka-èdè tó ju 300 lọ.", ["Ṣí ìjíròrò, tẹ àmì mẹ́ta kí o tan Túmọ̀.", "Tẹ Túmọ̀ sí… láti yí èdè gbogbo ìjíròrò padà; àsíá ń ràn ọ́ lọ́wọ́ láti rí Nàìjíríà, Gánà, Gúúsù Áfíríkà, Kamẹrúùnù, Bẹ̀nẹ̀ àti àwọn míì.", "Tẹ èdè lábẹ́ ìfiránṣẹ́ tí o gbà láti kà á ní èdè míì."]], 4: ["Ìpè ohùn àti fídíò pẹ̀lú àkọlé lẹ́sẹ̀kẹsẹ̀, ìfèsì kíákíá àti pínpín ojú-ìbòjú.", ["Tẹ fóònù tàbí kámẹ́rà lókè ìjíròrò.", "Bọ́tìnnì tó ń léfòó ní agbóhùnsókè, kámẹ́rà, ìdákẹ́ àti ìparí; nínú ìpè ohùn ó ń yí sí fídíò.", "Tẹ àmì mẹ́ta nínú ìpè láti fèsì, pín ojú-ìbòjú (Android), yí kámẹ́rà tàbí fi ènìyàn kún un."]], 5: ["Ìjíròrò àti ìpè ẹgbẹ́: ènìyàn mẹ́fà lójú-ìbòjú, àwọn tó kù nínú àpótí.", ["Tẹ Ẹgbẹ́ tuntun nínú Ìjíròrò.", "Nínú ìpè, tẹ \"àwọn míì nínú ìpè\" kí o tẹ ẹnìkan láti wò ó.", "Àwọn alákòóso ń fọwọ́ sí ìbéèrè."]], 7: ["A dí àwòrán ojú-ìbòjú àti ìgbàsílẹ̀ lọ́wọ́; bí ẹnìkan bá gbìyànjú, gbogbo ènìyàn nínú ìjíròrò yóò rí ìkìlọ̀.", ["Kò sí ohun tí o ní láti tan.", "Ìgbìyànjú kan ń fi ìkìlọ̀ sílẹ̀ nínú ìjíròrò ó sì ń sọ fún àwọn míì.", "Ìpè ní ààbò láti òpin dé òpin."]] }, faqs: [["Kí ló dé tí n kò rí ojú-ìbòjú tí wọ́n pín?", "Pínpín ń ṣiṣẹ́ láti fóònù Android pẹ̀lú ẹ̀yà tuntun. iPhone lè wò ó ṣùgbọ́n kò tíì lè pín."], ["Kí ló dé tí mo lè túmọ̀ ìfiránṣẹ́ tí mo gbà nìkan?", "Ìfiránṣẹ́ rẹ ti wà ní ọ̀rọ̀ rẹ; àwọn tí o fi ránṣẹ́ sí ló ń túmọ̀ rẹ̀."]] },
  ig: { features: { 0: ["Ozi ị natara na-egosi nke mbụ na ntụgharị, gaa n'asụsụ na olumba karịrị 300.", ["Mepee mkparịta ụka, pịa ntụpọ atọ wee gbanye Tụgharịa.", "Pịa Tụgharịa gaa… iji gbanwee asụsụ mkparịta ụka niile; ọkọlọtọ na-enyere gị ịchọta Naịjirịa, Ghana, South Africa, Kameroon, Benin na ndị ọzọ.", "Pịa asụsụ n'okpuru ozi ị natara iji gụọ ya n'asụsụ ọzọ."]], 4: ["Oku olu na vidiyo nwere ndepụta ozugbo, mmeghachi ngwa ngwa na ịkesa ihuenyo.", ["Pịa ekwentị ma ọ bụ igwefoto n'elu mkparịta ụka.", "Bọtịnụ na-ese n'elu nwere igwe okwu, igwefoto, mgbachi na njedebe.", "Pịa ntụpọ atọ n'oku iji meghachi, kesaa ihuenyo (Android), tụgharịa igwefoto ma ọ bụ tinye mmadụ."]], 5: ["Mkparịta ụka na oku otu: mmadụ isii na ihuenyo, ndị ọzọ n'ime trey.", ["Pịa Otu ọhụrụ na Mkparịta ụka.", "N'oku, pịa \"ndị ọzọ nọ n'oku\" wee pịa mmadụ iji lee ya.", "Ndị nchịkwa na-akwado arịrịọ."]], 7: ["A na-egbochi foto ihuenyo na ndekọ; ọ bụrụ na mmadụ nwaa, onye ọ bụla na mkparịta ụka ga-ahụ ọkwa.", ["Ọ dịghị ihe ị ga-agbanye.", "Nnwale na-ahapụ ọkwa na mkparịta ụka ma gwa ndị ọzọ.", "E zoro oku site na njedebe ruo njedebe."]] }, faqs: [["Gịnị mere m anaghị ahụ ihuenyo e kesara?", "Ịkesa na-arụ ọrụ site na ekwentị Android nwere ụdị ọhụrụ. iPhone nwere ike ilele mana ọ ka enweghị ike ikesa."], ["Gịnị mere m ji tụgharịa naanị ozi m natara?", "Ozi gị dị n'okwu gị; ndị ị zitere na-atụgharị ya n'asụsụ ha."]] },
  ha: { features: { 0: ["Saƙonnin da ka karɓa suna nuna na asali da fassara, zuwa harsuna da yaruka sama da 300.", ["Buɗe hira, taɓa ɗigo uku ka kunna Fassara.", "Taɓa Fassara zuwa… don canza harshen hirar duka; tutoci suna taimaka maka samun Najeriya, Ghana, Afirka ta Kudu, Kamaru, Benin da sauransu.", "Taɓa harshe ƙarƙashin saƙon da ka karɓa don karanta shi da wani harshe."]], 4: ["Kiran murya da bidiyo tare da rubutun ƙasa kai tsaye, martani cikin sauri da raba allo.", ["Taɓa waya ko kyamara a saman hira.", "Maɓallin da ke shawagi yana da lasifika, kyamara, shiru da ƙarewa.", "Taɓa ɗigo uku a kira don mayar da martani, raba allo (Android), juya kyamara ko ƙara mutane."]], 5: ["Hirarraki da kiran ƙungiya: mutane shida a allo, sauran a cikin tire.", ["Taɓa Sabuwar ƙungiya a Hirarraki.", "A kira, taɓa \"ƙarin a cikin kira\" sannan ka taɓa mutum don kallonsa.", "Shugabanni suna amincewa da buƙatu."]], 7: ["An hana ɗaukar hoton allo da naɗa; idan wani ya gwada, kowa a hirar zai ga sanarwa.", ["Babu abin da za ka kunna.", "Gwaji yana barin sanarwa a hira kuma yana sanar da sauran.", "Kira suna da ɓoyewa daga ƙarshe zuwa ƙarshe."]] }, faqs: [["Me yasa ba na ganin allon da aka raba?", "Ana raba allo daga wayar Android mai sabon siga. iPhone na iya kallo amma ba zai iya rabawa ba tukuna."], ["Me yasa sai saƙonnin da na karɓa kawai nake fassarawa?", "Saƙonninka suna cikin kalmominka; waɗanda ka aika wa su ke fassara su zuwa nasu."]] },
  pcm: { features: { 0: ["Message wey you receive dey show the original plus translation, for over 300 languages and dialects.", ["Open chat, tap the three dots and on Translate.", "Tap Translate to… to change the whole chat language; the flags go help you find Naija, Ghana, South Africa, Cameroon, Benin and more.", "Tap the language under message wey you receive to read only that one for another language."]], 4: ["Voice and video call with live captions, quick reactions and screen sharing.", ["Tap phone or camera for top of chat.", "The floating button get speaker, camera, mute and end; for voice call e fit change to video.", "Tap the three dots for call to react, share screen (Android), flip camera or add people."]], 5: ["Group chat and group call: six people for screen, the rest dey inside tray.", ["Tap New group for Chats.", "For call, tap \"more dey the call\" then tap person to watch am.", "Admins dey approve request."]], 7: ["Screenshot and screen recording no dey work; if person try, everybody for the chat go see notice.", ["Nothing to on: e dey protect every chat.", "Any try go leave notice for the chat and tell the others.", "Calls dey encrypted end to end."]] }, faqs: [["Why I no fit see the shared screen?", "Screen sharing dey work from Android phone wey get the newest app. iPhone fit watch but e never fit share."], ["Why I fit translate only message wey I receive?", "Your own message don already dey your words; the people wey you send am go translate am to their own."]] },
};

function build(raw: Raw, code: string): GuideContent {
  return {
    overview: raw.overview,
    features: raw.features.map(([title, body, steps], index) => {
      const newer = UPDATES[code]?.features[index];
      return { icon: ICONS[index] ?? 'translate', title, body: newer?.[0] ?? body, steps: newer?.[1] ?? steps };
    }),
    faqs: [...raw.faqs, ...(UPDATES[code]?.faqs ?? [])].map(([q, a]) => ({ q, a })),
  };
}

const BUILT: Record<string, GuideContent> = Object.fromEntries(Object.entries(RAW).map(([code, raw]) => [code, build(raw, code)]));

/** The guide in the app's language, falling back to English. */
export function guideFor(language: string): GuideContent {
  return BUILT[language] ?? BUILT[language.split('-')[0] ?? ''] ?? BUILT.en!;
}
