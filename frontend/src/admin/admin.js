/**
 * Espace d'administration — Centre Benchekroun.
 * Application monopage en JavaScript natif. Tout le texte est inséré via textContent (aucun innerHTML
 * de données) : une donnée patient ne peut jamais injecter de code dans l'interface.
 */
const CFG = JSON.parse(document.getElementById('admin-data').textContent);
const TZ = 'Africa/Casablanca';
const STATUSES = ['new', 'confirmed', 'done', 'cancelled', 'no_reply'];

/* ═════════════════════════ Traductions ═════════════════════════ */
const I18N = {
  fr: {
    appName: 'Administration', loading: 'Chargement…',
    login: { title: 'Espace d’administration', lead: 'Réservé à l’équipe du Centre Benchekroun.', email: 'E-mail', password: 'Mot de passe', submit: 'Se connecter', invalid: 'E-mail ou mot de passe incorrect.', locked: 'Compte temporairement verrouillé après plusieurs échecs. Réessayez dans {min} min.', rate: 'Trop de tentatives. Réessayez dans quelques minutes.' },
    nav: { dashboard: 'Tableau de bord', requests: 'Demandes', users: 'Comptes', audit: 'Journal', account: 'Mon compte', google: 'Avis Google', logout: 'Se déconnecter', site: 'Voir le site', menu: 'Menu' },
    roles: { admin: 'Administrateur', staff: 'Secrétariat' },
    status: { new: 'Nouvelle', confirmed: 'Confirmée', done: 'Terminée', cancelled: 'Annulée', no_reply: 'Sans suite' },
    period: { morning: 'Matin (dès 9h)', afternoon: 'Après-midi (jusqu’à 17h)' },
    langs: { fr: 'Français', ar: 'Arabe', en: 'Anglais' },
    dash: { title: 'Tableau de bord', today: 'Aujourd’hui', month: 'Ce mois-ci', total: 'Total', last14: '14 derniers jours', last12: '12 derniers mois', byExam: 'Par examen', recent: 'Dernières demandes', seeAll: 'Toutes les demandes', empty: 'Aucune demande pour le moment.' },
    g: { title: 'Avis Google', intro: 'Avis de la fiche Google officielle du centre, affichés sur la page d’accueil. Ils sont montrés tels que publiés sur Google : ils ne peuvent pas être modifiés ici.', connection: 'Connexion à Google', notConfigured: 'Non configuré', notConnected: 'Non connecté', connectedAdmin: 'Connecté le {date}', connectedEnv: 'Connecté (jeton fourni par le serveur)', setup: 'Renseignez GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET et GOOGLE_REDIRECT_URI sur le serveur (voir README → « Avis Google »).', redirect: 'Adresse de retour à déclarer dans Google Cloud :', connect: 'Connecter le compte Google', reconnect: 'Reconnecter', disconnect: 'Déconnecter', confirmDisconnect: 'Oublier la connexion Google ? Les avis déjà copiés restent affichés jusqu’à leur expiration (30 jours au plus).', location: 'Établissement', noLocation: 'Aucun établissement choisi.', choose: 'Choisir l’établissement', loadingLocations: 'Recherche des établissements…', noLocations: 'Aucun établissement accessible avec ce compte Google.', save: 'Enregistrer', sync: 'Synchronisation', every: 'Automatique toutes les {n} h.', lastSuccess: 'Dernière synchronisation réussie : {date}', never: 'Jamais synchronisé.', lastError: 'Dernière erreur ({date}) : {msg}', cache: '{n} avis copiés ({c} avec commentaire) · note Google {r} · {t} avis au total · copie valable jusqu’au {d}', noCache: 'Aucun avis en mémoire.', syncNow: 'Synchroniser maintenant', syncing: 'Synchronisation…', syncOk: 'Synchronisation réussie : {n} avis.', display: 'Affichage sur le site', enabled: 'Afficher la section « Ils nous font confiance » sur la page d’accueil', openMaps: 'Voir la fiche sur Google', back: { connected: 'Compte Google connecté. Choisissez maintenant l’établissement.' }, err: { not_configured: 'L’intégration n’est pas configurée sur le serveur.', not_connected: 'Aucun compte Google connecté.', reconnect_required: 'L’autorisation Google a expiré ou a été retirée : reconnectez le compte.', oauth_failed: 'La connexion à Google a échoué.', oauth_state: 'Lien de connexion expiré : recommencez.', oauth_denied: 'Autorisation refusée sur Google.', no_refresh_token: 'Google n’a pas fourni d’autorisation durable : retirez l’accès dans votre compte Google puis reconnectez.', scope_missing: 'L’autorisation « Business Profile » n’a pas été accordée.', permission_denied: 'Ce compte Google n’a pas accès à cet établissement (propriétaire ou gestionnaire requis).', api_not_enabled: 'API Google Business Profile non activée ou accès non approuvé pour ce projet Google Cloud.', quota: 'Quota Google atteint ou accès à l’API pas encore approuvé (quota 0).', location_not_found: 'Établissement introuvable (ou non vérifié) sur Google.', location_missing: 'Choisissez d’abord l’établissement.', network: 'Google est injoignable pour le moment.', invalid_response: 'Réponse inattendue de Google.', google_error: 'Erreur renvoyée par Google.', internal: 'Erreur interne.' } },
    rx: { title: 'Ordonnance médicale', none: 'Aucune ordonnance jointe.', received: 'Déposée le {date}', open: 'Ouvrir', download: 'Télécharger', delete: 'Supprimer l’ordonnance', confirmDelete: 'Supprimer définitivement l’ordonnance de la demande {ref} ? Le patient devra la présenter le jour de l’examen.', private: 'Document médical confidentiel : chaque consultation est enregistrée dans le journal.', badge: 'Ordonnance jointe', pdf: 'PDF', image: 'Image' },
    req: { title: 'Demandes de rendez-vous', search: 'Rechercher', searchPh: 'Nom, téléphone ou référence', all: 'Tous', status: 'Statut', exam: 'Examen', period: 'Préférence', from: 'Du', to: 'Au', reset: 'Réinitialiser', date: 'Reçue le', ref: 'Référence', patient: 'Patient', phone: 'Téléphone', none: 'Aucune demande ne correspond.', count: '{n} demande(s)', prev: 'Précédent', next: 'Suivant', page: 'Page {p} / {n}', note: 'Remarque' },
    detail: { title: 'Demande {ref}', received: 'Reçue le {date}', lang: 'Langue du patient', note: 'Remarque du patient', noNote: 'Aucune remarque.', status: 'Statut', staffNote: 'Note interne', staffNotePh: 'Visible uniquement par l’équipe.', save: 'Enregistrer la note', saved: 'Enregistré.', whatsapp: 'Écrire au patient sur WhatsApp', call: 'Appeler', delete: 'Supprimer définitivement', confirmDelete: 'Supprimer définitivement la demande {ref} ? Cette action est irréversible.', handled: 'Dernière mise à jour par {name}', expires: 'Suppression automatique le {date}', close: 'Fermer', reminder: 'Rappel : la demande n’est confirmée au patient que par votre message WhatsApp.', waTemplate: 'Bonjour {name}, ici le Centre Benchekroun, au sujet de votre demande {ref} ({exam}).' },
    users: { title: 'Comptes', add: 'Nouveau compte', name: 'Nom', email: 'E-mail', role: 'Rôle', state: 'État', lastLogin: 'Dernière connexion', active: 'Actif', inactive: 'Désactivé', locked: 'Verrouillé', mustChange: 'Mot de passe à changer', never: 'Jamais', edit: 'Modifier', resetPw: 'Nouveau mot de passe', unlock: 'Déverrouiller', deactivate: 'Désactiver', activate: 'Réactiver', create: 'Créer le compte', save: 'Enregistrer', tempPw: 'Mot de passe temporaire', tempHint: 'À transmettre de vive voix ; il devra être changé à la première connexion.', generate: 'Générer', copy: 'Copier', copied: 'Copié', you: 'vous', cancel: 'Annuler' },
    audit: { title: 'Journal d’activité', when: 'Date', who: 'Utilisateur', action: 'Action', target: 'Cible', empty: 'Aucune entrée.' },
    actions: { login: 'Connexion', login_failed: 'Échec de connexion', login_locked: 'Connexion refusée (verrouillé)', account_locked: 'Compte verrouillé', logout: 'Déconnexion', password_changed: 'Mot de passe changé', request_status: 'Statut modifié', request_note: 'Note interne modifiée', request_deleted: 'Demande supprimée', prescription_view: 'Ordonnance consultée', prescription_download: 'Ordonnance téléchargée', prescription_deleted: 'Ordonnance supprimée', google_connected: 'Google connecté', google_disconnected: 'Google déconnecté', google_settings: 'Réglages avis Google', google_sync: 'Avis Google synchronisés', user_created: 'Compte créé', user_updated: 'Compte modifié', user_password_reset: 'Mot de passe réinitialisé' },
    account: { title: 'Mon compte', current: 'Mot de passe actuel', new: 'Nouveau mot de passe', confirm: 'Confirmer le nouveau mot de passe', submit: 'Changer le mot de passe', done: 'Mot de passe changé. Les autres sessions ont été déconnectées.', forcedTitle: 'Choisissez votre mot de passe', forcedLead: 'Pour sécuriser votre compte, remplacez le mot de passe temporaire avant de continuer.', policy: '12 caractères minimum. Une phrase de passe est idéale (ex. : « Trois cafés au soleil de Fès »). Évitez votre nom ou votre e-mail.' },
    errors: { required: 'Champ requis.', invalid: 'Valeur invalide.', too_short: '12 caractères minimum.', too_long: 'Trop long.', weak: 'Mot de passe trop courant.', personal: 'Ne doit pas contenir votre nom ou e-mail.', same: 'Doit être différent de l’actuel.', wrong: 'Mot de passe actuel incorrect.', mismatch: 'Les mots de passe ne correspondent pas.', email_taken: 'Un compte existe déjà avec cet e-mail.', last_admin: 'Impossible : il doit rester au moins un administrateur actif.', cannot_demote_self: 'Vous ne pouvez pas retirer vos propres droits.', forbidden: 'Action non autorisée.', server: 'Erreur du serveur. Réessayez.', network: 'Connexion impossible. Vérifiez le réseau.', session_expired: 'Session expirée : reconnectez-vous.' },
  },
  en: {
    appName: 'Administration', loading: 'Loading…',
    login: { title: 'Administration', lead: 'Restricted to the Centre Benchekroun team.', email: 'Email', password: 'Password', submit: 'Sign in', invalid: 'Incorrect email or password.', locked: 'Account temporarily locked after several failures. Try again in {min} min.', rate: 'Too many attempts. Try again in a few minutes.' },
    nav: { dashboard: 'Dashboard', requests: 'Requests', users: 'Accounts', audit: 'Activity log', account: 'My account', google: 'Google reviews', logout: 'Sign out', site: 'View site', menu: 'Menu' },
    roles: { admin: 'Administrator', staff: 'Front desk' },
    status: { new: 'New', confirmed: 'Confirmed', done: 'Completed', cancelled: 'Cancelled', no_reply: 'No follow-up' },
    period: { morning: 'Morning (from 9am)', afternoon: 'Afternoon (until 5pm)' },
    langs: { fr: 'French', ar: 'Arabic', en: 'English' },
    dash: { title: 'Dashboard', today: 'Today', month: 'This month', total: 'Total', last14: 'Last 14 days', last12: 'Last 12 months', byExam: 'By exam', recent: 'Latest requests', seeAll: 'All requests', empty: 'No requests yet.' },
    g: { title: 'Google reviews', intro: 'Reviews from the center’s official Google profile, shown on the home page. They are displayed exactly as published on Google and cannot be edited here.', connection: 'Google connection', notConfigured: 'Not configured', notConnected: 'Not connected', connectedAdmin: 'Connected on {date}', connectedEnv: 'Connected (token provided by the server)', setup: 'Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REDIRECT_URI on the server (see README → “Google reviews”).', redirect: 'Redirect URI to register in Google Cloud:', connect: 'Connect Google account', reconnect: 'Reconnect', disconnect: 'Disconnect', confirmDisconnect: 'Forget the Google connection? Reviews already copied stay visible until they expire (30 days at most).', location: 'Business location', noLocation: 'No location selected.', choose: 'Choose location', loadingLocations: 'Looking for locations…', noLocations: 'No location is accessible with this Google account.', save: 'Save', sync: 'Synchronization', every: 'Automatic every {n} h.', lastSuccess: 'Last successful sync: {date}', never: 'Never synchronized.', lastError: 'Last error ({date}): {msg}', cache: '{n} reviews copied ({c} with text) · Google rating {r} · {t} reviews in total · copy valid until {d}', noCache: 'No reviews in memory.', syncNow: 'Sync now', syncing: 'Synchronizing…', syncOk: 'Sync successful: {n} reviews.', display: 'Display on the website', enabled: 'Show the “They trust us” section on the home page', openMaps: 'View the profile on Google', back: { connected: 'Google account connected. Now choose the location.' }, err: { not_configured: 'The integration is not configured on the server.', not_connected: 'No Google account connected.', reconnect_required: 'Google authorization expired or was revoked: reconnect the account.', oauth_failed: 'Google sign-in failed.', oauth_state: 'Connection link expired: please start again.', oauth_denied: 'Authorization denied on Google.', no_refresh_token: 'Google did not provide lasting authorization: remove access in your Google account, then reconnect.', scope_missing: 'The “Business Profile” permission was not granted.', permission_denied: 'This Google account cannot access this location (owner or manager required).', api_not_enabled: 'Google Business Profile API not enabled or access not approved for this Google Cloud project.', quota: 'Google quota reached or API access not yet approved (quota 0).', location_not_found: 'Location not found (or not verified) on Google.', location_missing: 'Choose the location first.', network: 'Google is unreachable right now.', invalid_response: 'Unexpected response from Google.', google_error: 'Error returned by Google.', internal: 'Internal error.' } },
    rx: { title: 'Medical prescription', none: 'No prescription attached.', received: 'Uploaded {date}', open: 'Open', download: 'Download', delete: 'Delete prescription', confirmDelete: 'Permanently delete the prescription for request {ref}? The patient will need to bring it on the day of the examination.', private: 'Confidential medical document: every access is recorded in the audit log.', badge: 'Prescription attached', pdf: 'PDF', image: 'Image' },
    req: { title: 'Appointment requests', search: 'Search', searchPh: 'Name, phone or reference', all: 'All', status: 'Status', exam: 'Exam', period: 'Preference', from: 'From', to: 'To', reset: 'Reset', date: 'Received', ref: 'Reference', patient: 'Patient', phone: 'Phone', none: 'No matching requests.', count: '{n} request(s)', prev: 'Previous', next: 'Next', page: 'Page {p} / {n}', note: 'Note' },
    detail: { title: 'Request {ref}', received: 'Received {date}', lang: 'Patient language', note: 'Patient note', noNote: 'No note.', status: 'Status', staffNote: 'Internal note', staffNotePh: 'Visible to the team only.', save: 'Save note', saved: 'Saved.', whatsapp: 'Message the patient on WhatsApp', call: 'Call', delete: 'Delete permanently', confirmDelete: 'Permanently delete request {ref}? This cannot be undone.', handled: 'Last updated by {name}', expires: 'Automatic deletion on {date}', close: 'Close', reminder: 'Reminder: the patient’s appointment is only confirmed by your WhatsApp message.', waTemplate: 'Hello {name}, this is Centre Benchekroun regarding your request {ref} ({exam}).' },
    users: { title: 'Accounts', add: 'New account', name: 'Name', email: 'Email', role: 'Role', state: 'Status', lastLogin: 'Last sign-in', active: 'Active', inactive: 'Deactivated', locked: 'Locked', mustChange: 'Must change password', never: 'Never', edit: 'Edit', resetPw: 'New password', unlock: 'Unlock', deactivate: 'Deactivate', activate: 'Reactivate', create: 'Create account', save: 'Save', tempPw: 'Temporary password', tempHint: 'Share it in person; it must be changed at first sign-in.', generate: 'Generate', copy: 'Copy', copied: 'Copied', you: 'you', cancel: 'Cancel' },
    audit: { title: 'Activity log', when: 'Date', who: 'User', action: 'Action', target: 'Target', empty: 'No entries.' },
    actions: { login: 'Sign-in', login_failed: 'Failed sign-in', login_locked: 'Sign-in refused (locked)', account_locked: 'Account locked', logout: 'Sign-out', password_changed: 'Password changed', request_status: 'Status changed', request_note: 'Internal note changed', request_deleted: 'Request deleted', prescription_view: 'Prescription viewed', prescription_download: 'Prescription downloaded', prescription_deleted: 'Prescription deleted', google_connected: 'Google connected', google_disconnected: 'Google disconnected', google_settings: 'Google reviews settings', google_sync: 'Google reviews synced', user_created: 'Account created', user_updated: 'Account updated', user_password_reset: 'Password reset' },
    account: { title: 'My account', current: 'Current password', new: 'New password', confirm: 'Confirm new password', submit: 'Change password', done: 'Password changed. Other sessions have been signed out.', forcedTitle: 'Choose your password', forcedLead: 'To secure your account, replace the temporary password before continuing.', policy: 'At least 12 characters. A passphrase is ideal (e.g. “Three coffees in the Fez sun”). Avoid your name or email.' },
    errors: { required: 'Required.', invalid: 'Invalid value.', too_short: 'At least 12 characters.', too_long: 'Too long.', weak: 'Password too common.', personal: 'Must not contain your name or email.', same: 'Must differ from the current one.', wrong: 'Current password is incorrect.', mismatch: 'Passwords do not match.', email_taken: 'An account already uses this email.', last_admin: 'Not possible: at least one active administrator must remain.', cannot_demote_self: 'You cannot remove your own rights.', forbidden: 'Action not allowed.', server: 'Server error. Please retry.', network: 'Cannot connect. Check the network.', session_expired: 'Session expired: please sign in again.' },
  },
  ar: {
    appName: 'الإدارة', loading: 'جارٍ التحميل…',
    login: { title: 'فضاء الإدارة', lead: 'مخصّص لفريق مركز بنشقرون.', email: 'البريد الإلكتروني', password: 'كلمة المرور', submit: 'تسجيل الدخول', invalid: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.', locked: 'الحساب مقفل مؤقتًا بعد عدة محاولات فاشلة. أعد المحاولة بعد {min} دقيقة.', rate: 'محاولات كثيرة. أعد المحاولة بعد بضع دقائق.' },
    nav: { dashboard: 'لوحة القيادة', requests: 'الطلبات', users: 'الحسابات', audit: 'سجل النشاط', account: 'حسابي', google: 'تقييمات Google', logout: 'تسجيل الخروج', site: 'عرض الموقع', menu: 'القائمة' },
    roles: { admin: 'مدير', staff: 'الكتابة' },
    status: { new: 'جديد', confirmed: 'مؤكَّد', done: 'منجز', cancelled: 'ملغى', no_reply: 'دون متابعة' },
    period: { morning: 'صباحًا (من 9:00)', afternoon: 'بعد الظهر (إلى 17:00)' },
    langs: { fr: 'الفرنسية', ar: 'العربية', en: 'الإنجليزية' },
    dash: { title: 'لوحة القيادة', today: 'اليوم', month: 'هذا الشهر', total: 'المجموع', last14: 'آخر 14 يومًا', last12: 'آخر 12 شهرًا', byExam: 'حسب الفحص', recent: 'آخر الطلبات', seeAll: 'كل الطلبات', empty: 'لا توجد طلبات حاليًا.' },
    g: { title: 'تقييمات Google', intro: 'تقييمات الملف الرسمي للمركز على Google، المعروضة في الصفحة الرئيسية. تُعرض كما نُشرت على Google ولا يمكن تعديلها هنا.', connection: 'الاتصال بـ Google', notConfigured: 'غير مُهيّأ', notConnected: 'غير متصل', connectedAdmin: 'متصل منذ {date}', connectedEnv: 'متصل (رمز مقدَّم من الخادم)', setup: 'أدخلوا GOOGLE_CLIENT_ID وGOOGLE_CLIENT_SECRET وGOOGLE_REDIRECT_URI في الخادم (انظر README).', redirect: 'عنوان الرجوع الواجب تسجيله في Google Cloud:', connect: 'ربط حساب Google', reconnect: 'إعادة الربط', disconnect: 'فصل', confirmDisconnect: 'نسيان الاتصال بـ Google؟ تبقى التقييمات المنسوخة معروضة حتى انتهاء صلاحيتها (30 يومًا كحد أقصى).', location: 'المؤسسة', noLocation: 'لم تُختر أي مؤسسة.', choose: 'اختيار المؤسسة', loadingLocations: 'جارٍ البحث عن المؤسسات…', noLocations: 'لا توجد مؤسسة متاحة بهذا الحساب.', save: 'حفظ', sync: 'المزامنة', every: 'تلقائية كل {n} ساعة.', lastSuccess: 'آخر مزامنة ناجحة: {date}', never: 'لم تتم أي مزامنة.', lastError: 'آخر خطأ ({date}): {msg}', cache: '{n} تقييم منسوخ ({c} بتعليق) · تقييم Google {r} · {t} تقييم إجمالًا · صالحة حتى {d}', noCache: 'لا توجد تقييمات محفوظة.', syncNow: 'مزامنة الآن', syncing: 'جارٍ المزامنة…', syncOk: 'تمت المزامنة: {n} تقييم.', display: 'العرض على الموقع', enabled: 'عرض قسم «يثقون بنا» في الصفحة الرئيسية', openMaps: 'عرض الملف على Google', back: { connected: 'تم ربط حساب Google. اختاروا الآن المؤسسة.' }, err: { not_configured: 'التكامل غير مُهيّأ على الخادم.', not_connected: 'لا يوجد حساب Google مرتبط.', reconnect_required: 'انتهى تفويض Google أو سُحب: أعيدوا ربط الحساب.', oauth_failed: 'فشل الاتصال بـ Google.', oauth_state: 'انتهت صلاحية رابط الاتصال: أعيدوا المحاولة.', oauth_denied: 'رُفض التفويض على Google.', no_refresh_token: 'لم يمنح Google تفويضًا دائمًا: أزيلوا الوصول من حسابكم ثم أعيدوا الربط.', scope_missing: 'لم يُمنح إذن «Business Profile».', permission_denied: 'لا يملك هذا الحساب صلاحية الوصول إلى هذه المؤسسة.', api_not_enabled: 'واجهة Google Business Profile غير مفعّلة أو الوصول غير معتمد لهذا المشروع.', quota: 'تم بلوغ حصة Google أو لم يُعتمد الوصول بعد (الحصة 0).', location_not_found: 'المؤسسة غير موجودة (أو غير موثّقة) على Google.', location_missing: 'اختاروا المؤسسة أولًا.', network: 'تعذّر الوصول إلى Google حاليًا.', invalid_response: 'ردّ غير متوقع من Google.', google_error: 'خطأ من Google.', internal: 'خطأ داخلي.' } },
    rx: { title: 'الوصفة الطبية', none: 'لا توجد وصفة مرفقة.', received: 'أُرسلت في {date}', open: 'فتح', download: 'تنزيل', delete: 'حذف الوصفة', confirmDelete: 'حذف وصفة الطلب {ref} نهائيًا؟ سيتعيّن على المريض إحضارها يوم الفحص.', private: 'وثيقة طبية سرية: يُسجَّل كل اطلاع في السجل.', badge: 'وصفة مرفقة', pdf: 'PDF', image: 'صورة' },
    req: { title: 'طلبات المواعيد', search: 'بحث', searchPh: 'الاسم أو الهاتف أو المرجع', all: 'الكل', status: 'الحالة', exam: 'الفحص', period: 'التفضيل', from: 'من', to: 'إلى', reset: 'إعادة تعيين', date: 'تاريخ الاستلام', ref: 'المرجع', patient: 'المريض', phone: 'الهاتف', none: 'لا توجد طلبات مطابقة.', count: '{n} طلب', prev: 'السابق', next: 'التالي', page: 'صفحة {p} / {n}', note: 'ملاحظة' },
    detail: { title: 'الطلب {ref}', received: 'استُلم في {date}', lang: 'لغة المريض', note: 'ملاحظة المريض', noNote: 'لا توجد ملاحظة.', status: 'الحالة', staffNote: 'ملاحظة داخلية', staffNotePh: 'مرئية للفريق فقط.', save: 'حفظ الملاحظة', saved: 'تم الحفظ.', whatsapp: 'مراسلة المريض عبر واتساب', call: 'اتصال', delete: 'حذف نهائي', confirmDelete: 'حذف الطلب {ref} نهائيًا؟ لا يمكن التراجع.', handled: 'آخر تحديث بواسطة {name}', expires: 'حذف تلقائي في {date}', close: 'إغلاق', reminder: 'تذكير: لا يُؤكَّد موعد المريض إلا برسالتكم عبر واتساب.', waTemplate: 'السلام عليكم {name}، معكم مركز بنشقرون بخصوص طلبكم {ref} ({exam}).' },
    users: { title: 'الحسابات', add: 'حساب جديد', name: 'الاسم', email: 'البريد الإلكتروني', role: 'الدور', state: 'الحالة', lastLogin: 'آخر دخول', active: 'نشط', inactive: 'معطّل', locked: 'مقفل', mustChange: 'يجب تغيير كلمة المرور', never: 'أبدًا', edit: 'تعديل', resetPw: 'كلمة مرور جديدة', unlock: 'فتح القفل', deactivate: 'تعطيل', activate: 'إعادة التفعيل', create: 'إنشاء الحساب', save: 'حفظ', tempPw: 'كلمة مرور مؤقتة', tempHint: 'تُبلَّغ شفهيًا، ويجب تغييرها عند أول دخول.', generate: 'توليد', copy: 'نسخ', copied: 'تم النسخ', you: 'أنت', cancel: 'إلغاء' },
    audit: { title: 'سجل النشاط', when: 'التاريخ', who: 'المستخدم', action: 'الإجراء', target: 'الهدف', empty: 'لا توجد عناصر.' },
    actions: { login: 'تسجيل الدخول', login_failed: 'فشل تسجيل الدخول', login_locked: 'رفض الدخول (مقفل)', account_locked: 'قفل الحساب', logout: 'تسجيل الخروج', password_changed: 'تغيير كلمة المرور', request_status: 'تغيير الحالة', request_note: 'تعديل الملاحظة الداخلية', request_deleted: 'حذف طلب', prescription_view: 'الاطلاع على وصفة', prescription_download: 'تنزيل وصفة', prescription_deleted: 'حذف وصفة', google_connected: 'ربط Google', google_disconnected: 'فصل Google', google_settings: 'إعدادات تقييمات Google', google_sync: 'مزامنة تقييمات Google', user_created: 'إنشاء حساب', user_updated: 'تعديل حساب', user_password_reset: 'إعادة تعيين كلمة المرور' },
    account: { title: 'حسابي', current: 'كلمة المرور الحالية', new: 'كلمة المرور الجديدة', confirm: 'تأكيد كلمة المرور الجديدة', submit: 'تغيير كلمة المرور', done: 'تم تغيير كلمة المرور، وتم إنهاء الجلسات الأخرى.', forcedTitle: 'اختر كلمة مرورك', forcedLead: 'لتأمين حسابك، استبدل كلمة المرور المؤقتة قبل المتابعة.', policy: '12 حرفًا على الأقل. عبارة مرور طويلة مثالية. تجنّب اسمك أو بريدك الإلكتروني.' },
    errors: { required: 'حقل مطلوب.', invalid: 'قيمة غير صالحة.', too_short: '12 حرفًا على الأقل.', too_long: 'طويل جدًا.', weak: 'كلمة مرور شائعة جدًا.', personal: 'يجب ألا تحتوي على اسمك أو بريدك.', same: 'يجب أن تختلف عن الحالية.', wrong: 'كلمة المرور الحالية غير صحيحة.', mismatch: 'كلمتا المرور غير متطابقتين.', email_taken: 'يوجد حساب بهذا البريد.', last_admin: 'غير ممكن: يجب أن يبقى مدير نشط واحد على الأقل.', cannot_demote_self: 'لا يمكنك سحب صلاحياتك.', forbidden: 'إجراء غير مسموح.', server: 'خطأ في الخادم. أعد المحاولة.', network: 'تعذّر الاتصال. تحقّق من الشبكة.', session_expired: 'انتهت الجلسة: سجّل الدخول من جديد.' },
  },
};

let lang = 'fr';
try {
  lang = ['fr', 'ar', 'en'].includes(localStorage.getItem('admin_lang')) ? localStorage.getItem('admin_lang') : 'fr';
} catch {}
const LOCALE = { fr: 'fr-FR', ar: 'ar-MA', en: 'en-GB' };

function t(path, vars) {
  const v = path.split('.').reduce((o, k) => o?.[k], I18N[lang]) ?? path.split('.').reduce((o, k) => o?.[k], I18N.fr) ?? path;
  return vars ? String(v).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)) : v;
}
const examName = (id) => CFG.exams[id]?.[lang] ?? CFG.exams[id]?.fr ?? id;
const fmtDate = (d, opts = { dateStyle: 'medium', timeStyle: 'short' }) => (d ? new Intl.DateTimeFormat(LOCALE[lang], { ...opts, timeZone: TZ }).format(new Date(d)) : '—');

