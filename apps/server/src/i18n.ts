import type { Request } from 'express';
import { CHARACTERS, localizeAchievement, localizeCharacter, localizeFood, localizeGame } from '@pawbit/engine';
import type { DB } from './db';

export type Locale = 'en' | 'fi' | 'tr' | 'de' | 'fr' | 'es';
export const LOCALES: Locale[] = ['en', 'fi', 'tr', 'de', 'fr', 'es'];

export function normalizeLocale(input: string | null | undefined): Locale {
  const code = (input || 'en').trim().toLowerCase().slice(0, 2);
  return (LOCALES as string[]).includes(code) ? (code as Locale) : 'en';
}

/** Static source strings (keyed by exact English message) -> [fi, tr, de, fr, es]. */
const S: Record<string, [string, string, string, string, string]> = {
  'Too many requests. Please slow down a little.': [
    'Liian monta pyyntöä. Hidasta hetkeksi.', 'Çok fazla istek. Lütfen biraz yavaşlayın.', 'Zu viele Anfragen. Bitte etwas langsamer.', 'Trop de requêtes. Veuillez ralentir un peu.', 'Demasiadas solicitudes. Ve un poco más despacio.',
  ],
  'Unknown analytics event.': ['Tuntematon analytiikkatapahtuma.', 'Bilinmeyen analiz olayı.', 'Unbekanntes Analyseereignis.', 'Événement d’analyse inconnu.', 'Evento de analítica desconocido.'],
  'Not found.': ['Ei löytynyt.', 'Bulunamadı.', 'Nicht gefunden.', 'Introuvable.', 'No encontrado.'],
  'The PAWBIT API is running. Start the web app with "npm run dev" or build it with "npm run build:web".': [
    'PAWBIT API on käynnissä. Käynnistä verkkosovellus komennolla "npm run dev" tai rakenna se komennolla "npm run build:web".',
    'PAWBIT API çalışıyor. Web uygulamasını "npm run dev" ile başlatın veya "npm run build:web" ile derleyin.',
    'Die PAWBIT-API läuft. Starte die Web-App mit "npm run dev" oder baue sie mit "npm run build:web".',
    'L’API PAWBIT est en cours d’exécution. Lancez l’application web avec « npm run dev » ou compilez-la avec « npm run build:web ».',
    'La API de PAWBIT está en funcionamiento. Inicia la aplicación web con "npm run dev" o compílala con "npm run build:web".',
  ],
  'That already exists.': ['Se on jo olemassa.', 'Bu zaten mevcut.', 'Das existiert bereits.', 'Cela existe déjà.', 'Eso ya existe.'],
  'Request body is too large.': ['Pyynnön sisältö on liian suuri.', 'İstek gövdesi çok büyük.', 'Der Anfragetext ist zu groß.', 'Le corps de la requête est trop volumineux.', 'El cuerpo de la solicitud es demasiado grande.'],
  'Invalid JSON body.': ['Virheellinen JSON-sisältö.', 'Geçersiz JSON gövdesi.', 'Ungültiger JSON-Inhalt.', 'Corps JSON non valide.', 'Cuerpo JSON no válido.'],
  'Unsupported request encoding.': ['Pyynnön koodausta ei tueta.', 'Desteklenmeyen istek kodlaması.', 'Nicht unterstützte Anfragekodierung.', 'Encodage de requête non pris en charge.', 'Codificación de solicitud no compatible.'],
  'Something went wrong on our side. Please try again.': ['Jokin meni pieleen meillä. Yritä uudelleen.', 'Bizim tarafımızda bir sorun oluştu. Lütfen tekrar deneyin.', 'Auf unserer Seite ist etwas schiefgelaufen. Bitte versuche es erneut.', 'Un problème est survenu de notre côté. Veuillez réessayer.', 'Algo salió mal por nuestra parte. Inténtalo de nuevo.'],
  'Please sign in to continue.': ['Kirjaudu sisään jatkaaksesi.', 'Devam etmek için lütfen giriş yapın.', 'Bitte melde dich an, um fortzufahren.', 'Veuillez vous connecter pour continuer.', 'Inicia sesión para continuar.'],
  'Administrator access is required.': ['Ylläpitäjän käyttöoikeus vaaditaan.', 'Yönetici erişimi gerekli.', 'Administratorzugriff ist erforderlich.', 'Un accès administrateur est requis.', 'Se requiere acceso de administrador.'],
  'Missing request origin.': ['Pyynnön alkuperä puuttuu.', 'İstek kaynağı eksik.', 'Ursprung der Anfrage fehlt.', 'Origine de la requête manquante.', 'Falta el origen de la solicitud.'],
  'Request origin is not allowed.': ['Pyynnön alkuperää ei sallita.', 'İstek kaynağına izin verilmiyor.', 'Der Ursprung der Anfrage ist nicht erlaubt.', 'L’origine de la requête n’est pas autorisée.', 'El origen de la solicitud no está permitido.'],
  'Invalid request.': ['Virheellinen pyyntö.', 'Geçersiz istek.', 'Ungültige Anfrage.', 'Requête non valide.', 'Solicitud no válida.'],
  'Pet not found.': ['Lemmikkiä ei löytynyt.', 'Evcil hayvan bulunamadı.', 'Tier nicht gefunden.', 'Compagnon introuvable.', 'Mascota no encontrada.'],
  'Enter a valid email address.': ['Anna kelvollinen sähköpostiosoite.', 'Geçerli bir e-posta adresi girin.', 'Gib eine gültige E-Mail-Adresse ein.', 'Saisissez une adresse e-mail valide.', 'Introduce una dirección de correo válida.'],
  'Password must have at least 10 characters.': ['Salasanassa on oltava vähintään 10 merkkiä.', 'Şifre en az 10 karakter olmalıdır.', 'Das Passwort muss mindestens 10 Zeichen haben.', 'Le mot de passe doit contenir au moins 10 caractères.', 'La contraseña debe tener al menos 10 caracteres.'],
  'Password is too long.': ['Salasana on liian pitkä.', 'Şifre çok uzun.', 'Das Passwort ist zu lang.', 'Le mot de passe est trop long.', 'La contraseña es demasiado larga.'],
  'Choose a stronger password.': ['Valitse vahvempi salasana.', 'Daha güçlü bir şifre seçin.', 'Wähle ein stärkeres Passwort.', 'Choisissez un mot de passe plus fort.', 'Elige una contraseña más segura.'],
  'Too many sign-up attempts. Please wait a little.': ['Liian monta rekisteröitymisyritystä. Odota hetki.', 'Çok fazla kayıt denemesi. Lütfen biraz bekleyin.', 'Zu viele Registrierungsversuche. Bitte warte einen Moment.', 'Trop de tentatives d’inscription. Veuillez patienter un peu.', 'Demasiados intentos de registro. Espera un poco.'],
  'You must accept the Terms of Service.': ['Sinun on hyväksyttävä käyttöehdot.', 'Kullanım Şartlarını kabul etmelisiniz.', 'Du musst die Nutzungsbedingungen akzeptieren.', 'Vous devez accepter les Conditions d’utilisation.', 'Debes aceptar los Términos del servicio.'],
  'You must accept the Privacy Policy.': ['Sinun on hyväksyttävä tietosuojaseloste.', 'Gizlilik Politikasını kabul etmelisiniz.', 'Du musst die Datenschutzerklärung akzeptieren.', 'Vous devez accepter la Politique de confidentialité.', 'Debes aceptar la Política de privacidad.'],
  'Confirm your age group to create an account.': ['Vahvista ikäryhmäsi tilin luomiseksi.', 'Hesap oluşturmak için yaş grubunuzu onaylayın.', 'Bestätige deine Altersgruppe, um ein Konto zu erstellen.', 'Confirmez votre tranche d’âge pour créer un compte.', 'Confirma tu grupo de edad para crear una cuenta.'],
  'A parent or guardian must agree to the Terms and Privacy Policy for users aged 13 to 15.': ['Huoltajan on hyväksyttävä käyttöehdot ja tietosuojaseloste 13–15-vuotiaille.', '13-15 yaş arası kullanıcılar için bir ebeveyn veya vasi Kullanım Şartları ve Gizlilik Politikasını kabul etmelidir.', 'Für Nutzer im Alter von 13 bis 15 Jahren müssen ein Elternteil oder Erziehungsberechtigter den Nutzungsbedingungen und der Datenschutzerklärung zustimmen.', 'Pour les utilisateurs âgés de 13 à 15 ans, un parent ou tuteur doit accepter les Conditions d’utilisation et la Politique de confidentialité.', 'Para usuarios de 13 a 15 años, un padre, madre o tutor debe aceptar los Términos del servicio y la Política de privacidad.'],
  'An account with this email already exists.': ['Tällä sähköpostilla on jo tili.', 'Bu e-posta ile zaten bir hesap var.', 'Ein Konto mit dieser E-Mail existiert bereits.', 'Un compte avec cet e-mail existe déjà.', 'Ya existe una cuenta con este correo.'],
  'Too many sign-in attempts. Please wait a little.': ['Liian monta kirjautumisyritystä. Odota hetki.', 'Çok fazla giriş denemesi. Lütfen biraz bekleyin.', 'Zu viele Anmeldeversuche. Bitte warte einen Moment.', 'Trop de tentatives de connexion. Veuillez patienter un peu.', 'Demasiados intentos de inicio de sesión. Espera un poco.'],
  'Email or password is not correct.': ['Sähköposti tai salasana ei ole oikein.', 'E-posta veya şifre doğru değil.', 'E-Mail oder Passwort ist nicht korrekt.', 'L’e-mail ou le mot de passe est incorrect.', 'El correo o la contraseña no son correctos.'],
  'This account has been disabled.': ['Tämä tili on poistettu käytöstä.', 'Bu hesap devre dışı bırakıldı.', 'Dieses Konto wurde deaktiviert.', 'Ce compte a été désactivé.', 'Esta cuenta ha sido desactivada.'],
  'This verification link is invalid or has expired.': ['Tämä vahvistuslinkki on virheellinen tai vanhentunut.', 'Bu doğrulama bağlantısı geçersiz veya süresi dolmuş.', 'Dieser Bestätigungslink ist ungültig oder abgelaufen.', 'Ce lien de vérification est invalide ou a expiré.', 'Este enlace de verificación no es válido o ha caducado.'],
  'Email verified. Thank you!': ['Sähköposti vahvistettu. Kiitos!', 'E-posta doğrulandı. Teşekkürler!', 'E-Mail bestätigt. Vielen Dank!', 'E-mail vérifié. Merci !', 'Correo verificado. ¡Gracias!'],
  'Please wait a little before requesting another email.': ['Odota hetki ennen uuden sähköpostin pyytämistä.', 'Yeni bir e-posta istemeden önce lütfen biraz bekleyin.', 'Bitte warte einen Moment, bevor du eine weitere E-Mail anforderst.', 'Veuillez patienter un peu avant de demander un autre e-mail.', 'Espera un poco antes de solicitar otro correo.'],
  'Please wait a little before trying again.': ['Odota hetki ennen kuin yrität uudelleen.', 'Tekrar denemeden önce lütfen biraz bekleyin.', 'Bitte warte einen Moment, bevor du es erneut versuchst.', 'Veuillez patienter un peu avant de réessayer.', 'Espera un poco antes de intentarlo de nuevo.'],
  'If that email has an account, a reset link has been sent.': ['Jos tällä sähköpostilla on tili, palautuslinkki on lähetetty.', 'Bu e-posta ile bir hesap varsa sıfırlama bağlantısı gönderildi.', 'Falls es zu dieser E-Mail ein Konto gibt, wurde ein Link zum Zurücksetzen gesendet.', 'Si un compte existe pour cet e-mail, un lien de réinitialisation a été envoyé.', 'Si existe una cuenta con ese correo, se ha enviado un enlace de restablecimiento.'],
  'This reset link is invalid or has expired.': ['Tämä palautuslinkki on virheellinen tai vanhentunut.', 'Bu sıfırlama bağlantısı geçersiz veya süresi dolmuş.', 'Dieser Link zum Zurücksetzen ist ungültig oder abgelaufen.', 'Ce lien de réinitialisation est invalide ou a expiré.', 'Este enlace de restablecimiento no es válido o ha caducado.'],
  'Your password has been updated. Please sign in.': ['Salasanasi on päivitetty. Kirjaudu sisään.', 'Şifreniz güncellendi. Lütfen giriş yapın.', 'Dein Passwort wurde aktualisiert. Bitte melde dich an.', 'Votre mot de passe a été mis à jour. Veuillez vous connecter.', 'Tu contraseña se ha actualizado. Inicia sesión.'],
  'Unknown time zone.': ['Tuntematon aikavyöhyke.', 'Bilinmeyen saat dilimi.', 'Unbekannte Zeitzone.', 'Fuseau horaire inconnu.', 'Zona horaria desconocida.'],
  'Current password is not correct.': ['Nykyinen salasana ei ole oikein.', 'Mevcut şifre doğru değil.', 'Das aktuelle Passwort ist nicht korrekt.', 'Le mot de passe actuel est incorrect.', 'La contraseña actual no es correcta.'],
  'Use sign out to end the current session.': ['Lopeta nykyinen istunto kirjautumalla ulos.', 'Mevcut oturumu sonlandırmak için çıkış yapın.', 'Melde dich ab, um die aktuelle Sitzung zu beenden.', 'Utilisez la déconnexion pour mettre fin à la session actuelle.', 'Usa cerrar sesión para finalizar la sesión actual.'],
  'Password is not correct.': ['Salasana ei ole oikein.', 'Şifre doğru değil.', 'Das Passwort ist nicht korrekt.', 'Le mot de passe est incorrect.', 'La contraseña no es correcta.'],
  'Give your companion a name.': ['Anna kumppanillesi nimi.', 'Dostunuza bir isim verin.', 'Gib deinem Gefährten einen Namen.', 'Donnez un nom à votre compagnon.', 'Ponle un nombre a tu compañero.'],
  'Name must be 24 characters or fewer.': ['Nimen pituus saa olla enintään 24 merkkiä.', 'İsim en fazla 24 karakter olabilir.', 'Der Name darf höchstens 24 Zeichen lang sein.', 'Le nom ne doit pas dépasser 24 caractères.', 'El nombre debe tener 24 caracteres o menos.'],
  'Unknown companion.': ['Tuntematon kumppani.', 'Bilinmeyen dost.', 'Unbekannter Gefährte.', 'Compagnon inconnu.', 'Compañero desconocido.'],
  'You cannot adopt this companion yet.': ['Et voi vielä adoptoida tätä kumppania.', 'Bu dostu henüz sahiplenemezsiniz.', 'Du kannst diesen Gefährten noch nicht adoptieren.', 'Vous ne pouvez pas encore adopter ce compagnon.', 'Aún no puedes adoptar a este compañero.'],
  'Choose a food from your bag.': ['Valitse ruoka laukustasi.', 'Çantanızdan bir yiyecek seçin.', 'Wähle ein Futter aus deiner Tasche.', 'Choisissez un aliment dans votre sac.', 'Elige comida de tu mochila.'],
  'You have no medicine in your bag. Visit the shop or let your pet rest.': ['Laukussasi ei ole lääkettä. Käy kaupassa tai anna lemmikkisi levätä.', 'Çantanızda ilaç yok. Mağazayı ziyaret edin veya evcil hayvanınızın dinlenmesine izin verin.', 'Du hast keine Medizin in deiner Tasche. Besuche den Laden oder lass dein Tier ruhen.', 'Vous n’avez pas de médicament dans votre sac. Visitez la boutique ou laissez votre compagnon se reposer.', 'No tienes medicina en la mochila. Visita la tienda o deja que tu mascota descanse.'],
  'You do not own that wallpaper.': ['Et omista tuota tapettia.', 'Bu duvar kağıdına sahip değilsiniz.', 'Diese Tapete gehört dir nicht.', 'Vous ne possédez pas ce papier peint.', 'No tienes ese papel pintado.'],
  'You do not own that flooring.': ['Et omista tuota lattiaa.', 'Bu zemine sahip değilsiniz.', 'Dieser Boden gehört dir nicht.', 'Vous ne possédez pas ce sol.', 'No tienes ese suelo.'],
  'You can only place furniture you own.': ['Voit sijoittaa vain omistamiasi huonekaluja.', 'Yalnızca sahip olduğunuz mobilyaları yerleştirebilirsiniz.', 'Du kannst nur Möbel aufstellen, die dir gehören.', 'Vous ne pouvez placer que des meubles que vous possédez.', 'Solo puedes colocar muebles que tengas.'],
  'That item cannot be worn.': ['Tätä esinettä ei voi pukea.', 'Bu eşya giyilemez.', 'Dieser Gegenstand kann nicht getragen werden.', 'Cet objet ne peut pas être porté.', 'Ese artículo no se puede llevar puesto.'],
  'You do not own that outfit.': ['Et omista tuota asua.', 'Bu kıyafete sahip değilsiniz.', 'Dieses Outfit gehört dir nicht.', 'Vous ne possédez pas cette tenue.', 'No tienes ese atuendo.'],
  'Player not found.': ['Pelaajaa ei löytynyt.', 'Oyuncu bulunamadı.', 'Spieler nicht gefunden.', 'Joueur introuvable.', 'Jugador no encontrado.'],
  'You cannot add yourself.': ['Et voi lisätä itseäsi.', 'Kendinizi ekleyemezsiniz.', 'Du kannst dich nicht selbst hinzufügen.', 'Vous ne pouvez pas vous ajouter vous-même.', 'No puedes agregarte a ti mismo.'],
  'This player has turned off friend requests.': ['Tämä pelaaja on poistanut kaveripyynnöt käytöstä.', 'Bu oyuncu arkadaşlık isteklerini kapatmış.', 'Dieser Spieler hat Freundschaftsanfragen deaktiviert.', 'Ce joueur a désactivé les demandes d’amis.', 'Este jugador ha desactivado las solicitudes de amistad.'],
  'You are already friends.': ['Olette jo kavereita.', 'Zaten arkadaşsınız.', 'Ihr seid bereits Freunde.', 'Vous êtes déjà amis.', 'Ya son amigos.'],
  'There is already a pending friend request.': ['Odottava kaveripyyntö on jo olemassa.', 'Zaten bekleyen bir arkadaşlık isteği var.', 'Es gibt bereits eine ausstehende Freundschaftsanfrage.', 'Une demande d’ami est déjà en attente.', 'Ya hay una solicitud de amistad pendiente.'],
  'You have too many pending friend requests.': ['Sinulla on liian monta odottavaa kaveripyyntöä.', 'Çok fazla bekleyen arkadaşlık isteğiniz var.', 'Du hast zu viele ausstehende Freundschaftsanfragen.', 'Vous avez trop de demandes d’amis en attente.', 'Tienes demasiadas solicitudes de amistad pendientes.'],
  'Friend request not found.': ['Kaveripyyntöä ei löytynyt.', 'Arkadaşlık isteği bulunamadı.', 'Freundschaftsanfrage nicht gefunden.', 'Demande d’ami introuvable.', 'Solicitud de amistad no encontrada.'],
  'This request was already answered.': ['Tähän pyyntöön on jo vastattu.', 'Bu istek zaten yanıtlandı.', 'Diese Anfrage wurde bereits beantwortet.', 'Cette demande a déjà reçu une réponse.', 'Esta solicitud ya fue respondida.'],
  'This is your own home! Visit a friend instead.': ['Tämä on oma kotisi! Kyläile ystävän luona.', 'Bu sizin kendi eviniz! Bunun yerine bir arkadaşınızı ziyaret edin.', 'Das ist dein eigenes Zuhause! Besuche stattdessen einen Freund.', 'C’est votre propre maison ! Rendez plutôt visite à un ami.', '¡Esta es tu propia casa! Visita a un amigo.'],
  'You can only visit friends. Send a friend request first.': ['Voit kyläillä vain ystävien luona. Lähetä ensin kaveripyyntö.', 'Yalnızca arkadaşlarınızı ziyaret edebilirsiniz. Önce arkadaşlık isteği gönderin.', 'Du kannst nur Freunde besuchen. Sende zuerst eine Freundschaftsanfrage.', 'Vous pouvez uniquement rendre visite à des amis. Envoyez d’abord une demande d’ami.', 'Solo puedes visitar a amigos. Envía primero una solicitud de amistad.'],
  'Your friend has not adopted a pet yet.': ['Ystäväsi ei ole vielä adoptoinut lemmikkiä.', 'Arkadaşınız henüz bir evcil hayvan sahiplenmemiş.', 'Dein Freund hat noch kein Tier adoptiert.', 'Votre ami n’a pas encore adopté de compagnon.', 'Tu amigo aún no ha adoptado una mascota.'],
  'Adopt a companion first so you can visit together.': ['Adoptoi ensin kumppani, jotta voitte vierailla yhdessä.', 'Birlikte ziyaret edebilmek için önce bir dost sahiplenin.', 'Adoptiere zuerst einen Gefährten, damit ihr gemeinsam besuchen könnt.', 'Adoptez d’abord un compagnon pour pouvoir vous rendre visite.', 'Adopta primero un compañero para que puedan visitarse.'],
  'You just visited! Give your friend a little time to tidy up.': ['Kävit juuri kylässä! Anna ystävällesi hetki siivoamiseen.', 'Az önce ziyaret ettiniz! Arkadaşınıza toparlanması için biraz zaman verin.', 'Du warst gerade zu Besuch! Gib deinem Freund etwas Zeit zum Aufräumen.', 'Vous venez de rendre visite ! Laissez à votre ami un peu de temps pour ranger.', '¡Acabas de visitar! Dale a tu amigo un poco de tiempo para ordenar.'],
  'You can only send gifts to friends.': ['Voit lähettää lahjoja vain ystäville.', 'Yalnızca arkadaşlarınıza hediye gönderebilirsiniz.', 'Du kannst nur Freunden Geschenke senden.', 'Vous pouvez uniquement envoyer des cadeaux à des amis.', 'Solo puedes enviar regalos a amigos.'],
  'You can only gift food items.': ['Voit lahjoittaa vain ruokatarvikkeita.', 'Yalnızca yiyecek hediye edebilirsiniz.', 'Du kannst nur Futter verschenken.', 'Vous pouvez uniquement offrir des aliments.', 'Solo puedes regalar alimentos.'],
  'Gift not found.': ['Lahjaa ei löytynyt.', 'Hediye bulunamadı.', 'Geschenk nicht gefunden.', 'Cadeau introuvable.', 'Regalo no encontrado.'],
  'This gift was already claimed.': ['Tämä lahja on jo lunastettu.', 'Bu hediye zaten alındı.', 'Dieses Geschenk wurde bereits abgeholt.', 'Ce cadeau a déjà été récupéré.', 'Este regalo ya fue reclamado.'],
  'Unknown gift.': ['Tuntematon lahja.', 'Bilinmeyen hediye.', 'Unbekanntes Geschenk.', 'Cadeau inconnu.', 'Regalo desconocido.'],
  'Adopt a companion before sharing a postcard.': ['Adoptoi kumppani ennen postikortin jakamista.', 'Posta kartı paylaşmadan önce bir dost sahiplenin.', 'Adoptiere einen Gefährten, bevor du eine Postkarte teilst.', 'Adoptez un compagnon avant de partager une carte postale.', 'Adopta un compañero antes de compartir una postal.'],
  'You can only send reactions to friends.': ['Voit lähettää reaktioita vain ystäville.', 'Yalnızca arkadaşlarınıza tepki gönderebilirsiniz.', 'Du kannst nur Freunden Reaktionen senden.', 'Vous pouvez uniquement envoyer des réactions à des amis.', 'Solo puedes enviar reacciones a amigos.'],
  'Thank you. Our moderators will review this report.': ['Kiitos. Moderaattorimme tarkistavat tämän ilmoituksen.', 'Teşekkürler. Moderatörlerimiz bu bildirimi inceleyecek.', 'Danke. Unsere Moderatoren werden diese Meldung prüfen.', 'Merci. Nos modérateurs examineront ce signalement.', 'Gracias. Nuestros moderadores revisarán este informe.'],
  'Unknown mini-game.': ['Tuntematon minipeli.', 'Bilinmeyen mini oyun.', 'Unbekanntes Minispiel.', 'Mini-jeu inconnu.', 'Minijuego desconocido.'],
  'Game session not found.': ['Peli-istuntoa ei löytynyt.', 'Oyun oturumu bulunamadı.', 'Spielsitzung nicht gefunden.', 'Session de jeu introuvable.', 'Sesión de juego no encontrada.'],
  'Score must be a whole number.': ['Pisteiden on oltava kokonaisluku.', 'Puan bir tam sayı olmalıdır.', 'Die Punktzahl muss eine ganze Zahl sein.', 'Le score doit être un nombre entier.', 'La puntuación debe ser un número entero.'],
  'Score is outside the valid range for this game.': ['Pisteet ovat tämän pelin sallitun alueen ulkopuolella.', 'Puan bu oyun için geçerli aralığın dışında.', 'Die Punktzahl liegt außerhalb des gültigen Bereichs für dieses Spiel.', 'Le score est hors de la plage valide pour ce jeu.', 'La puntuación está fuera del rango válido para este juego.'],
  'This game session was already completed.': ['Tämä peli-istunto on jo suoritettu.', 'Bu oyun oturumu zaten tamamlandı.', 'Diese Spielsitzung wurde bereits abgeschlossen.', 'Cette session de jeu a déjà été terminée.', 'Esta sesión de juego ya se completó.'],
  'This game session timed out. Start a new game!': ['Peli-istunto vanheni. Aloita uusi peli!', 'Bu oyun oturumunun süresi doldu. Yeni bir oyun başlatın!', 'Diese Spielsitzung ist abgelaufen. Starte ein neues Spiel!', 'Cette session de jeu a expiré. Commencez une nouvelle partie !', 'Esta sesión de juego caducó. ¡Empieza una nueva partida!'],
  'That was too fast! Play the game and try again.': ['Se oli liian nopeaa! Pelaa peliä ja yritä uudelleen.', 'Bu çok hızlıydı! Oyunu oynayıp tekrar deneyin.', 'Das war zu schnell! Spiele das Spiel und versuche es erneut.', 'C’était trop rapide ! Jouez au jeu et réessayez.', '¡Fue demasiado rápido! Juega y vuelve a intentarlo.'],
  'You are chatting very fast! Take a tiny breath.': ['Juttelet hyvin nopeasti! Hengitä hetki.', 'Çok hızlı sohbet ediyorsunuz! Kısa bir nefes alın.', 'Du plauderst sehr schnell! Hol kurz Luft.', 'Vous discutez très vite ! Prenez une petite respiration.', '¡Estás chateando muy rápido! Toma un pequeño respiro.'],
  'Write a message first.': ['Kirjoita ensin viesti.', 'Önce bir mesaj yazın.', 'Schreibe zuerst eine Nachricht.', 'Écrivez d’abord un message.', 'Escribe primero un mensaje.'],
  'Messages can have up to 1000 characters.': ['Viestissä voi olla enintään 1000 merkkiä.', 'Mesajlar en fazla 1000 karakter olabilir.', 'Nachrichten dürfen bis zu 1000 Zeichen enthalten.', 'Les messages peuvent contenir jusqu’à 1000 caractères.', 'Los mensajes pueden tener hasta 1000 caracteres.'],
  'AI chat is turned off in your settings. Turn it on to chat with your companion.': ['Tekoälykeskustelu on poistettu käytöstä asetuksissasi. Ota se käyttöön jutellaksesi kumppanisi kanssa.', 'AI sohbeti ayarlarınızda kapalı. Dostunuzla sohbet etmek için açın.', 'Der KI-Chat ist in deinen Einstellungen deaktiviert. Aktiviere ihn, um mit deinem Gefährten zu sprechen.', 'Le chat IA est désactivé dans vos paramètres. Activez-le pour discuter avec votre compagnon.', 'El chat con IA está desactivado en tus ajustes. Actívalo para hablar con tu compañero.'],
  'That message cannot be sent. Please write something friendly.': ['Tätä viestiä ei voi lähettää. Kirjoita jotain ystävällistä.', 'Bu mesaj gönderilemez. Lütfen nazik bir şey yazın.', 'Diese Nachricht kann nicht gesendet werden. Bitte schreibe etwas Freundliches.', 'Ce message ne peut pas être envoyé. Veuillez écrire quelque chose de gentil.', 'Ese mensaje no se puede enviar. Escribe algo amable.'],
  'That item is not in the shop.': ['Tätä esinettä ei ole kaupassa.', 'Bu eşya mağazada yok.', 'Dieser Gegenstand ist nicht im Laden.', 'Cet objet n’est pas dans la boutique.', 'Ese artículo no está en la tienda.'],
  'You can only buy one of this item at a time.': ['Voit ostaa tätä esinettä vain yhden kerrallaan.', 'Bu eşyadan aynı anda yalnızca bir adet satın alabilirsiniz.', 'Du kannst jeweils nur einen dieses Gegenstands kaufen.', 'Vous ne pouvez acheter qu’un seul de cet objet à la fois.', 'Solo puedes comprar uno de este artículo a la vez.'],
  'Too many at once.': ['Liian monta kerralla.', 'Tek seferde çok fazla.', 'Zu viele auf einmal.', 'Trop à la fois.', 'Demasiados a la vez.'],
  'This item is only available during its seasonal event.': ['Tämä esine on saatavilla vain sen kausitapahtuman aikana.', 'Bu eşya yalnızca mevsimlik etkinliği sırasında mevcuttur.', 'Dieser Gegenstand ist nur während seines saisonalen Events verfügbar.', 'Cet objet n’est disponible que pendant son événement saisonnier.', 'Este artículo solo está disponible durante su evento de temporada.'],
  'You already bought the maximum number of extra pet slots.': ['Olet jo ostanut enimmäismäärän lisälemmikkipaikkoja.', 'Zaten maksimum sayıda ek evcil hayvan yuvası satın aldınız.', 'Du hast bereits die maximale Anzahl zusätzlicher Tierplätze gekauft.', 'Vous avez déjà acheté le nombre maximal d’emplacements supplémentaires.', 'Ya compraste el número máximo de espacios extra para mascotas.'],
  'Unknown quest.': ['Tuntematon tehtävä.', 'Bilinmeyen görev.', 'Unbekannte Aufgabe.', 'Quête inconnue.', 'Misión desconocida.'],
  'This quest has not been completed yet.': ['Tätä tehtävää ei ole vielä suoritettu.', 'Bu görev henüz tamamlanmadı.', 'Diese Aufgabe wurde noch nicht abgeschlossen.', 'Cette quête n’est pas encore terminée.', 'Esta misión aún no se ha completado.'],
  'This quest reward was already claimed.': ['Tämä tehtäväpalkinto on jo lunastettu.', 'Bu görev ödülü zaten alındı.', 'Diese Aufgabenbelohnung wurde bereits abgeholt.', 'La récompense de cette quête a déjà été récupérée.', 'Esta recompensa de misión ya fue reclamada.'],
  'This quest is not complete yet.': ['Tämä tehtävä ei ole vielä valmis.', 'Bu görev henüz tamamlanmadı.', 'Diese Aufgabe ist noch nicht abgeschlossen.', 'Cette quête n’est pas encore terminée.', 'Esta misión aún no está completa.'],
  'Payments are not configured on this server. Add STRIPE_SECRET_KEY and STRIPE_PRICE_ID to enable Premium checkout.': ['Maksuja ei ole määritetty tällä palvelimella. Lisää STRIPE_SECRET_KEY ja STRIPE_PRICE_ID ottaaksesi Premium-maksun käyttöön.', 'Bu sunucuda ödemeler yapılandırılmamış. Premium ödemeyi etkinleştirmek için STRIPE_SECRET_KEY ve STRIPE_PRICE_ID ekleyin.', 'Zahlungen sind auf diesem Server nicht konfiguriert. Füge STRIPE_SECRET_KEY und STRIPE_PRICE_ID hinzu, um Premium-Checkout zu aktivieren.', 'Les paiements ne sont pas configurés sur ce serveur. Ajoutez STRIPE_SECRET_KEY et STRIPE_PRICE_ID pour activer le paiement Premium.', 'Los pagos no están configurados en este servidor. Añade STRIPE_SECRET_KEY y STRIPE_PRICE_ID para activar el pago Premium.'],
  'Payments are not configured on this server.': ['Maksuja ei ole määritetty tällä palvelimella.', 'Bu sunucuda ödemeler yapılandırılmamış.', 'Zahlungen sind auf diesem Server nicht konfiguriert.', 'Les paiements ne sont pas configurés sur ce serveur.', 'Los pagos no están configurados en este servidor.'],
  'No billing profile found yet. Subscribe first.': ['Laskutusprofiilia ei löytynyt. Tilaa ensin.', 'Henüz bir fatura profili bulunamadı. Önce abone olun.', 'Noch kein Abrechnungsprofil gefunden. Abonniere zuerst.', 'Aucun profil de facturation trouvé. Abonnez-vous d’abord.', 'Aún no se encontró un perfil de facturación. Suscríbete primero.'],
  'Stripe webhook secret is not configured.': ['Stripe-verkkokoukun salaisuutta ei ole määritetty.', 'Stripe webhook gizli anahtarı yapılandırılmamış.', 'Das Stripe-Webhook-Geheimnis ist nicht konfiguriert.', 'Le secret du webhook Stripe n’est pas configuré.', 'El secreto del webhook de Stripe no está configurado.'],
  'Missing raw request body.': ['Raaka pyyntösisältö puuttuu.', 'Ham istek gövdesi eksik.', 'Roher Anfragetext fehlt.', 'Corps brut de la requête manquant.', 'Falta el cuerpo sin procesar de la solicitud.'],
  'Invalid webhook signature timestamp.': ['Virheellinen verkkokoukun allekirjoituksen aikaleima.', 'Geçersiz webhook imza zaman damgası.', 'Ungültiger Zeitstempel der Webhook-Signatur.', 'Horodatage de signature du webhook non valide.', 'Marca de tiempo de firma del webhook no válida.'],
  'Invalid webhook signature.': ['Virheellinen verkkokoukun allekirjoitus.', 'Geçersiz webhook imzası.', 'Ungültige Webhook-Signatur.', 'Signature de webhook non valide.', 'Firma de webhook no válida.'],
  'Invalid JSON.': ['Virheellinen JSON.', 'Geçersiz JSON.', 'Ungültiges JSON.', 'JSON non valide.', 'JSON no válido.'],
  'Developer billing switch is disabled.': ['Kehittäjän laskutuskytkin on poistettu käytöstä.', 'Geliştirici faturalandırma anahtarı devre dışı.', 'Der Entwickler-Abrechnungsschalter ist deaktiviert.', 'Le commutateur de facturation développeur est désactivé.', 'El interruptor de facturación de desarrollador está desactivado.'],
  'User not found.': ['Käyttäjää ei löytynyt.', 'Kullanıcı bulunamadı.', 'Benutzer nicht gefunden.', 'Utilisateur introuvable.', 'Usuario no encontrado.'],
  'You cannot demote or disable your own admin account.': ['Et voi alentaa tai poistaa omaa ylläpitäjätiliäsi käytöstä.', 'Kendi yönetici hesabınızı düşüremez veya devre dışı bırakamazsınız.', 'Du kannst dein eigenes Administratorkonto nicht herabstufen oder deaktivieren.', 'Vous ne pouvez pas rétrograder ou désactiver votre propre compte administrateur.', 'No puedes degradar ni desactivar tu propia cuenta de administrador.'],
  'AI provider API keys and Stripe secrets are read only from server environment variables.': ['Tekoälypalvelun API-avaimet ja Stripe-salaisuudet luetaan vain palvelimen ympäristömuuttujista.', 'AI sağlayıcı API anahtarları ve Stripe gizli anahtarları yalnızca sunucu ortam değişkenlerinden okunur.', 'API-Schlüssel des KI-Anbieters und Stripe-Geheimnisse werden nur aus Server-Umgebungsvariablen gelesen.', 'Les clés API du fournisseur d’IA et les secrets Stripe sont lus uniquement dans les variables d’environnement du serveur.', 'Las claves API del proveedor de IA y los secretos de Stripe solo se leen de variables de entorno del servidor.'],
  'AI base URL must start with http:// or https://': ['Tekoälyn perus-URL:n on alettava http:// tai https://', 'AI temel URL’si http:// veya https:// ile başlamalıdır', 'Die KI-Basis-URL muss mit http:// oder https:// beginnen', 'L’URL de base de l’IA doit commencer par http:// ou https://', 'La URL base de IA debe empezar por http:// o https://'],
  'Value is too long.': ['Arvo on liian pitkä.', 'Değer çok uzun.', 'Der Wert ist zu lang.', 'La valeur est trop longue.', 'El valor es demasiado largo.'],
  'Report not found.': ['Ilmoitusta ei löytynyt.', 'Rapor bulunamadı.', 'Meldung nicht gefunden.', 'Signalement introuvable.', 'Informe no encontrado.'],
  'Character not found.': ['Hahmoa ei löytynyt.', 'Karakter bulunamadı.', 'Charakter nicht gefunden.', 'Personnage introuvable.', 'Personaje no encontrado.'],
  'You already adopted this companion.': ['Olet jo adoptoinut tämän kumppanin.', 'Bu dostu zaten sahiplendiniz.', 'Du hast diesen Gefährten bereits adoptiert.', 'Vous avez déjà adopté ce compagnon.', 'Ya adoptaste a este compañero.'],
  'Your companion has played a lot today! Rewards pause for a little while so everyone can rest.': ['Kumppanisi on pelannut tänään paljon! Palkinnot pitävät pienen tauon, jotta kaikki voivat levätä.', 'Dostunuz bugün çok oyun oynadı! Herkes dinlenebilsin diye ödüller kısa bir süre duraklatıldı.', 'Dein Gefährte hat heute viel gespielt! Die Belohnungen pausieren kurz, damit sich alle ausruhen können.', 'Votre compagnon a beaucoup joué aujourd’hui ! Les récompenses marquent une petite pause pour que tout le monde puisse se reposer.', '¡Tu compañero ha jugado mucho hoy! Las recompensas se pausan un momento para que todos puedan descansar.'],
  'One moment — getting the game ready.': ['Hetkinen — peliä valmistellaan.', 'Bir saniye — oyun hazırlanıyor.', 'Einen Moment — das Spiel wird vorbereitet.', 'Un instant — le jeu se prépare.', 'Un momento: preparando el juego.'],
  'Growth speed multiplier': ['Kasvunopeuden kerroin', 'Büyüme hızı çarpanı', 'Wachstumsgeschwindigkeitsfaktor', 'Multiplicateur de vitesse de croissance', 'Multiplicador de velocidad de crecimiento'],
  'AI provider calls enabled': ['AI-palvelukutsut käytössä', 'AI sağlayıcı çağrıları etkin', 'KI-Anbieteraufrufe aktiviert', 'Appels au fournisseur d’IA activés', 'Llamadas al proveedor de IA activadas'],
  'AI model name': ['AI-mallin nimi', 'AI model adı', 'KI-Modellname', 'Nom du modèle d’IA', 'Nombre del modelo de IA'],
  'AI API base URL (OpenAI-compatible)': ['AI-API:n perus-URL (OpenAI-yhteensopiva)', 'AI API temel URL’si (OpenAI uyumlu)', 'KI-API-Basis-URL (OpenAI-kompatibel)', 'URL de base de l’API IA (compatible OpenAI)', 'URL base de la API de IA (compatible con OpenAI)'],
  'Free daily AI chat limit': ['Ilmaisen päivittäisen AI-keskustelun raja', 'Ücretsiz günlük AI sohbet sınırı', 'Tägliches KI-Chat-Limit für Free', 'Limite quotidienne de chat IA gratuite', 'Límite diario de chat con IA gratis'],
  'Premium daily AI chat limit': ['Premiumin päivittäisen AI-keskustelun raja', 'Premium günlük AI sohbet sınırı', 'Tägliches KI-Chat-Limit für Premium', 'Limite quotidienne de chat IA Premium', 'Límite diario de chat con IA Premium'],
};

