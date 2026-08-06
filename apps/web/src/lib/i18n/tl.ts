// Tagalog (Filipino) translations. Partial — any key omitted here falls
// back to English via getDictionary(). FIRST-PASS machine translation:
// have a native Filipino speaker review church/ministry register before
// relying on it (e.g. giving, discipleship, prayer terms).
export const tl = {
  common: {
    tagline: "Palaguin ang mga alagad. Suportahan ang misyon.",
    save: "I-save",
    cancel: "Kanselahin",
    continue: "Magpatuloy",
    loading: "Naglo-load…",
    signOut: "Mag-sign out",
    toggleTheme: "Ilipat ang liwanag/dilim na tema",
    search: "Maghanap",
    searchPlaceholder: "Maghanap ng tao, grupo, kaganapan…",
  },
  auth: {
    signIn: "Mag-sign in",
    signUp: "Gumawa ng account",
    email: "Email",
    password: "Password",
    signInTitle: "Mag-sign in sa FaithFlow",
    signUpTitle: "Gumawa ng iyong FaithFlow account",
    magicLink: "Padalhan ako ng sign-in link",
    magicLinkSent: "Tingnan ang iyong email para sa sign-in link.",
    confirmEmailSent: "Tingnan ang iyong email upang kumpirmahin ang account.",
    noAccount: "Wala pang account?",
    haveAccount: "May account na?",
    invalidCredentials: "Mali ang email o password.",
    genericError: "May nangyaring mali. Pakisubukan muli.",
    passwordHint: "Hindi bababa sa 8 karakter.",
    mustAgree:
      "Pakisang-ayunan ang Mga Tuntunin at Patakaran sa Privacy upang magpatuloy.",
    agreePrefix: "Sumasang-ayon ako sa",
    agreeAnd: "at",
    termsLink: "Mga Tuntunin ng Serbisyo",
    privacyLink: "Patakaran sa Privacy",
    tooManyRequests:
      "Masyadong maraming pagsubok. Maghintay sandali at subukan muli.",
  },
  publicPage: {
    visitUs: "Bisitahin kami",
    poweredBy: "Pinapagana ng FaithFlow",
    notFound: "Hindi nahanap ang simbahan",
  },
  mobileNav: {
    home: "Home",
    church: "Simbahan",
    groups: "Mga Grupo",
    schedule: "Iskedyul",
    alerts: "Mga Abiso",
  },
  join: {
    accept: "Tanggapin ang imbitasyon",
    invalid:
      "Ang invite link na ito ay hindi wasto, nagamit na, o expired na. Humingi ng bago sa inyong simbahan.",
    haveAccount: "May account na?",
    claimError:
      "May nangyaring mali sa pagtanggap ng imbitasyon. Pakisubukan muli.",
  },
  portal: {
    title: "Ang Aking Simbahan",
    myProfile: "Aking profile",
    profileSaved: "Na-update ang profile.",
    myGroups: "Aking mga grupo",
    noGroups:
      "Wala ka pang grupo — tanungin ang inyong lider tungkol sa pagsali!",
    myGiving: "Aking kaloob",
    myServing: "Aking iskedyul ng paglilingkod",
    accept: "Tanggapin",
    decline: "Tanggihan",
    upcomingEvents: "Mga paparating na kaganapan",
    tabs: {
      overview: "Buod",
      announcements: "Mga Anunsyo",
      watch: "Panoorin",
      prayer: "Panalangin",
      messages: "Mga Mensahe",
      groups: "Mga Grupo at Klase",
      directory: "Direktoryo",
      schedule: "Iskedyul",
      notifications: "Mga Abiso",
    },
    greetingMorning: "Magandang umaga",
    greetingAfternoon: "Magandang hapon",
    greetingEvening: "Magandang gabi",
    welcomeHome: (name: string) => `Maligayang pagdating, ${name}.`,
    findGroup: "Maghanap ng grupo o klase",
    prayerTitle: "Dingding ng panalangin",
    prayerHint:
      "Ibahagi ang iyong hiling; ipapanalangin ka ng pamilya ng simbahan.",
    postPrayer: "Ibahagi ang hiling",
    prayAction: "🙏 Ipanalangin",
    prayingAction: "🙏 Ipinapanalangin",
    saveChanges: "I-save ang mga pagbabago",
  },
} as const;