/* ═════════════════════════ DOM ═════════════════════════ */
/** h('div', { class: 'x', onclick: fn }, 'texte', enfant…) — le texte est toujours inséré comme texte. */
function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}
const ICON = {
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  inbox: 'M4 13l2.5-8h11L20 13v6H4zM4 13h5l1 2h4l1-2h5',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a6 6 0 0 1 12 0v1M16 3.5a4 4 0 0 1 0 7.5M22 21v-1a6 6 0 0 0-4-5.6',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  user: 'M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM4 21a8 8 0 0 1 16 0',
  out: 'M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3',
  ext: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6L6 18',
  wa: 'M4.2 19.8l1.1-3.9A8.5 8.5 0 1 1 8.4 19z',
  phone: 'M5 4h3.5l1.6 4.2-2.2 1.4a11 11 0 0 0 6.5 6.5l1.4-2.2L20 15.5V19a1.5 1.5 0 0 1-1.6 1.5C10.6 20 4 13.4 3.5 5.6A1.5 1.5 0 0 1 5 4z',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z',
  doc: 'M14 3.5H7A1.5 1.5 0 0 0 5.5 5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8zM14 3.5V8h4.5M8.5 12.5h7M8.5 16h5',
  down: 'M12 4v12M7 11l5 5 5-5M5 20h14',
};
function icon(name, size = 18) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.6');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', ICON[name]);
  svg.append(p);
  return svg;
}
const app = document.getElementById('app');
function mount(...nodes) {
  app.replaceChildren(...nodes);
}