/** Dynamic English -> localized templates: [en, fi, tr, de, fr, es]. */
const P: Record<string, [string, string, string, string, string, string]> = {
  notEnough: ['Not enough {currency}.', 'Ei tarpeeksi kohteella {currency}.', '{currency} yetersiz.', 'Nicht genug {currency}.', 'Pas assez de {currency}.', 'No hay suficientes {currency}.'],
  missing: ['Missing {name}.', 'Puuttuu: {name}.', '{name} eksik.', '{name} fehlt.', '{name} manquant.', 'Falta {name}.'],
  underAge: ['You must be at least {age} years old to create an account.', 'Sinun on oltava vähintään {age}-vuotias tilin luomiseksi.', 'Hesap oluşturmak için en az {age} yaşında olmalısınız.', 'Du musst mindestens {age} Jahre alt sein, um ein Konto zu erstellen.', 'Vous devez avoir au moins {age} ans pour créer un compte.', 'Debes tener al menos {age} años para crear una cuenta.'],
  noFood: ['You do not have any {food}. Visit the food shop!', 'Sinulla ei ole yhtään {food}. Käy ruokakaupassa!', 'Elinde hiç {food} yok. Yiyecek dükkânına git!', 'Du hast kein {food}. Besuche den Futtershop!', 'Vous n’avez pas de {food}. Visitez la boutique de nourriture !', 'No tienes {food}. ¡Visita la tienda de comida!'],
  decorLimit: ['A room can hold {n} decorations.', 'Huoneessa voi olla {n} koristetta.', 'Bir odada en fazla {n} süs eşyası olabilir.', 'Ein Zimmer kann {n} Dekorationen enthalten.', 'Une pièce peut contenir {n} décorations.', 'Una habitación puede tener {n} decoraciones.'],
  slotOne: ['Only one {slot} fits in the room.', 'Huoneeseen mahtuu vain yksi {slot}.', 'Odaya yalnızca bir {slot} sığar.', 'Nur ein {slot} passt in das Zimmer.', 'Un seul {slot} tient dans la pièce.', 'Solo cabe un {slot} en la habitación.'],
  layerOne: ['Only one {layer} item can be worn at a time.', 'Vain yksi {layer}-esine voidaan pukea kerrallaan.', 'Aynı anda yalnızca bir {layer} eşyası giyilebilir.', 'Es kann jeweils nur ein {layer}-Gegenstand getragen werden.', 'Un seul objet de type {layer} peut être porté à la fois.', 'Solo se puede llevar un artículo de tipo {layer} a la vez.'],
  slotsFull: ['Your home has {slots} pet slots. Unlock more with an Extra Pet Slot or Premium ({entSlots} slots).', 'Kodissasi on {slots} lemmikkipaikkaa. Vapauta lisää Lisälemmikkipaikalla tai Premiumilla ({entSlots} paikkaa).', 'Evinizde {slots} evcil hayvan yuvası var. Ek Evcil Hayvan Yuvası veya Premium ile daha fazlasını açın ({entSlots} yuva).', 'Dein Zuhause hat {slots} Tierplätze. Schalte mehr mit einem Extra-Tierplatz oder Premium frei ({entSlots} Plätze).', 'Votre maison compte {slots} emplacements pour animaux. Débloquez-en plus avec un Emplacement supplémentaire ou Premium ({entSlots} emplacements).', 'Tu hogar tiene {slots} espacios para mascotas. Desbloquea más con un Espacio extra o Premium ({entSlots} espacios).'],
  needsCoins: ['Needs {coins} coins.', 'Tarvitsee {coins} kolikkoa.', '{coins} altın gerekiyor.', 'Benötigt {coins} Münzen.', 'Nécessite {coins} pièces.', 'Necesita {coins} monedas.'],
  needsLevel: ['Needs a companion at level {level}.', 'Tarvitsee kumppanin tasolla {level}.', 'Seviye {level} bir dost gerekiyor.', 'Benötigt einen Gefährten auf Stufe {level}.', 'Nécessite un compagnon au niveau {level}.', 'Necesita un compañero de nivel {level}.'],
  gameEgg: ['{name} is still an egg and cannot play yet.', '{name} on vielä muna eikä voi pelata vielä.', '{name} hâlâ bir yumurta ve henüz oynayamaz.', '{name} ist noch ein Ei und kann noch nicht spielen.', '{name} est encore un œuf et ne peut pas encore jouer.', '{name} aún es un huevo y todavía no puede jugar.'],
  gameSleeping: ['{name} is sleeping. Wake them first!', '{name} nukkuu. Herätä ensin!', '{name} uyuyor. Önce uyandırın!', '{name} schläft. Wecke es zuerst!', '{name} dort. Réveillez-le d’abord !', '{name} está durmiendo. ¡Despiértalo primero!'],
  gameTired: ['{name} is too tired to play. A nap will restore energy.', '{name} on liian väsynyt pelaamaan. Päiväuni palauttaa energiaa.', '{name} oynamak için çok yorgun. Bir şekerleme enerjiyi geri kazandırır.', '{name} ist zu müde zum Spielen. Ein Nickerchen bringt Energie zurück.', '{name} est trop fatigué pour jouer. Une sieste lui rendra de l’énergie.', '{name} está demasiado cansado para jugar. Una siesta recuperará su energía.'],
  chatLimit: ["You reached today's chat limit ({limit} messages). It resets tomorrow, or Premium raises the limit.", 'Olet saavuttanut tämän päivän keskustelurajan ({limit} viestiä). Se nollautuu huomenna, tai Premium nostaa rajaa.', 'Bugünkü sohbet sınırınıza ulaştınız ({limit} mesaj). Yarın sıfırlanır veya Premium sınırı yükseltir.', 'Du hast das heutige Chat-Limit erreicht ({limit} Nachrichten). Es wird morgen zurückgesetzt, oder Premium erhöht das Limit.', 'Vous avez atteint la limite de chat du jour ({limit} messages). Elle se réinitialise demain, ou Premium augmente la limite.', 'Alcanzaste el límite de chat de hoy ({limit} mensajes). Se restablece mañana, o Premium aumenta el límite.'],
  chatEgg: ['{name} is still an egg. Chat becomes available after hatching!', '{name} on vielä muna. Keskustelu on käytettävissä kuoriutumisen jälkeen!', '{name} hâlâ bir yumurta. Sohbet yumurtadan çıktıktan sonra açılır!', '{name} ist noch ein Ei. Der Chat wird nach dem Schlüpfen verfügbar!', '{name} est encore un œuf. Le chat sera disponible après l’éclosion !', '{name} aún es un huevo. ¡El chat estará disponible después de eclosionar!'],
  visitUnavailable: ['{name} cannot visit right now.', '{name} ei voi vierailla juuri nyt.', '{name} şu anda ziyaret edemez.', '{name} kann gerade nicht zu Besuch kommen.', '{name} ne peut pas rendre visite pour le moment.', '{name} no puede visitar ahora mismo.'],
  giftNotEnough: ['You do not have {qty}× {food} to give.', 'Sinulla ei ole {qty}× {food} lahjoitettavaksi.', 'Vermek için {qty}× {food} yok.', 'Du hast nicht {qty}× {food} zum Verschenken.', 'Vous n’avez pas {qty}× {food} à offrir.', 'No tienes {qty}× {food} para regalar.'],
  giftOpened: ['You opened the gift: {qty}× {food}!', 'Avasit lahjan: {qty}× {food}!', 'Hediyeyi açtınız: {qty}× {food}!', 'Du hast das Geschenk geöffnet: {qty}× {food}!', 'Vous avez ouvert le cadeau : {qty}× {food} !', 'Abriste el regalo: ¡{qty}× {food}!'],
  visitMessage: ["{visitor} had a lovely visit with {host} ({owner}'s {species})! +{happy} happiness, +6 XP.", '{visitor} vietti ihanan vierailun luona {host} ({owner}n {species})! +{happy} onnellisuutta, +6 XP.', '{visitor}, {host} ({owner} adlı oyuncunun {species}) ile güzel bir ziyaret yaptı! +{happy} mutluluk, +6 XP.', '{visitor} hatte einen schönen Besuch bei {host} ({species} von {owner})! +{happy} Zufriedenheit, +6 XP.', '{visitor} a passé une agréable visite chez {host} ({species} de {owner}) ! +{happy} bonheur, +6 XP.', '¡{visitor} tuvo una bonita visita con {host} ({species} de {owner})! +{happy} felicidad, +6 XP.'],
  adminBetween: ['{label} must be between {min} and {max}.', '{label} on oltava välillä {min}–{max}.', '{label} {min} ile {max} arasında olmalıdır.', '{label} muss zwischen {min} und {max} liegen.', '{label} doit être compris entre {min} et {max}.', '{label} debe estar entre {min} y {max}.'],
};