/* ═════════════════════════ API ═════════════════════════ */
class ApiError extends Error {
  constructor(status, body) {
    super(body?.error ?? 'server');
    this.status = status;
    this.code = body?.error ?? 'server';
    this.details = body?.details;
  }
}
async function api(method, path, body) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json', Accept: 'application/json' } : { Accept: 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, { error: 'network' });
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (res.ok) return data;
  const err = new ApiError(res.status, data);
  if (res.status === 401 && !path.startsWith('/auth/login')) {
    state.user = null;
    renderLogin(t('errors.session_expired'));
  } else if (err.code === 'password_change_required') {
    renderForcedPassword();
  }
  throw err;
}
const errText = (err) => t(`errors.${err.code}`) !== `errors.${err.code}` ? t(`errors.${err.code}`) : t('errors.server');

/* ═════════════════════════ État & routage ═════════════════════════ */
const state = { user: null, filters: { page: 1 } };

function setLang(l) {
  lang = l;
  try {
    localStorage.setItem('admin_lang', l);
  } catch {}
  document.documentElement.lang = l;
  document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
  document.title = `${t('appName')} — Centre Benchekroun`;
}

function route() {
  if (!state.user) return;
  const [, page = '', id] = location.hash.replace(/^#/, '').split('/');
  // Lien reçu dans le message WhatsApp d'un patient : #/r/BK-XXXXXX → fiche de la demande.
  if (page === 'r') return void openByRef(id);
  const isAdmin = state.user.role === 'admin';
  const views = { '': viewDashboard, requests: viewRequests, users: isAdmin ? viewUsers : null, audit: isAdmin ? viewAudit : null, google: isAdmin ? viewGoogle : null, account: viewAccount };
  const view = views[page] ?? viewDashboard;
  renderShell(page in views && views[page] ? page : '', view, id);
}
window.addEventListener('hashchange', route);

async function openByRef(ref) {
  const clean = String(ref ?? '').toUpperCase();
  try {
    if (!/^BK-[2-9A-HJ-NP-Z]{6}$/.test(clean)) throw new Error('not_found');
    const { items } = await api('GET', `/admin/requests?q=${encodeURIComponent(clean)}`);
    const hit = items.find((r) => r.ref === clean);
    location.replace(hit ? `#/requests/${hit.id}` : '#/requests');
  } catch {
    location.replace('#/requests');
  }
}

/* ═════════════════════════ Connexion ═════════════════════════ */
function langPicker() {
  return h(
    'div',
    { class: 'lang', role: 'group', 'aria-label': 'Langue / Language / اللغة' },
    ['fr', 'ar', 'en'].map((l) =>
      h('button', { type: 'button', class: l === lang ? 'is-current' : '', 'aria-pressed': String(l === lang), lang: l, onclick: () => { setLang(l); state.user ? route() : renderLogin(); } }, l === 'ar' ? 'ع' : l.toUpperCase()),
    ),
  );
}
function brand() {
  return h('div', { class: 'brand' }, h('span', { class: 'brand__mark', 'aria-hidden': 'true' }), h('span', { class: 'brand__name' }, 'Centre Benchekroun'));
}

function field({ label, name, type = 'text', value = '', autocomplete, required = true, hint, ...rest }) {
  const id = `f-${name}-${Math.random().toString(36).slice(2, 7)}`;
  const input = h('input', { class: 'input', id, name, type, value, autocomplete, required, 'aria-describedby': `${id}-err${hint ? ` ${id}-hint` : ''}`, ...rest });
  return h(
    'div',
    { class: 'field', dataset: { name } },
    h('label', { class: 'field__label', for: id }, label),
    input,
    hint ? h('p', { class: 'field__hint', id: `${id}-hint` }, hint) : null,
    h('p', { class: 'field__error', id: `${id}-err`, hidden: true }),
  );
}
function setFieldErrors(form, details = {}) {
  let first = null;
  form.querySelectorAll('.field[data-name]').forEach((f) => {
    const code = details[f.dataset.name];
    const err = f.querySelector('.field__error');
    const input = f.querySelector('input, textarea, select');
    err.textContent = code ? t(`errors.${code}`) : '';
    err.hidden = !code;
    if (code) {
      input.setAttribute('aria-invalid', 'true');
      first ??= input;
    } else input.removeAttribute('aria-invalid');
  });
  first?.focus();
}
function formAlert(form, msg) {
  let box = form.querySelector('.alert');
  if (!box) {
    box = h('p', { class: 'alert', role: 'alert' });
    form.querySelector('.form__actions')?.before(box);
  }
  box.textContent = msg;
  box.hidden = !msg;
}
function busy(btn, on) {
  btn.disabled = on;
  btn.classList.toggle('is-busy', on);
}

function renderLogin(message) {
  setLang(lang);
  const form = h(
    'form',
    { class: 'auth__form', novalidate: true },
    field({ label: t('login.email'), name: 'email', type: 'email', autocomplete: 'username', autofocus: true, maxlength: 254 }),
    field({ label: t('login.password'), name: 'password', type: 'password', autocomplete: 'current-password', maxlength: 128 }),
    h('div', { class: 'form__actions' }, h('button', { class: 'btn btn--primary btn--block', type: 'submit' }, t('login.submit'))),
  );
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const email = String(fd.get('email')).trim();
    const password = String(fd.get('password'));
    const missing = {};
    if (!email) missing.email = 'required';
    if (!password) missing.password = 'required';
    setFieldErrors(form, missing);
    if (Object.keys(missing).length) return;
    const btn = form.querySelector('button[type=submit]');
    busy(btn, true);
    try {
      const { user } = await api('POST', '/auth/login', { email, password });
      state.user = user;
      if (user.mustChangePassword) renderForcedPassword();
      else route();
    } catch (err) {
      if (err.code === 'locked') formAlert(form, t('login.locked', { min: Math.max(1, Math.ceil((err.details?.retryAfter ?? 60) / 60)) }));
      else if (err.code === 'rate_limited') formAlert(form, t('login.rate'));
      else if (err.code === 'invalid_credentials' || err.code === 'validation') formAlert(form, t('login.invalid'));
      else formAlert(form, errText(err));
      form.elements.password.value = '';
    } finally {
      busy(btn, false);
    }
  });
  if (message) queueMicrotask(() => formAlert(form, message));
  mount(
    h(
      'main',
      { class: 'auth' },
      h('div', { class: 'auth__card' }, h('div', { class: 'auth__top' }, brand(), langPicker()), h('h1', { class: 'auth__title' }, t('login.title')), h('p', { class: 'auth__lead' }, t('login.lead')), form),
    ),
  );
}

function passwordForm({ onDone, forced = false }) {
  const form = h(
    'form',
    { class: 'stack', novalidate: true },
    field({ label: t('account.current'), name: 'currentPassword', type: 'password', autocomplete: 'current-password' }),
    field({ label: t('account.new'), name: 'newPassword', type: 'password', autocomplete: 'new-password', minlength: 12, maxlength: 72, hint: t('account.policy') }),
    field({ label: t('account.confirm'), name: 'confirm', type: 'password', autocomplete: 'new-password' }),
    h('div', { class: 'form__actions' }, h('button', { class: `btn btn--primary${forced ? ' btn--block' : ''}`, type: 'submit' }, t('account.submit'))),
  );
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    formAlert(form, '');
    const fd = new FormData(form);
    const body = { currentPassword: String(fd.get('currentPassword')), newPassword: String(fd.get('newPassword')) };
    const local = {};
    if (!body.currentPassword) local.currentPassword = 'required';
    if (body.newPassword.length < 12) local.newPassword = 'too_short';
    if (body.newPassword !== fd.get('confirm')) local.confirm = 'mismatch';
    setFieldErrors(form, local);
    if (Object.keys(local).length) return;
    const btn = form.querySelector('button[type=submit]');
    busy(btn, true);
    try {
      const { user } = await api('POST', '/auth/password', body);
      state.user = user;
      form.reset();
      onDone();
    } catch (err) {
      if (err.code === 'validation') setFieldErrors(form, err.details);
      else formAlert(form, errText(err));
    } finally {
      busy(btn, false);
    }
  });
  return form;
}