export function translate(locale: Locale, key: keyof typeof P, vars: Record<string, string | number> = {}): string {
  const row = P[key];
  let text = row[LOCALES.indexOf(locale) + 1];
  for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, String(v));
  return text;
}

/** Smart translator for static and templated English server strings. */
export function tText(locale: Locale, english: string): string {
  if (locale === 'en') return english;
  const idx = LOCALES.indexOf(locale);
  const exact = S[english];
  if (exact) return exact[idx - 1];
  return english;
}

const DYNAMIC_PATTERNS: { re: RegExp; key: keyof typeof P; params: (m: RegExpMatchArray) => Record<string, string> }[] = [
  { re: /^Missing (.+)\.$/, key: 'missing', params: (m) => ({ name: m[1] }) },
  { re: /^You must be at least (\d+) years old to create an account\.$/, key: 'underAge', params: (m) => ({ age: m[1] }) },
  { re: /^You do not have any (.+)\. Visit the food shop!$/, key: 'noFood', params: (m) => ({ food: m[1] }) },
  { re: /^A room can hold (\d+) decorations\.$/, key: 'decorLimit', params: (m) => ({ n: m[1] }) },
  { re: /^Only one (.+) fits in the room\.$/, key: 'slotOne', params: (m) => ({ slot: m[1] }) },
  { re: /^Only one (.+) item can be worn at a time\.$/, key: 'layerOne', params: (m) => ({ layer: m[1] }) },
  { re: /^Your home has (\d+) pet slots?\. Unlock more with an Extra Pet Slot or Premium \((\d+) slots?\)\.$/, key: 'slotsFull', params: (m) => ({ slots: m[1], entSlots: m[2] }) },
  { re: /^Needs (\d+) coins\.$/, key: 'needsCoins', params: (m) => ({ coins: m[1] }) },
  { re: /^Needs a companion at level (\d+)\.$/, key: 'needsLevel', params: (m) => ({ level: m[1] }) },
  { re: /^(.+) is still an egg and cannot play yet\.$/, key: 'gameEgg', params: (m) => ({ name: m[1] }) },
  { re: /^(.+) is sleeping\. Wake them first!$/, key: 'gameSleeping', params: (m) => ({ name: m[1] }) },
  { re: /^(.+) is too tired to play\. A nap will restore energy\.$/, key: 'gameTired', params: (m) => ({ name: m[1] }) },
  { re: /^You reached today's chat limit \((\d+) messages\)\. It resets tomorrow, or Premium raises the limit\.$/, key: 'chatLimit', params: (m) => ({ limit: m[1] }) },
  { re: /^(.+) is still an egg\. Chat becomes available after hatching!$/, key: 'chatEgg', params: (m) => ({ name: m[1] }) },
  { re: /^(.+) cannot visit right now\.$/, key: 'visitUnavailable', params: (m) => ({ name: m[1] }) },
  { re: /^You do not have (\d+)× (.+) to give\.$/, key: 'giftNotEnough', params: (m) => ({ qty: m[1], food: m[2] }) },
  { re: /^You opened the gift: (\d+)× (.+)!$/, key: 'giftOpened', params: (m) => ({ qty: m[1], food: m[2] }) },
  { re: /^(.+) had a lovely visit with (.+) \((.+)'s (.+)\)! \+(\d+) happiness, \+6 XP\.$/, key: 'visitMessage', params: (m) => ({ visitor: m[1], host: m[2], owner: m[3], species: m[4], happy: m[5] }) },
  { re: /^(.+) must be between (\S+) and (\S+)\.$/, key: 'adminBetween', params: (m) => ({ label: m[1], min: m[2], max: m[3] }) },
];

/** Translate an error/message that can be static or contain interpolated values. */
const CURRENCY: Record<string, [string, string, string, string, string, string]> = {
  coins: ['coins', 'kolikoita', 'altın', 'Münzen', 'pièces', 'monedas'],
  gems: ['gems', 'timantteja', 'elmas', 'Edelsteine', 'gemmes', 'gemas'],
};

export function tMessage(locale: Locale, english: string): string {
  if (locale === 'en' || !english) return english;
  const exact = S[english];
  if (exact) return exact[LOCALES.indexOf(locale) - 1];
  const cur = english.match(/^Not enough (coins|gems)\.$/);
  if (cur) return translate(locale, 'notEnough', { currency: CURRENCY[cur[1]][LOCALES.indexOf(locale)] });
  for (const p of DYNAMIC_PATTERNS) {
    const m = english.match(p.re);
    if (m) return translate(locale, p.key, p.params(m));
  }
  return english;
}

const REACTION_LABELS: Record<string, [string, string, string, string, string, string]> = {
  wave: ['a friendly wave', 'ystävällinen vilkutus', 'samimi bir el sallama', 'ein freundliches Winken', 'un salut amical', 'un saludo amistoso'],
  heart: ['a warm heart', 'lämmin sydän', 'sıcak bir kalp', 'ein warmes Herz', 'un cœur chaleureux', 'un corazón cálido'],
  star: ['a shiny star', 'kiiltävä tähti', 'parlak bir yıldız', 'ein glänzender Stern', 'une étoile brillante', 'una estrella brillante'],
  party: ['a tiny celebration', 'pienet juhlat', 'küçük bir kutlama', 'eine kleine Feier', 'une petite fête', 'una pequeña celebración'],
};

export function reactionLabel(locale: Locale, key: string): string {
  const row = REACTION_LABELS[key] || REACTION_LABELS.wave;
  return row[locale === 'en' ? 0 : LOCALES.indexOf(locale)];
}

const STAGE_NAMES: Record<string, [string, string, string, string, string, string]> = {
  egg: ['egg', 'muna', 'yumurta', 'Ei', 'œuf', 'huevo'],
  baby: ['baby', 'vauva', 'bebek', 'Baby', 'bébé', 'bebé'],
  child: ['child', 'lapsi', 'çocuk', 'Kind', 'enfant', 'niño'],
  teen: ['teen', 'nuori', 'genç', 'Teenager', 'adolescent', 'adolescente'],
  adult: ['adult', 'aikuinen', 'yetişkin', 'Erwachsener', 'adulte', 'adulto'],
  legendary: ['legendary', 'legendaarinen', 'efsanevi', 'legendär', 'légendaire', 'legendario'],
};

export function stageName(locale: Locale, stage: string): string {
  const row = STAGE_NAMES[stage];
  if (!row) return stage;
  return row[locale === 'en' ? 0 : LOCALES.indexOf(locale)];
}

/** Notification templates: semantic key -> [en, fi, tr, de, fr, es]. */
export const NOTIF: Record<string, [string, string, string, string, string, string]> = {
  'welcome.title': ['Welcome to PAWBIT!', 'Tervetuloa PAWBITiin!', 'PAWBIT’e hoş geldiniz!', 'Willkommen bei PAWBIT!', 'Bienvenue sur PAWBIT !', '¡Bienvenido a PAWBIT!'],
  'welcome.body': ['Adopt your first companion and start your adventure together.', 'Adoptoi ensimmäinen kumppanisi ja aloittakaa seikkailu yhdessä.', 'İlk dostunuzu sahiplenin ve maceranıza birlikte başlayın.', 'Adoptiere deinen ersten Gefährten und starte euer Abenteuer.', 'Adoptez votre premier compagnon et commencez l’aventure ensemble.', 'Adopta a tu primer compañero y empiecen la aventura juntos.'],
  'joined.title': ['{name} joined your home!', '{name} liittyi kotiisi!', '{name} evinize katıldı!', '{name} ist in dein Zuhause eingezogen!', '{name} a rejoint votre maison !', '¡{name} se unió a tu hogar!'],
  'joined.body': ['{title} is settling in. The egg will hatch in about 20 seconds.', '{title} asettuu taloksi. Muna kuoriutuu noin 20 sekunnissa.', '{title} yuvaya alışıyor. Yumurta yaklaşık 20 saniye içinde çatlayacak.', '{title} gewöhnt sich ein. Das Ei schlüpft in etwa 20 Sekunden.', '{title} s’installe. L’œuf éclora dans environ 20 secondes.', '{title} se está instalando. El huevo eclosionará en unos 20 segundos.'],
  'newChapter.title': ['A new chapter!', 'Uusi luku!', 'Yeni bir bölüm!', 'Ein neues Kapitel!', 'Un nouveau chapitre !', '¡Un nuevo capítulo!'],
  'newChapter.body': ['Open the evolution gallery to see how your companion has grown.', 'Avaa evoluutiogalleria ja katso, miten kumppanisi on kasvanut.', 'Dostunuzun nasıl büyüdüğünü görmek için evrim galerisini açın.', 'Öffne die Evolutionsgalerie, um zu sehen, wie dein Gefährte gewachsen ist.', 'Ouvrez la galerie d’évolution pour voir comment votre compagnon a grandi.', 'Abre la galería de evolución para ver cómo ha crecido tu compañero.'],
  'hatched.title': ['{name} hatched!', '{name} kuoriutui!', '{name} yumurtadan çıktı!', '{name} ist geschlüpft!', '{name} a éclos !', '¡{name} ha eclosionado!'],
  'evolved.title': ['{name} evolved into a {stage}!', '{name} kehittyi muotoon {stage}!', '{name} {stage} aşamasına evrimleşti!', '{name} hat sich zu {stage} entwickelt!', '{name} a évolué en {stage} !', '¡{name} evolucionó a {stage}!'],
  'evolved.branchBody': ['A new path opened: {name} has chosen the {branch} branch.', 'Uusi polku avautui: {name} valitsi {branch}-haaran.', 'Yeni bir yol açıldı: {name}, {branch} dalını seçti.', 'Ein neuer Weg hat sich geöffnet: {name} hat den Zweig {branch} gewählt.', 'Une nouvelle voie s’est ouverte : {name} a choisi la branche {branch}.', 'Se abrió un nuevo camino: {name} eligió la rama {branch}.'],
  'evolved.growBody': ['{name} is growing up so fast.', '{name} kasvaa niin nopeasti.', '{name} çok hızlı büyüyor.', '{name} wächst so schnell.', '{name} grandit si vite.', '{name} está creciendo muy rápido.'],
  'grewUp.title': ['{name} grew up!', '{name} kasvoi isoksi!', '{name} büyüdü!', '{name} ist groß geworden!', '{name} a grandi !', '¡{name} creció!'],
  'grewUp.body': ['Tap to watch the evolution celebration.', 'Napauta katsoaksesi evoluutiojuhlan.', 'Evrim kutlamasını izlemek için dokunun.', 'Tippe, um die Evolutionsfeier anzusehen.', 'Touchez pour voir la célébration d’évolution.', 'Toca para ver la celebración de evolución.'],
  'achievement.title': ['Achievement unlocked: {name}', 'Saavutus avattu: {name}', 'Başarım açıldı: {name}', 'Erfolg freigeschaltet: {name}', 'Succès débloqué : {name}', 'Logro desbloqueado: {name}'],
  'achievement.body': ['{description}', '{description}', '{description}', '{description}', '{description}', '{description}'],
  'friendRequest.title': ['New friend request', 'Uusi kaveripyyntö', 'Yeni arkadaşlık isteği', 'Neue Freundschaftsanfrage', 'Nouvelle demande d’ami', 'Nueva solicitud de amistad'],
  'friendRequest.body': ['{name} would like to be friends!', '{name} haluaisi olla kavereita!', '{name} arkadaş olmak istiyor!', '{name} möchte befreundet sein!', '{name} souhaite devenir ami !', '¡{name} quiere ser tu amigo!'],
  'friendAccepted.title': ['Friend request accepted', 'Kaveripyyntö hyväksytty', 'Arkadaşlık isteği kabul edildi', 'Freundschaftsanfrage angenommen', 'Demande d’ami acceptée', 'Solicitud de amistad aceptada'],
  'friendAccepted.body': ['{name} accepted your friend request!', '{name} hyväksyi kaveripyyntösi!', '{name} arkadaşlık isteğinizi kabul etti!', '{name} hat deine Freundschaftsanfrage angenommen!', '{name} a accepté votre demande d’ami !', '¡{name} aceptó tu solicitud de amistad!'],
  'visit.title': ['{visitor} visited!', '{visitor} kävi kylässä!', '{visitor} ziyarete geldi!', '{visitor} war zu Besuch!', '{visitor} est venu en visite !', '¡{visitor} vino de visita!'],
  'visit.body': ["{owner}'s companion stopped by {host}'s room.", '{owner}n kumppani poikkesi huoneessa {host}.', '{owner} adlı oyuncunun dostu {host} odasına uğradı.', 'Der Gefährte von {owner} schaute in {host}s Zimmer vorbei.', 'Le compagnon de {owner} est passé dans la chambre de {host}.', 'El compañero de {owner} pasó por la habitación de {host}.'],
  'gift.title': ['You received a gift!', 'Sait lahjan!', 'Bir hediye aldınız!', 'Du hast ein Geschenk erhalten!', 'Vous avez reçu un cadeau !', '¡Recibiste un regalo!'],
  'gift.body': ['{name} sent you {qty}× {food}.', '{name} lähetti sinulle {qty}× {food}.', '{name} size {qty}× {food} gönderdi.', '{name} hat dir {qty}× {food} geschickt.', '{name} vous a envoyé {qty}× {food}.', '{name} te envió {qty}× {food}.'],
  'reaction.title': ['{name} sent a reaction', '{name} lähetti reaktion', '{name} bir tepki gönderdi', '{name} hat eine Reaktion gesendet', '{name} a envoyé une réaction', '{name} envió una reacción'],
  'reaction.body': ['{name} sent you {reaction}.', '{name} lähetti sinulle: {reaction}.', '{name} size {reaction} gönderdi.', '{name} hat dir {reaction} geschickt.', '{name} vous a envoyé {reaction}.', '{name} te envió {reaction}.'],
  'level.title': ['{name} reached level {level}!', '{name} saavutti tason {level}!', '{name} {level}. seviyeye ulaştı!', '{name} hat Stufe {level} erreicht!', '{name} a atteint le niveau {level} !', '¡{name} alcanzó el nivel {level}!'],
  'level.body': ['Keep caring for your companion to unlock new evolutions and rewards.', 'Huolehdi kumppanistasi avataksesi uusia evoluutioita ja palkintoja.', 'Yeni evrimleri ve ödülleri açmak için dostunuzla ilgilenmeye devam edin.', 'Kümmere dich weiter um deinen Gefährten, um neue Evolutionen und Belohnungen freizuschalten.', 'Continuez à prendre soin de votre compagnon pour débloquer de nouvelles évolutions et récompenses.', 'Sigue cuidando a tu compañero para desbloquear nuevas evoluciones y recompensas.'],
  'premiumWelcome.title': ['Welcome to PAWBIT Premium!', 'Tervetuloa PAWBIT Premiumiin!', 'PAWBIT Premium’a hoş geldiniz!', 'Willkommen bei PAWBIT Premium!', 'Bienvenue sur PAWBIT Premium !', '¡Bienvenido a PAWBIT Premium!'],
  'premiumWelcome.body': ['Your membership is active. Enjoy more pets, deeper memory and exclusive items.', 'Jäsenyytesi on aktiivinen. Nauti useammista lemmikeistä, syvemmästä muistista ja eksklusiivisista esineistä.', 'Üyeliğiniz aktif. Daha fazla evcil hayvan, daha derin hafıza ve özel eşyaların tadını çıkarın.', 'Deine Mitgliedschaft ist aktiv. Genieße mehr Tiere, tieferes Gedächtnis und exklusive Gegenstände.', 'Votre abonnement est actif. Profitez de plus de compagnons, d’une mémoire plus profonde et d’objets exclusifs.', 'Tu membresía está activa. Disfruta de más mascotas, memoria más profunda y artículos exclusivos.'],
  'premiumEnded.title': ['Your Premium membership ended', 'Premium-jäsenyytesi päättyi', 'Premium üyeliğiniz sona erdi', 'Deine Premium-Mitgliedschaft ist beendet', 'Votre abonnement Premium a pris fin', 'Tu membresía Premium ha finalizado'],
  'premiumEnded.body': ['Your account is back on the Free plan. Core pet care always stays available.', 'Tilisi on jälleen Free-suunnitelmassa. Ydinlemmikkien hoito on aina saatavilla.', 'Hesabınız Free planına döndü. Temel evcil hayvan bakımı her zaman kullanılabilir.', 'Dein Konto ist wieder im Free-Tarif. Die grundlegende Tierpflege bleibt immer verfügbar.', 'Votre compte est de retour sur le forfait Free. Les soins essentiels restent toujours disponibles.', 'Tu cuenta volvió al plan Free. El cuidado esencial de mascotas siempre sigue disponible.'],
  'paymentIssue.title': ['Payment issue', 'Maksuongelma', 'Ödeme sorunu', 'Zahlungsproblem', 'Problème de paiement', 'Problema de pago'],
  'paymentIssue.body': ['We could not process your last payment. Please update your payment method. Your pet care is not affected.', 'Viimeistä maksuasi ei voitu käsitellä. Päivitä maksutapasi. Lemmikkisi hoito ei kärsi.', 'Son ödemeniz işlenemedi. Lütfen ödeme yönteminizi güncelleyin. Evcil hayvan bakımınız etkilenmez.', 'Deine letzte Zahlung konnte nicht bearbeitet werden. Bitte aktualisiere deine Zahlungsmethode. Die Tierpflege ist nicht betroffen.', 'Votre dernier paiement n’a pas pu être traité. Veuillez mettre à jour votre moyen de paiement. Les soins de votre compagnon ne sont pas affectés.', 'No se pudo procesar tu último pago. Actualiza tu método de pago. El cuidado de tu mascota no se ve afectado.'],
  'bill.free.name': ['Free', 'Ilmainen', 'Ücretsiz', 'Kostenlos', 'Gratuit', 'Gratis'],
  'bill.free.f1': ['2 pet slots', '2 lemmikkipaikkaa', '2 evcil hayvan yuvası', '2 Tierplätze', '2 emplacements pour animaux', '2 espacios para mascotas'],
  'bill.free.f2': ['Core care, health & recovery', 'Ydinhoito, terveys ja toipuminen', 'Temel bakım, sağlık ve iyileşme', 'Grundpflege, Gesundheit & Erholung', 'Soins essentiels, santé et rétablissement', 'Cuidado esencial, salud y recuperación'],
  'bill.free.f3': ['All 10 mini-games', 'Kaikki 10 minipeliä', '10 mini oyunun tamamı', 'Alle 10 Minispiele', 'Les 10 mini-jeux', 'Los 10 minijuegos'],
  'bill.free.f4': ['Basic evolution & habitat', 'Perusevoluutio ja elinympäristö', 'Temel evrim ve yaşam alanı', 'Grundlegende Evolution & Lebensraum', 'Évolution et habitat de base', 'Evolución y hábitat básicos'],
  'bill.free.f5': ['20 AI chats per day', '20 tekoälykeskustelua päivässä', 'Günde 20 AI sohbeti', '20 KI-Chats pro Tag', '20 chats IA par jour', '20 chats con IA al día'],
  'bill.free.f6': ['14 days of diary history', '14 päivän päiväkirjahistoria', '14 günlük günlük geçmişi', '14 Tage Tagebuchverlauf', '14 jours d’historique du journal', '14 días de historial del diario'],
  'bill.free.f7': ['Standard achievements', 'Perussaavutukset', 'Standart başarımlar', 'Standard-Erfolge', 'Succès standard', 'Logros estándar'],
  'bill.premium.name': ['Premium', 'Premium', 'Premium', 'Premium', 'Premium', 'Premium'],
  'bill.premium.price': ['4.99 USD / month', '4,99 USD / kuukausi', '4,99 USD / ay', '4,99 USD / Monat', '4,99 USD / mois', '4,99 USD / mes'],
  'bill.premium.note': ['Recurring monthly subscription billed by Stripe. Cancel anytime in the billing portal; access continues until the end of the paid period. The final price, taxes and currency shown at checkout apply.', 'Stripen laskuttama kuukausittainen toistuva tilaus. Peruuta milloin tahansa laskutusportaalissa; käyttö jatkuu maksetun kauden loppuun. Kassalla näytettävät lopullinen hinta, verot ja valuutta pätevät.', 'Stripe tarafından faturalandırılan aylık yinelenen abonelik. Fatura portalından istediğiniz zaman iptal edin; erişim ödenen dönemin sonuna kadar sürer. Ödeme sırasında gösterilen nihai fiyat, vergiler ve para birimi geçerlidir.', 'Wiederkehrendes Monatsabo, abgerechnet von Stripe. Jederzeit im Abrechnungsportal kündbar; der Zugang läuft bis zum Ende des bezahlten Zeitraums weiter. Es gelten der endgültige Preis, die Steuern und die Währung an der Kasse.', 'Abonnement mensuel récurrent facturé par Stripe. Annulez à tout moment dans le portail de facturation ; l’accès continue jusqu’à la fin de la période payée. Le prix final, les taxes et la devise affichés au paiement s’appliquent.', 'Suscripción mensual recurrente facturada por Stripe. Cancela cuando quieras en el portal de facturación; el acceso continúa hasta el final del periodo pagado. Se aplican el precio final, los impuestos y la moneda mostrados al pagar.'],
  'bill.premium.f1': ['6 pet slots', '6 lemmikkipaikkaa', '6 evcil hayvan yuvası', '6 Tierplätze', '6 emplacements pour animaux', '6 espacios para mascotas'],
  'bill.premium.f2': ['200 AI chats per day', '200 tekoälykeskustelua päivässä', 'Günde 200 AI sohbeti', '200 KI-Chats pro Tag', '200 chats IA par jour', '200 chats con IA al día'],
  'bill.premium.f3': ['Deep long-term memory (12 memories per reply)', 'Syvä pitkäaikaismuisti (12 muistoa per vastaus)', 'Derin uzun süreli hafıza (yanıt başına 12 anı)', 'Tiefes Langzeitgedächtnis (12 Erinnerungen pro Antwort)', 'Mémoire profonde à long terme (12 souvenirs par réponse)', 'Memoria profunda a largo plazo (12 recuerdos por respuesta)'],
  'bill.premium.f4': ['Voice interaction', 'Äänivuorovaikutus', 'Sesli etkileşim', 'Sprachinteraktion', 'Interaction vocale', 'Interacción por voz'],
  'bill.premium.f5': ['Exclusive outfits & habitats', 'Eksklusiiviset asut ja elinympäristöt', 'Özel kıyafetler ve yaşam alanları', 'Exklusive Outfits & Lebensräume', 'Tenues et habitats exclusifs', 'Atuendos y hábitats exclusivos'],
  'bill.premium.f6': ['Full diary history', 'Täysi päiväkirjahistoria', 'Tam günlük geçmişi', 'Vollständiger Tagebuchverlauf', 'Historique complet du journal', 'Historial completo del diario'],
  'bill.premium.f7': ['Advanced statistics', 'Lisätyt tilastot', 'Gelişmiş istatistikler', 'Erweiterte Statistiken', 'Statistiques avancées', 'Estadísticas avanzadas'],
  'bill.premium.f8': ['Exclusive seasonal rewards', 'Eksklusiiviset kausipalkinnot', 'Özel mevsimsel ödüller', 'Exklusive saisonale Belohnungen', 'Récompenses saisonnières exclusives', 'Recompensas de temporada exclusivas'],
};

export function notifText(locale: Locale, key: string, vars: Record<string, string | number> = {}): string {
  const row = NOTIF[key];
  if (!row) return key;
  let text = row[locale === 'en' ? 0 : LOCALES.indexOf(locale)];
  for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, String(v));
  return text;
}

/** Email templates: semantic key -> [en, fi, tr, de, fr, es]. */
export const EMAIL: Record<string, [string, string, string, string, string, string]> = {
  welcomeSubject: ['Welcome to PAWBIT – verify your email', 'Tervetuloa PAWBITiin – vahvista sähköpostisi', 'PAWBIT’e hoş geldiniz – e-postanızı doğrulayın', 'Willkommen bei PAWBIT – bestätige deine E-Mail', 'Bienvenue sur PAWBIT – vérifiez votre e-mail', 'Bienvenido a PAWBIT: verifica tu correo'],
  welcomeBody: ['Open this link to verify your email: {url}', 'Avaa tämä linkki vahvistaaksesi sähköpostisi: {url}', 'E-postanızı doğrulamak için bu bağlantıyı açın: {url}', 'Öffne diesen Link, um deine E-Mail zu bestätigen: {url}', 'Ouvrez ce lien pour vérifier votre e-mail : {url}', 'Abre este enlace para verificar tu correo: {url}'],
  verifySubject: ['Verify your PAWBIT email', 'Vahvista PAWBIT-sähköpostisi', 'PAWBIT e-postanızı doğrulayın', 'Bestätige deine PAWBIT-E-Mail', 'Vérifiez votre e-mail PAWBIT', 'Verifica tu correo de PAWBIT'],
  verifyBody: ['Open this link: {url}', 'Avaa tämä linkki: {url}', 'Bu bağlantıyı açın: {url}', 'Öffne diesen Link: {url}', 'Ouvrez ce lien : {url}', 'Abre este enlace: {url}'],
  resetSubject: ['Reset your PAWBIT password', 'Palauta PAWBIT-salasanasi', 'PAWBIT şifrenizi sıfırlayın', 'Setze dein PAWBIT-Passwort zurück', 'Réinitialisez votre mot de passe PAWBIT', 'Restablece tu contraseña de PAWBIT'],
  resetBody: ['Open this link within one hour: {url}', 'Avaa tämä linkki tunnin kuluessa: {url}', 'Bu bağlantıyı bir saat içinde açın: {url}', 'Öffne diesen Link innerhalb einer Stunde: {url}', 'Ouvrez ce lien dans l’heure : {url}', 'Abre este enlace en el plazo de una hora: {url}'],
  footer: ['\n\n--\n{product}, operated by {operator}\nPrivacy Policy: {appUrl}/privacy · Terms: {appUrl}/terms\nContact: {contact}\nThis is a transactional message about your account.', '\n\n--\n{product}, ylläpitäjä {operator}\nTietosuojaseloste: {appUrl}/privacy · Käyttöehdot: {appUrl}/terms\nYhteystiedot: {contact}\nTämä on tilisi koskeva asiointiviesti.', '\n\n--\n{product}, işletmeci {operator}\nGizlilik Politikası: {appUrl}/privacy · Kullanım Şartları: {appUrl}/terms\nİletişim: {contact}\nBu, hesabınızla ilgili işlemsel bir mesajdır.', '\n\n--\n{product}, betrieben von {operator}\nDatenschutzerklärung: {appUrl}/privacy · Nutzungsbedingungen: {appUrl}/terms\nKontakt: {contact}\nDies ist eine transaktionsbezogene Nachricht zu deinem Konto.', '\n\n--\n{product}, exploité par {operator}\nPolitique de confidentialité : {appUrl}/privacy · Conditions : {appUrl}/terms\nContact : {contact}\nCeci est un message transactionnel concernant votre compte.', '\n\n--\n{product}, operado por {operator}\nPolítica de privacidad: {appUrl}/privacy · Términos: {appUrl}/terms\nContacto: {contact}\nEste es un mensaje transaccional sobre tu cuenta.'],
};

export function emailText(locale: Locale, key: keyof typeof EMAIL, vars: Record<string, string | number> = {}): string {
  const row = EMAIL[key];
  let text = row[locale === 'en' ? 0 : LOCALES.indexOf(locale)];
  for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, String(v));
  return text;
}

/** Resolve the request locale from explicit header, Accept-Language, then the user's stored profile locale. */
export function requestLocale(req: Request | { headers?: Record<string, unknown>; userId?: string }, db?: DB): Locale {
  const headers = (req.headers || {}) as Record<string, string | string[] | undefined>;
  const explicit = headers['x-pawbit-locale'];
  if (typeof explicit === 'string' && explicit.trim()) return normalizeLocale(explicit);
  const accept = headers['accept-language'];
  if (typeof accept === 'string' && accept.trim()) {
    // Use first supported tag, e.g. "tr-TR,tr;q=0.9,en;q=0.8" -> tr.
    const tags = accept.split(',').map((p) => p.split(';')[0].trim());
    for (const tag of tags) {
      const code = tag.slice(0, 2).toLowerCase();
      if ((LOCALES as string[]).includes(code)) return code as Locale;
    }
  }
  const uid = (req as { userId?: string }).userId;
  if (uid && db) {
    try {
      const row = db.prepare('SELECT locale FROM user_profiles WHERE user_id = ?').get(uid) as { locale?: string } | undefined;
      if (row?.locale) return normalizeLocale(row.locale);
    } catch {
      /* ignore */
    }
  }
  return 'en';
}

interface StoredI18n {
  key?: string;
  bodyKey?: string;
  params?: Record<string, string | number>;
}

/** Resolve ids stored in notification/activity params into localized names for the current locale. */
function resolveParams(locale: Locale, raw: Record<string, string | number>): Record<string, string | number> {
  const vars: Record<string, string | number> = { ...raw };
  if (vars.stage && typeof vars.stage === 'string') vars.stage = stageName(locale, vars.stage);
  if (vars.reactionKey && typeof vars.reactionKey === 'string') {
    vars.reaction = reactionLabel(locale, vars.reactionKey);
    delete vars.reactionKey;
  }
  if (typeof vars.characterId === 'string') {
    try {
      const character = localizeCharacter(vars.characterId, locale);
      vars.species = character.species;
      vars.title = character.title;
      if (typeof vars.branchId === 'string') {
        vars.branch = character.branches.find((b) => b.id === vars.branchId)?.title || vars.branchId;
        delete vars.branchId;
      }
    } catch {
      /* unknown character: keep the stored values */
    }
  }
  if (typeof vars.foodId === 'string') {
    const food = localizeFood(vars.foodId, locale);
    if (food) vars.food = food.name;
    delete vars.foodId;
  }
  if (typeof vars.gameId === 'string') {
    const game = localizeGame(vars.gameId, locale);
    if (game) vars.game = game.name;
    delete vars.gameId;
  }
  if (typeof vars.medicineKey === 'string') {
    vars.medicine = vars.medicineKey === 'vitamins' ? activityText(locale, 'med.vitamins') : activityText(locale, 'med.drops');
    delete vars.medicineKey;
  }
  if (vars.from === undefined) vars.from = activityText(locale, 'friend');
  return vars;
}

export function localizeStoredI18n(locale: Locale, data: Record<string, unknown>): { title?: string; body?: string; cleanData: Record<string, unknown> } {
  const i18n = data && typeof data.__i18n === 'object' && data.__i18n ? (data.__i18n as StoredI18n) : null;
  const cleanData = { ...data };
  delete cleanData.__i18n;
  if (!i18n || !i18n.key) return { cleanData };
  const vars = resolveParams(locale, i18n.params || {});
  if (typeof vars.achievementId === 'string') {
    const def = achievementName(locale, vars.achievementId);
    if (def) {
      vars.name = def.name;
      vars.description = def.description;
    }
  }
  return {
    title: NOTIF[i18n.key] ? notifText(locale, i18n.key, vars) : undefined,
    body: i18n.bodyKey && NOTIF[i18n.bodyKey] ? notifText(locale, i18n.bodyKey, vars) : undefined,
    cleanData,
  };
}

function achievementName(locale: Locale, id: string): { name: string; description: string } | undefined {
  const base = localizeAchievement(id, locale);
  if (base) return { name: base.name, description: base.description };
  // Personal achievements are stored with the character's personal achievement id.
  for (const c of CHARACTERS) {
    if (c.personalAchievement.id !== id) continue;
    const localized = localizeCharacter(c.id, locale).personalAchievement;
    return { name: localized.name, description: localized.description };
  }
  return undefined;
}

/** Activity log templates: semantic key -> [en, fi, tr, de, fr, es]. */
export const ACTIVITY: Record<string, [string, string, string, string, string, string]> = {
  adopt: ['Adopted {name} the {species}!', 'Adoptoi {name} ({species})!', '{name} adlı {species} sahiplenildi!', '{name} ({species}) wurde adoptiert!', '{name} l’espèce {species} a été adopté !', '¡Has adoptado a {name} ({species})!'],
  snack: ['a snack', 'välipala', 'bir atıştırmalık', 'einen Snack', 'une collation', 'un aperçu'],
  friend: ['a friend', 'ystävä', 'bir arkadaş', 'einen Freund', 'un ami', 'un amigo'],
  feed: ['Ate {food}', 'Söi: {food}', '{food} yedi', 'Aß {food}', 'A mangé {food}', 'Comió {food}'],
  water: ['Drank fresh water', 'Jo-i raikasta vettä', 'Taze su içti', 'Trank frisches Wasser', 'A bu de l’eau fraîche', 'Bebió agua fresca'],
  bathe: ['Took a bubble bath', 'Otti kuplakylvyn', 'Baloncuklu banyo yaptı', 'Nahm ein Schaumbad', 'A pris un bain moussant', 'Tomó un baño de burbujas'],
  brush: ['Got a gentle brushing', 'Sai hellän harjauksen', 'Nazikçe tarandı', 'Wurde sanft gebürstet', 'A reçu un brossage tout doux', 'Recibió un cepillado suave'],
  'clean-room': ['Room was cleaned', 'Huone siivottiin', 'Oda temizlendi', 'Das Zimmer wurde geputzt', 'La pièce a été rangée', 'La habitación se limpió'],
  medicine: ['Took {medicine}', 'Otti: {medicine}', '{medicine} içti', 'Nahm {medicine}', 'A pris {medicine}', 'Tomó {medicine}'],
  sleep: ['Curled up for a nap', 'Käpertyi päiväunille', 'Kıvrılıp şekerleme yaptı', 'Rollte sich für ein Nickerchen zusammen', 'S’est blotti pour une sieste', 'Se acurrucó para una siesta'],
  wake: ['Woke up', 'Heräsi', 'Uyandı', 'Wachte auf', 'S’est réveillé', 'Se despertó'],
  pet: ['Got gentle pets', 'Sai hellää silittelyä', 'Nazikçe sevildi', 'Wurde sanft gestreichelt', 'A reçu des caresses douces', 'Recibió caricias suaves'],
  hug: ['Got a warm hug', 'Sai lämpimän halauksen', 'Sıcak bir sarılma aldı', 'Bekam eine warme Umarmung', 'A reçu un câlin chaleureux', 'Recibió un abrazo cálido'],
  comfort: ['Was comforted', 'Sai lohtua', 'Teselli edildi', 'Wurde getröstet', 'A été réconforté', 'Recibió consuelo'],
  play: ['Played together', 'Pelattiin yhdessä', 'Birlikte oynandı', 'Zusammen gespielt', 'A joué ensemble', 'Jugaron juntos'],
  train: ['Practiced a new trick', 'Harjoiteltiin uutta temppua', 'Yeni bir numara çalışıldı', 'Einen neuen Trick geübt', 'A répété un nouveau tour', 'Practicaron un truco nuevo'],
  reward: ['Got praised', 'Sai kehuja', 'Övüldü', 'Wurde gelobt', 'A reçu des éloges', 'Recibió elogios'],
  hatch: ['Hatched from the egg', 'Kuoriutui munasta', 'Yumurtadan çıktı', 'Aus dem Ei geschlüpft', 'A éclos de l’œuf', 'Eclosionó del huevo'],
  evolve: ['Evolved into a {stage}!', 'Kehittyi muotoon {stage}!', '{stage} aşamasına evrimleşti!', 'Entwickelte sich zu {stage}!', 'A évolué en {stage} !', '¡Evolucionó a {stage}!'],
  evolveBranch: ['Evolved into a {stage} ({branch})!', 'Kehittyi muotoon {stage} ({branch})!', '{stage} ({branch}) aşamasına evrimleşti!', 'Entwickelte sich zu {stage} ({branch})!', 'A évolué en {stage} ({branch}) !', '¡Evolucionó a {stage} ({branch})!'],
  visit: ['Visited {host}’s home', 'Kävi kylässä huoneessa {host}', '{host} adlı dostun evini ziyaret etti', 'Besuchte {host}s Zuhause', 'A rendu visite à {host}', 'Visitó la casa de {host}'],
  visitedBy: ['{visitor} came to visit', '{visitor} tuli kylään', '{visitor} ziyarete geldi', '{visitor} kam zu Besuch', '{visitor} est venu en visite', '{visitor} vino de visita'],
  game: ['Played {game} (score {score})', 'Pelasi peliä {game} (pisteet {score})', '{game} oynadı (puan {score})', 'Spielte {game} (Punkte {score})', 'A joué à {game} (score {score})', 'Jugó a {game} (puntuación {score})'],
  giftSent: ['Sent {qty}× {food} as a gift', 'Lähetti lahjaksi {qty}× {food}', 'Hediye olarak {qty}× {food} gönderdi', 'Schickte {qty}× {food} als Geschenk', 'A envoyé {qty}× {food} en cadeau', 'Envió {qty}× {food} como regalo'],
  giftOpened: ['Opened a gift of {food} from {from}', 'Avasi lahjan: {food}, lähettäjä {from}', '{from} kişisinden {food} hediyesini açtı', 'Öffnete ein Geschenk mit {food} von {from}', 'A ouvert un cadeau de {food} de {from}', 'Abrió un regalo de {food} de {from}'],
  postcard: ['{name} the {species} says hello from level {level}!', '{name} ({species}) tervehtii tasolta {level}!', '{name} ({species}) {level}. seviyeden selam söylüyor!', '{name} ({species}) grüßt von Stufe {level}!', '{name} ({species}) dit bonjour depuis le niveau {level} !', '¡{name} ({species}) saluda desde el nivel {level}!'],
  'med.drops': ['Care Drops', 'Hoitopisarat', 'Bakım Damlaları', 'Pflegetropfen', 'Gouttes de soin', 'Gotas de cuidado'],
  'med.vitamins': ['Sunny Vitamins', 'Aurinkovitamiinit', 'Güneş Vitaminleri', 'Sonnenvitamine', 'Vitamines du soleil', 'Vitaminas de sol'],
};

export function activityText(locale: Locale, key: string, vars: Record<string, string | number> = {}): string {
  const row = ACTIVITY[key];
  if (!row) return key;
  let text = row[locale === 'en' ? 0 : LOCALES.indexOf(locale)];
  for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, String(v));
  return text;
}

/** Localize a stored activity row (plain English legacy text or structured i18n JSON). */
export function localizeActivityText(locale: Locale, stored: string): string {
  if (!stored.startsWith('{')) return stored;
  try {
    const parsed = JSON.parse(stored) as { __pawbitActivity?: boolean; en?: string; i18n?: StoredI18n };
    if (!parsed.__pawbitActivity || !parsed.i18n?.key) return stored;
    if (locale === 'en') return parsed.en || stored;
    if (!ACTIVITY[parsed.i18n.key]) return parsed.en || stored;
    return activityText(locale, parsed.i18n.key, resolveParams(locale, parsed.i18n.params || {}));
  } catch {
    return stored;
  }
}