function renderForcedPassword() {
  mount(
    h(
      'main',
      { class: 'auth' },
      h(
        'div',
        { class: 'auth__card' },
        h('div', { class: 'auth__top' }, brand(), langPicker()),
        h('h1', { class: 'auth__title' }, t('account.forcedTitle')),
        h('p', { class: 'auth__lead' }, t('account.forcedLead')),
        passwordForm({ forced: true, onDone: () => route() }),
        h('button', { class: 'btn btn--ghost btn--block', type: 'button', onclick: logout }, t('nav.logout')),
      ),
    ),
  );
}

async function logout() {
  try {
    await api('POST', '/auth/logout');
  } catch {}
  state.user = null;
  location.hash = '';
  renderLogin();
}

/* ═════════════════════════ Coquille ═════════════════════════ */
function renderShell(page, view, id) {
  const isAdmin = state.user.role === 'admin';
  const links = [
    ['', 'grid', t('nav.dashboard')],
    ['requests', 'inbox', t('nav.requests')],
    isAdmin && ['users', 'users', t('nav.users')],
    isAdmin && ['audit', 'list', t('nav.audit')],
    isAdmin && ['google', 'star', t('nav.google')],
    ['account', 'user', t('nav.account')],
  ].filter(Boolean);
  const nav = h(
    'nav',
    { class: 'side__nav', 'aria-label': t('nav.menu') },
    links.map(([p, ic, label]) => h('a', { href: `#/${p}`, class: 'side__link', 'aria-current': p === page ? 'page' : null }, icon(ic), h('span', {}, label))),
  );
  const side = h(
    'aside',
    { class: 'side', id: 'side' },
    h('div', { class: 'side__top' }, brand()),
    nav,
    h(
      'div',
      { class: 'side__foot' },
      h('a', { class: 'side__link', href: '/', target: '_blank', rel: 'noopener' }, icon('ext'), h('span', {}, t('nav.site'))),
      h('div', { class: 'side__user' }, h('strong', {}, state.user.name), h('span', {}, t(`roles.${state.user.role}`))),
      langPicker(),
      h('button', { class: 'side__link', type: 'button', onclick: logout }, icon('out'), h('span', {}, t('nav.logout'))),
    ),
  );
  const toggle = h('button', { class: 'topbar__menu', type: 'button', 'aria-controls': 'side', 'aria-expanded': 'false', onclick: (e) => {
    const open = e.currentTarget.getAttribute('aria-expanded') !== 'true';
    e.currentTarget.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('side-open', open);
  } }, icon('menu', 22), h('span', { class: 'sr-only' }, t('nav.menu')));
  side.addEventListener('click', (e) => {
    if (e.target.closest('a')) document.body.classList.remove('side-open');
  });
  const main = h('main', { class: 'main', id: 'main', tabindex: '-1' }, h('p', { class: 'muted' }, t('loading')));
  mount(h('div', { class: 'shell' }, h('header', { class: 'topbar' }, toggle, brand()), side, main));
  document.body.classList.remove('side-open');
  view(main, id).catch((err) => {
    if (err?.status === 401 || err?.code === 'password_change_required') return;
    main.replaceChildren(h('p', { class: 'alert' }, errText(err)));
  });
}

function pageHead(title, ...extra) {
  return h('div', { class: 'page-head' }, h('h1', { class: 'page-title' }, title), ...extra);
}
function statusBadge(s) {
  return h('span', { class: `badge badge--${s}` }, t(`status.${s}`));
}

/* ═════════════════════════ Tableau de bord ═════════════════════════ */
async function viewDashboard(main) {
  const s = await api('GET', '/admin/stats');
  const tiles = [
    ['new', t('status.new'), s.status.new, true],
    ['confirmed', t('status.confirmed'), s.status.confirmed],
    ['today', t('dash.today'), s.today],
    ['month', t('dash.month'), s.month],
    ['done', t('status.done'), s.status.done],
    ['cancelled', `${t('status.cancelled')} · ${t('status.no_reply')}`, s.status.cancelled + s.status.no_reply],
  ];
  const bars = (items, labelFn) => {
    const max = Math.max(1, ...items.map((i) => i.n));
    return h(
      'ol',
      { class: 'bars' },
      items.map((i) =>
        h('li', { class: 'bars__item', title: `${labelFn(i, true)} : ${i.n}` }, h('span', { class: 'bars__val' }, i.n || ''), h('span', { class: 'bars__bar', dataset: { h: String(Math.round((i.n / max) * 100)) } }), h('span', { class: 'bars__label' }, labelFn(i))),
      ),
    );
  };
  const dayLabel = (i, long) => new Intl.DateTimeFormat(LOCALE[lang], long ? { dateStyle: 'medium', timeZone: 'UTC' } : { day: 'numeric', timeZone: 'UTC' }).format(new Date(`${i.date}T12:00:00Z`));
  const monthLabel = (i, long) => new Intl.DateTimeFormat(LOCALE[lang], long ? { month: 'long', year: 'numeric', timeZone: 'UTC' } : { month: 'short', timeZone: 'UTC' }).format(new Date(`${i.month}-15T12:00:00Z`));
  const maxExam = Math.max(1, ...Object.values(s.exams));

  main.replaceChildren(
    pageHead(t('dash.title')),
    h(
      'div',
      { class: 'tiles' },
      tiles.map(([key, label, n, accent]) =>
        h(key === 'new' ? 'a' : 'div', { class: `tile${accent ? ' tile--accent' : ''}`, href: key === 'new' ? '#/requests' : null, onclick: key === 'new' ? () => (state.filters = { page: 1, status: 'new' }) : null }, h('span', { class: 'tile__label' }, label), h('strong', { class: 'tile__n' }, String(n))),
      ),
    ),
    h(
      'div',
      { class: 'grid-2' },
      h('section', { class: 'panel' }, h('h2', { class: 'panel__title' }, t('dash.last14')), bars(s.days, dayLabel)),
      h('section', { class: 'panel' }, h('h2', { class: 'panel__title' }, t('dash.last12')), bars(s.months, monthLabel)),
    ),
    h(
      'div',
      { class: 'grid-2' },
      h(
        'section',
        { class: 'panel' },
        h('h2', { class: 'panel__title' }, t('dash.recent')),
        s.recent.length
          ? h('ul', { class: 'recent' }, s.recent.map((r) => h('li', {}, h('a', { href: `#/requests/${r.id}`, class: 'recent__row' }, h('span', { class: 'recent__name' }, r.name), h('span', { class: 'muted' }, `${examName(r.exam)} · ${fmtDate(r.createdAt)}`), statusBadge(r.status)))))
          : h('p', { class: 'muted' }, t('dash.empty')),
        h('a', { class: 'link', href: '#/requests', onclick: () => (state.filters = { page: 1 }) }, `${t('dash.seeAll')} →`),
      ),
      h(
        'section',
        { class: 'panel' },
        h('h2', { class: 'panel__title' }, t('dash.byExam')),
        h('ul', { class: 'hbars' }, Object.entries(s.exams).map(([id, n]) => h('li', {}, h('span', {}, examName(id)), h('span', { class: 'hbars__track' }, h('span', { class: 'hbars__fill', dataset: { w: String(Math.round((n / maxExam) * 100)) } })), h('strong', {}, String(n))))),
        h('p', { class: 'muted tile-total' }, `${t('dash.total')} : ${s.total}`),
      ),
    ),
  );
  // Hauteurs/largeurs appliquées via CSSOM (compatible CSP stricte).
  main.querySelectorAll('[data-h]').forEach((n) => (n.style.height = `${Math.max(2, Number(n.dataset.h))}%`));
  main.querySelectorAll('[data-w]').forEach((n) => (n.style.width = `${Number(n.dataset.w)}%`));
}

/* ═════════════════════════ Demandes ═════════════════════════ */
async function viewRequests(main, id) {
  const f = state.filters;
  const opt = (value, label, current) => h('option', { value, selected: value === (current ?? '') }, label);
  const filters = h(
    'form',
    { class: 'filters', role: 'search' },
    h('label', { class: 'filters__search' }, icon('search'), h('span', { class: 'sr-only' }, t('req.search')), h('input', { class: 'input', name: 'q', type: 'search', value: f.q ?? '', placeholder: t('req.searchPh'), maxlength: 80 })),
    h('label', {}, h('span', {}, t('req.status')), h('select', { class: 'input', name: 'status' }, opt('', t('req.all'), f.status), STATUSES.map((s) => opt(s, t(`status.${s}`), f.status)))),
    h('label', {}, h('span', {}, t('req.exam')), h('select', { class: 'input', name: 'exam' }, opt('', t('req.all'), f.exam), Object.keys(CFG.exams).map((e) => opt(e, examName(e), f.exam)))),
    h('label', {}, h('span', {}, t('req.period')), h('select', { class: 'input', name: 'period' }, opt('', t('req.all'), f.period), ['morning', 'afternoon'].map((p) => opt(p, t(`period.${p}`), f.period)))),
    h('label', {}, h('span', {}, t('req.from')), h('input', { class: 'input', name: 'from', type: 'date', value: f.from ?? '' })),
    h('label', {}, h('span', {}, t('req.to')), h('input', { class: 'input', name: 'to', type: 'date', value: f.to ?? '' })),
    h('div', { class: 'filters__actions' }, h('button', { class: 'btn btn--primary', type: 'submit' }, t('req.search')), h('button', { class: 'btn btn--ghost', type: 'button', onclick: () => { state.filters = { page: 1 }; route(); } }, t('req.reset'))),
  );
  filters.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(filters);
    state.filters = { page: 1 };
    for (const [k, v] of fd) if (String(v).trim()) state.filters[k] = String(v).trim();
    load();
  });
  filters.addEventListener('change', (e) => {
    if (e.target.tagName === 'SELECT') filters.requestSubmit();
  });

  const results = h('div', { class: 'results' });
  main.replaceChildren(pageHead(t('req.title')), filters, results);

  async function load() {
    const qs = new URLSearchParams(Object.entries(state.filters).filter(([, v]) => v !== '' && v != null).map(([k, v]) => [k, String(v)]));
    results.replaceChildren(h('p', { class: 'muted' }, t('loading')));
    let data;
    try {
      data = await api('GET', `/admin/requests?${qs}`);
    } catch (err) {
      if (err.status !== 401) results.replaceChildren(h('p', { class: 'alert' }, errText(err)));
      return;
    }
    if (!data.items.length) return results.replaceChildren(h('p', { class: 'empty' }, t('req.none')));
    const table = h(
      'table',
      { class: 'table' },
      h('thead', {}, h('tr', {}, [t('req.date'), t('req.ref'), t('req.patient'), t('req.phone'), t('req.exam'), t('req.period'), t('req.status')].map((c) => h('th', { scope: 'col' }, c)))),
      h(
        'tbody',
        {},
        data.items.map((r) =>
          h(
            'tr',
            { tabindex: '0', class: r.status === 'new' ? 'is-new' : '', onclick: () => (location.hash = `#/requests/${r.id}`), onkeydown: (e) => e.key === 'Enter' && (location.hash = `#/requests/${r.id}`) },
            h('td', { 'data-label': t('req.date') }, fmtDate(r.createdAt)),
            h('td', { 'data-label': t('req.ref'), class: 'mono' }, r.ref),
            h('td', { 'data-label': t('req.patient'), class: 'strong' }, r.name, r.hasNote ? h('span', { class: 'dot', title: t('req.note') }) : null, r.hasPrescription ? h('span', { class: 'rx-flag', title: t('rx.badge'), 'aria-label': t('rx.badge') }, icon('doc', 15)) : null),
            h('td', { 'data-label': t('req.phone'), dir: 'ltr' }, r.phone),
            h('td', { 'data-label': t('req.exam') }, examName(r.exam)),
            h('td', { 'data-label': t('req.period') }, t(`period.${r.period}`)),
            h('td', { 'data-label': t('req.status') }, statusBadge(r.status)),
          ),
        ),
      ),
    );
    const pager = h(
      'div',
      { class: 'pager' },
      h('span', { class: 'muted' }, t('req.count', { n: data.total })),
      h(
        'div',
        { class: 'pager__btns' },
        h('button', { class: 'btn btn--ghost', type: 'button', disabled: data.page <= 1, onclick: () => { state.filters.page = data.page - 1; load(); } }, t('req.prev')),
        h('span', {}, t('req.page', { p: data.page, n: data.pages })),
        h('button', { class: 'btn btn--ghost', type: 'button', disabled: data.page >= data.pages, onclick: () => { state.filters.page = data.page + 1; load(); } }, t('req.next')),
      ),
    );
    results.replaceChildren(h('div', { class: 'table-wrap' }, table), pager);
  }
  await load();
  if (id) await openDetail(id, load);
}

async function openDetail(id, reload) {
  const { item: r } = await api('GET', `/admin/requests/${encodeURIComponent(id)}`);
  const dlg = h('dialog', { class: 'drawer', 'aria-labelledby': 'detail-title' });
  const close = () => dlg.close();
  dlg.addEventListener('close', () => {
    dlg.remove();
    if (location.hash.startsWith('#/requests/')) history.replaceState(null, '', '#/requests');
  });
  dlg.addEventListener('click', (e) => e.target === dlg && close());

  const digits = r.phone.replace(/\D/g, '');
  const waText = t('detail.waTemplate', { name: r.name, ref: r.ref, exam: examName(r.exam) });
  const statusGroup = h(
    'div',
    { class: 'segmented', role: 'group', 'aria-label': t('detail.status') },
    STATUSES.map((s) =>
      h('button', { type: 'button', class: `segmented__btn badge--${s}`, 'aria-pressed': String(s === r.status), onclick: async (e) => {
        const btn = e.currentTarget;
        busy(btn, true);
        try {
          const { item } = await api('PATCH', `/admin/requests/${r.id}`, { status: s });
          r.status = item.status;
          statusGroup.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
          meta.textContent = item.handledBy ? t('detail.handled', { name: item.handledBy.name }) : '';
          reload?.();
        } catch (err) {
          alert(errText(err));
        } finally {
          busy(btn, false);
        }
      } }, t(`status.${s}`)),
    ),
  );
  const meta = h('p', { class: 'muted small' }, r.handledBy ? t('detail.handled', { name: r.handledBy.name }) : '');
  const noteInput = h('textarea', { class: 'input', rows: 4, maxlength: 2000, placeholder: t('detail.staffNotePh'), id: 'staff-note' });
  noteInput.value = r.staffNote ?? '';
  const noteMsg = h('span', { class: 'muted small', role: 'status' });
  const saveNote = h('button', { class: 'btn btn--line', type: 'button', onclick: async () => {
    busy(saveNote, true);
    noteMsg.textContent = '';
    try {
      await api('PATCH', `/admin/requests/${r.id}`, { staffNote: noteInput.value.trim() || null });
      noteMsg.textContent = t('detail.saved');
    } catch (err) {
      noteMsg.textContent = errText(err);
    } finally {
      busy(saveNote, false);
    }
  } }, t('detail.save'));

  const rows = [
    [t('req.exam'), examName(r.exam)],
    [t('req.period'), t(`period.${r.period}`)],
    [t('req.patient'), r.name],
    [t('req.phone'), h('span', { dir: 'ltr' }, r.phone)],
    [t('detail.lang'), t(`langs.${r.lang}`)],
  ];
  dlg.append(
    h(
      'div',
      { class: 'drawer__panel' },
      h('header', { class: 'drawer__head' }, h('div', {}, h('p', { class: 'muted small' }, t('detail.received', { date: fmtDate(r.createdAt) })), h('h2', { id: 'detail-title', class: 'drawer__title' }, t('detail.title', { ref: r.ref }))), h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('detail.close'), onclick: close }, icon('close', 20))),
      h(
        'div',
        { class: 'drawer__body' },
        h('dl', { class: 'kv' }, rows.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))),
        h(
          'div',
          { class: 'row-actions' },
          h('a', { class: 'btn btn--wa', href: `https://wa.me/${digits}?text=${encodeURIComponent(waText)}`, target: '_blank', rel: 'noopener noreferrer' }, icon('wa'), t('detail.whatsapp')),
          h('a', { class: 'btn btn--line', href: `tel:${r.phone}` }, icon('phone'), t('detail.call')),
        ),
        h('p', { class: 'hint-box' }, t('detail.reminder')),
        h('section', { class: 'drawer__section' }, h('h3', {}, t('detail.note')), r.note ? h('p', { class: 'quote' }, r.note) : h('p', { class: 'muted' }, t('detail.noNote'))),
        prescriptionSection(r, reload),
        h('section', { class: 'drawer__section' }, h('h3', {}, t('detail.status')), statusGroup, meta),
        h('section', { class: 'drawer__section' }, h('label', { for: 'staff-note' }, h('h3', {}, t('detail.staffNote'))), noteInput, h('div', { class: 'row-actions' }, saveNote, noteMsg)),
        h('p', { class: 'muted small' }, t('detail.expires', { date: fmtDate(r.expiresAt, { dateStyle: 'long' }) })),
        state.user.role === 'admin'
          ? h('button', { class: 'btn btn--danger', type: 'button', onclick: async () => {
              if (!confirm(t('detail.confirmDelete', { ref: r.ref }))) return;
              try {
                await api('DELETE', `/admin/requests/${r.id}`);
                close();
                reload?.();
              } catch (err) {
                alert(errText(err));
              }
            } }, icon('trash'), t('detail.delete'))
          : null,
      ),
    ),
  );
  document.body.append(dlg);
  dlg.showModal();
}

/**
 * Ordonnance jointe : jamais affichée dans la fiche elle-même ni mise en cache. « Ouvrir » et « Télécharger »
 * passent par l'API authentifiée (cookie de session), qui journalise chaque accès.
 */
function prescriptionSection(r, reload) {
  const sec = h('section', { class: 'drawer__section rx' }, h('h3', {}, t('rx.title')));
  const p = r.prescription;
  if (!p) {
    sec.append(h('p', { class: 'muted' }, t('rx.none')));
    return sec;
  }
  const url = `/api/admin/requests/${encodeURIComponent(r.id)}/prescription`;
  const size = p.size >= 1048576 ? `${(p.size / 1048576).toFixed(1)} Mo` : `${Math.max(1, Math.round(p.size / 1024))} Ko`;
  sec.append(
    h(
      'div',
      { class: 'rx__card' },
      h('span', { class: 'rx__icon' }, icon('doc', 22)),
      h('div', { class: 'rx__meta' }, h('strong', { dir: 'auto' }, p.name), h('span', { class: 'muted small' }, `${p.mime === 'application/pdf' ? t('rx.pdf') : t('rx.image')} · ${size} · ${t('rx.received', { date: fmtDate(p.uploadedAt) })}`)),
    ),
    h(
      'div',
      { class: 'row-actions' },
      h('a', { class: 'btn btn--line', href: url, target: '_blank', rel: 'noopener noreferrer' }, icon('ext'), t('rx.open')),
      h('a', { class: 'btn btn--line', href: `${url}?download=1`, rel: 'noopener noreferrer' }, icon('down'), t('rx.download')),
      state.user.role === 'admin'
        ? h('button', { class: 'btn btn--danger', type: 'button', onclick: async () => {
            if (!confirm(t('rx.confirmDelete', { ref: r.ref }))) return;
            try {
              await api('DELETE', `/admin/requests/${r.id}/prescription`);
              r.prescription = null;
              sec.replaceWith(prescriptionSection(r, reload));
              reload?.();
            } catch (err) {
              alert(errText(err));
            }
          } }, icon('trash'), t('rx.delete'))
        : null,
    ),
    h('p', { class: 'muted small' }, t('rx.private')),
  );
  return sec;
}


/* ═════════════════════════ Avis Google ═════════════════════════ */
/**
 * Connexion OAuth, choix de l'établissement, synchronisation et affichage. Les avis eux-mêmes ne sont
 * jamais modifiables : ils sont affichés tels que renvoyés par l'API Google Business Profile.
 */
async function viewGoogle(main, back) {
  let st = await api('GET', '/admin/google');
  const gErr = (code) => t(`g.err.${code}`) || code;
  const card = (title, ...children) => h('section', { class: 'card gcard' }, h('h2', { class: 'gcard__title' }, title), ...children);
  const msg = h('p', { class: 'muted small', role: 'status' });

  function connection() {
    const state = !st.configured ? t('g.notConfigured') : !st.connected ? t('g.notConnected') : st.connectionSource === 'env' ? t('g.connectedEnv') : t('g.connectedAdmin', { date: fmtDate(st.connectedAt) });
    const ok = st.configured && st.connected;
    const items = [h('p', {}, h('span', { class: `pill ${ok ? 'pill--ok' : 'pill--off'}` }, state))];
    if (!st.configured) items.push(h('p', { class: 'muted' }, t('g.setup')));
    if (st.redirectUri) items.push(h('p', { class: 'muted small' }, t('g.redirect'), ' ', h('code', {}, st.redirectUri)));
    if (st.configured) {
      items.push(
        h(
          'div',
          { class: 'row-actions' },
          h('button', { class: 'btn btn--primary', type: 'button', onclick: async (e) => {
            busy(e.currentTarget, true);
            try {
              const { url } = await api('GET', '/admin/google/connect');
              location.href = url; // page de consentement Google
            } catch (err) {
              busy(e.currentTarget, false);
              alert(gErr(err.code));
            }
          } }, icon('ext'), st.connected ? t('g.reconnect') : t('g.connect')),
          st.connectionSource === 'admin'
            ? h('button', { class: 'btn btn--ghost', type: 'button', onclick: async () => {
                if (!confirm(t('g.confirmDisconnect'))) return;
                st = await api('DELETE', '/admin/google/connection');
                draw();
              } }, t('g.disconnect'))
            : null,
        ),
      );
    }
    return card(t('g.connection'), ...items);
  }

  function locationCard() {
    const list = h('div', { class: 'glist' });
    const current = st.locationTitle
      ? h('p', {}, h('strong', {}, st.locationTitle), h('span', { class: 'muted small mono' }, ` · accounts/${st.accountId}/locations/${st.locationId}`))
      : h('p', { class: 'muted' }, t('g.noLocation'));
    const choose = h('button', { class: 'btn btn--line', type: 'button', disabled: !st.connected || !st.configured, onclick: async (e) => {
      busy(e.currentTarget, true);
      list.replaceChildren(h('p', { class: 'muted' }, t('g.loadingLocations')));
      try {
        const { items } = await api('GET', '/admin/google/locations');
        if (!items.length) return list.replaceChildren(h('p', { class: 'muted' }, t('g.noLocations')));
        const form = h('form', { class: 'glist__form' });
        for (const l of items) {
          form.append(h('label', { class: 'glist__item' },
            h('input', { type: 'radio', name: 'loc', value: `${l.accountId}/${l.locationId}`, checked: l.locationId === st.locationId && l.accountId === st.accountId }),
            h('span', {}, h('strong', {}, l.title), h('span', { class: 'muted small' }, [l.address, l.accountName].filter(Boolean).join(' · ')))));
        }
        form.append(h('button', { class: 'btn btn--primary', type: 'submit' }, t('g.save')));
        form.addEventListener('submit', async (ev) => {
          ev.preventDefault();
          const v = form.elements.loc?.value;
          if (!v) return;
          const [accountId, locationId] = v.split('/');
          try {
            st = await api('PUT', '/admin/google/settings', { accountId, locationId });
            draw();
          } catch (err) {
            alert(gErr(err.code));
          }
        });
        list.replaceChildren(form);
      } catch (err) {
        list.replaceChildren(h('p', { class: 'alert' }, gErr(err.code)));
      } finally {
        busy(e.currentTarget, false);
      }
    } }, t('g.choose'));
    return card(t('g.location'), current, st.mapsUri ? h('p', {}, h('a', { class: 'link', href: st.mapsUri, target: '_blank', rel: 'noopener noreferrer' }, t('g.openMaps'))) : null, h('div', { class: 'row-actions' }, choose), list);
  }

  function syncCard() {
    const c = st.cache;
    const btn = h('button', { class: 'btn btn--primary', type: 'button', disabled: !st.locationId || !st.connected, onclick: async () => {
      busy(btn, true);
      msg.textContent = t('g.syncing');
      try {
        const r = await api('POST', '/admin/google/sync');
        st = r.status;
        draw(r.result.ok ? t('g.syncOk', { n: r.result.count }) : gErr(r.result.error));
      } catch (err) {
        busy(btn, false);
        msg.textContent = gErr(err.code) || errText(err);
      }
    } }, t('g.syncNow'));
    return card(
      t('g.sync'),
      h('p', { class: 'muted small' }, t('g.every', { n: st.syncHours })),
      h('p', {}, st.lastSuccessAt ? t('g.lastSuccess', { date: fmtDate(st.lastSuccessAt) }) : t('g.never')),
      st.lastError ? h('p', { class: 'alert' }, t('g.lastError', { date: fmtDate(st.lastErrorAt), msg: gErr(st.lastError) })) : null,
      h('p', { class: 'muted small' }, c ? t('g.cache', { n: c.reviews, c: c.withComment, r: c.averageRating ?? '—', t: c.totalReviewCount, d: fmtDate(c.expiresAt, { dateStyle: 'long' }) }) : t('g.noCache')),
      h('div', { class: 'row-actions' }, btn, msg),
    );
  }

  function displayCard() {
    const box = h('input', { type: 'checkbox', checked: st.enabled, id: 'g-enabled', onchange: async () => {
      try {
        st = await api('PUT', '/admin/google/settings', { enabled: box.checked });
      } catch (err) {
        box.checked = !box.checked;
        alert(errText(err));
      }
    } });
    return card(t('g.display'), h('label', { class: 'check', for: 'g-enabled' }, box, h('span', {}, t('g.enabled'))));
  }

  function draw(note) {
    msg.textContent = note ?? '';
    const banner = back === 'connected' ? h('p', { class: 'hint-box' }, t('g.back.connected')) : back ? h('p', { class: 'alert' }, gErr(back)) : null;
    back = null;
    main.replaceChildren(pageHead(t('g.title')), h('p', { class: 'muted gintro' }, t('g.intro')), banner ?? '', connection(), locationCard(), syncCard(), displayCard());
  }
  draw();
}

/* ═════════════════════════ Comptes ═════════════════════════ */
function strongPassword() {
  // Phrase de passe aléatoire lisible (≈ 80 bits) : facile à transmettre de vive voix.
  const words = ['lumiere', 'cedre', 'atlas', 'zellige', 'menthe', 'olive', 'medina', 'riad', 'safran', 'argan', 'oasis', 'jasmin', 'ambre', 'sable', 'nuage', 'colline', 'source', 'palmier', 'figue', 'grenade', 'orange', 'citron', 'amande', 'datte', 'cobalt', 'ocre', 'marbre', 'cuivre', 'ivoire', 'saphir', 'lune', 'etoile'];
  const rnd = new Uint32Array(5);
  crypto.getRandomValues(rnd);
  return `${[0, 1, 2, 3].map((i) => words[rnd[i] % words.length]).join('-')}-${String(rnd[4] % 900 + 100)}`;
}

function modal(title, content) {
  const dlg = h('dialog', { class: 'modal', 'aria-label': title });
  dlg.append(h('div', { class: 'modal__panel' }, h('header', { class: 'drawer__head' }, h('h2', { class: 'drawer__title' }, title), h('button', { class: 'icon-btn', type: 'button', 'aria-label': t('detail.close'), onclick: () => dlg.close() }, icon('close', 20))), content));
  dlg.addEventListener('close', () => dlg.remove());
  dlg.addEventListener('click', (e) => e.target === dlg && dlg.close());
  document.body.append(dlg);
  dlg.showModal();
  return dlg;
}

function tempPasswordField() {
  const f = field({ label: t('users.tempPw'), name: 'password', type: 'text', autocomplete: 'off', value: strongPassword(), hint: t('users.tempHint'), minlength: 12, maxlength: 72, spellcheck: 'false' });
  const input = f.querySelector('input');
  input.classList.add('mono');
  const copy = h('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: async () => {
    try {
      await navigator.clipboard.writeText(input.value);
      copy.textContent = t('users.copied');
    } catch {
      input.select();
    }
  } }, t('users.copy'));
  f.insertBefore(h('div', { class: 'row-actions row-actions--tight' }, h('button', { class: 'btn btn--ghost btn--sm', type: 'button', onclick: () => { input.value = strongPassword(); copy.textContent = t('users.copy'); } }, t('users.generate')), copy), f.querySelector('.field__hint'));
  return f;
}

async function viewUsers(main) {
  const { items } = await api('GET', '/admin/users');
  const reload = () => viewUsers(main);

  const addBtn = h('button', { class: 'btn btn--primary', type: 'button', onclick: () => {
    const form = h(
      'form',
      { class: 'stack', novalidate: true },
      field({ label: t('users.name'), name: 'name', autocomplete: 'off', maxlength: 80 }),
      field({ label: t('users.email'), name: 'email', type: 'email', autocomplete: 'off', maxlength: 254 }),
      h('div', { class: 'field', dataset: { name: 'role' } }, h('label', { class: 'field__label', for: 'new-role' }, t('users.role')), h('select', { class: 'input', id: 'new-role', name: 'role' }, ['staff', 'admin'].map((r) => h('option', { value: r }, t(`roles.${r}`)))), h('p', { class: 'field__error', hidden: true })),
      tempPasswordField(),
      h('div', { class: 'form__actions' }, h('button', { class: 'btn btn--primary', type: 'submit' }, t('users.create'))),
    );
    const dlg = modal(t('users.add'), form);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const body = Object.fromEntries(new FormData(form));
      const btn = form.querySelector('button[type=submit]');
      busy(btn, true);
      try {
        await api('POST', '/admin/users', body);
        dlg.close();
        reload();
      } catch (err) {
        if (err.code === 'validation') setFieldErrors(form, err.details);
        else formAlert(form, errText(err));
      } finally {
        busy(btn, false);
      }
    });
  } }, t('users.add'));

  const act = (label, fn, cls = 'btn btn--ghost btn--sm') => h('button', { class: cls, type: 'button', onclick: async () => {
    try {
      await fn();
      reload();
    } catch (err) {
      if (err) alert(errText(err));
    }
  } }, label);

  const table = h(
    'table',
    { class: 'table' },
    h('thead', {}, h('tr', {}, [t('users.name'), t('users.email'), t('users.role'), t('users.state'), t('users.lastLogin'), ''].map((c) => h('th', { scope: 'col' }, c)))),
    h(
      'tbody',
      {},
      items.map((u) => {
        const self = u.id === state.user.id;
        const states = [u.active ? h('span', { class: 'badge badge--confirmed' }, t('users.active')) : h('span', { class: 'badge badge--cancelled' }, t('users.inactive'))];
        if (u.locked) states.push(h('span', { class: 'badge badge--no_reply' }, t('users.locked')));
        if (u.mustChangePassword) states.push(h('span', { class: 'badge badge--new' }, t('users.mustChange')));
        const roleSelect = h('select', { class: 'input input--sm', 'aria-label': t('users.role'), disabled: self, onchange: async (e) => {
          try {
            await api('PATCH', `/admin/users/${u.id}`, { role: e.target.value });
          } catch (err) {
            alert(errText(err));
          }
          reload();
        } }, ['staff', 'admin'].map((r) => h('option', { value: r, selected: r === u.role }, t(`roles.${r}`))));
        return h(
          'tr',
          {},
          h('td', { 'data-label': t('users.name'), class: 'strong' }, u.name, self ? h('span', { class: 'muted' }, ` (${t('users.you')})`) : null),
          h('td', { 'data-label': t('users.email') }, u.email),
          h('td', { 'data-label': t('users.role') }, roleSelect),
          h('td', { 'data-label': t('users.state') }, h('span', { class: 'badges' }, states)),
          h('td', { 'data-label': t('users.lastLogin') }, u.lastLoginAt ? fmtDate(u.lastLoginAt) : t('users.never')),
          h(
            'td',
            { class: 'cell-actions' },
            act(t('users.resetPw'), () => new Promise((resolve, reject) => {
              const form = h('form', { class: 'stack', novalidate: true }, tempPasswordField(), h('div', { class: 'form__actions' }, h('button', { class: 'btn btn--primary', type: 'submit' }, t('users.save'))));
              const dlg = modal(`${t('users.resetPw')} — ${u.name}`, form);
              dlg.addEventListener('close', () => reject(null));
              form.addEventListener('submit', async (e) => {
                e.preventDefault();
                try {
                  await api('POST', `/admin/users/${u.id}/password`, { password: form.elements.password.value });
                  resolve();
                  dlg.close();
                } catch (err) {
                  if (err.code === 'validation') setFieldErrors(form, err.details);
                  else formAlert(form, errText(err));
                }
              });
            })),
            u.locked ? act(t('users.unlock'), () => api('PATCH', `/admin/users/${u.id}`, { unlock: true })) : null,
            self ? null : act(u.active ? t('users.deactivate') : t('users.activate'), () => api('PATCH', `/admin/users/${u.id}`, { active: !u.active })),
          ),
        );
      }),
    ),
  );
  main.replaceChildren(pageHead(t('users.title'), addBtn), h('div', { class: 'table-wrap' }, table));
}

/* ═════════════════════════ Journal ═════════════════════════ */
async function viewAudit(main, _id, page = 1) {
  const data = await api('GET', `/admin/audit?page=${page}`);
  const describe = (a) => {
    if (a.action === 'request_status' && a.meta) return `${t(`status.${a.meta.from}`)} → ${t(`status.${a.meta.to}`)}`;
    if (a.meta?.role) return t(`roles.${a.meta.role}`);
    return '';
  };
  main.replaceChildren(
    pageHead(t('audit.title')),
    data.items.length
      ? h(
          'div',
          { class: 'table-wrap' },
          h(
            'table',
            { class: 'table' },
            h('thead', {}, h('tr', {}, [t('audit.when'), t('audit.who'), t('audit.action'), t('audit.target')].map((c) => h('th', { scope: 'col' }, c)))),
            h('tbody', {}, data.items.map((a) => h('tr', {}, h('td', { 'data-label': t('audit.when') }, fmtDate(a.at)), h('td', { 'data-label': t('audit.who') }, a.actor ?? '—'), h('td', { 'data-label': t('audit.action') }, t(`actions.${a.action}`), ' ', h('span', { class: 'muted' }, describe(a))), h('td', { 'data-label': t('audit.target'), class: 'mono' }, a.target ?? '—')))),
          ),
        )
      : h('p', { class: 'empty' }, t('audit.empty')),
    h(
      'div',
      { class: 'pager' },
      h('span', {}, t('req.page', { p: data.page, n: data.pages })),
      h('div', { class: 'pager__btns' }, h('button', { class: 'btn btn--ghost', type: 'button', disabled: data.page <= 1, onclick: () => viewAudit(main, null, data.page - 1) }, t('req.prev')), h('button', { class: 'btn btn--ghost', type: 'button', disabled: data.page >= data.pages, onclick: () => viewAudit(main, null, data.page + 1) }, t('req.next'))),
    ),
  );
}

/* ═════════════════════════ Mon compte ═════════════════════════ */
async function viewAccount(main) {
  const ok = h('p', { class: 'success', role: 'status', hidden: true }, t('account.done'));
  main.replaceChildren(
    pageHead(t('account.title')),
    h(
      'section',
      { class: 'panel panel--narrow' },
      h('dl', { class: 'kv' }, h('div', {}, h('dt', {}, t('users.name')), h('dd', {}, state.user.name)), h('div', {}, h('dt', {}, t('users.email')), h('dd', {}, state.user.email)), h('div', {}, h('dt', {}, t('users.role')), h('dd', {}, t(`roles.${state.user.role}`)))),
      h('h2', { class: 'panel__title' }, t('account.submit')),
      ok,
      passwordForm({ onDone: () => (ok.hidden = false) }),
    ),
  );
}

/* ═════════════════════════ Démarrage ═════════════════════════ */
setLang(lang);
(async () => {
  try {
    const res = await fetch('/api/auth/me', { credentials: 'same-origin', headers: { Accept: 'application/json' } });
    if (!res.ok) return renderLogin();
    state.user = (await res.json()).user;
    if (state.user.mustChangePassword) renderForcedPassword();
    else route();
  } catch {
    renderLogin(t('errors.network'));
  }
})();
