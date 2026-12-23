import { LANGUAGES, loadLang, saveLang } from './storage.js';

/**
 * Tiny i18n layer: one dictionary per language, `{var}` placeholders and
 * function values for plurals. `t()` falls back to English, then to the
 * key itself, so a missing translation degrades quietly.
 *
 * Language changes notify listeners (the menu re-renders itself); the
 * choice is persisted through storage.
 */

let lang = LANGUAGES.includes(loadLang()) ? loadLang() : 'en';
const listeners = new Set();

/** @returns {string} Current language code. */
export function getLang() {
  return lang;
}

/**
 * Switch language: persist, then notify listeners.
 * @param {string} next One of LANGUAGES.
 */
export function setLang(next) {
  if (!LANGUAGES.includes(next) || next === lang) return;
  lang = next;
  saveLang(next);
  for (const fn of listeners) fn(lang);
}

/** @param {(lang: string) => void} fn Called on every language change. */
export function onLangChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function fill(template, vars) {
  return template.replace(/\{(\w+)\}/g, (_, k) =>
    vars && k in vars ? String(vars[k]) : `{${k}}`,
  );
}

/**
 * Translate `key` into the current language.
 * Values may be strings (`{var}` placeholders), functions of `vars`
 * (plurals) or arrays (use `tList`).
 *
 * @param {string} key
 * @param {Record<string, unknown>} [vars]
 * @returns {string}
 */
export function t(key, vars) {
  const value = STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? key;
  if (typeof value === 'function') return value(vars ?? {});
  if (typeof value === 'string') return fill(value, vars);
  return key;
}

/** Translate a key whose value is an array of strings. @returns {string[]} */
export function tList(key) {
  const value = STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? [];
  return Array.isArray(value) ? value : [String(value)];
}

const stepsWord = {
  en: (n) => (n === 1 ? 'step' : 'steps'),
  pt: (n) => (n === 1 ? 'passo' : 'passos'),
  es: (n) => (n === 1 ? 'paso' : 'pasos'),
};

const clicksWord = {
  en: (n) => (n === 1 ? 'click' : 'clicks'),
  pt: (n) => (n === 1 ? 'clique' : 'cliques'),
  es: (n) => (n === 1 ? 'clic' : 'clics'),
};

/** @type {Record<string, Record<string, string | Function | string[]>>} */
const STRINGS = {
  en: {
    tagline: "Find your way across Wikipedia's articles!",
    newGame: 'New game',
    newGameDesc: 'A fresh random start and goal.',
    difficulty: 'Difficulty',
    diffEasy: 'Easy',
    diffMedium: 'Medium',
    diffHard: 'Hard',
    findingGoal: 'Finding a reachable goal…',
    previewShort: 'Preview',
    theme: 'Theme',
    themeRandom: 'Random',
    themeMusic: 'Music',
    themeGames: 'Video games',
    themeScience: 'Science',
    themeHistory: 'History',
    themeSoccer: 'Soccer',
    themeCinema: 'Cinema',
    themePolitics: 'Politics',
    themeReligion: 'Religion',
    themeDisclaimer:
      '⚠️ Heads-up: the theme only picks the start, the pool is loosely curated (off-topic pages can slip in), and the goal can land anywhere on Wikipedia.',
    carouselPrev: 'Previous theme',
    carouselNext: 'Next theme',
    startPlaying: 'Start playing',
    resume: 'Resume',
    resumeGame: 'Resume game',
    noGame: 'No game in progress.',
    stepsLabel: 'Steps: ',
    stepsN: (vars) => stepsWord.en(vars.n),
    statLine: 'Games: {games} · Wins: {wins} · Best: {best}',
    bestStepsN: (vars) => `${vars.n} ${stepsWord.en(vars.n)}`,
    dash: '—',
    previousGames: 'Previous games',
    won: 'won',
    gaveUp: 'gave up',
    inProgress: 'in progress',
    replay: 'Replay',
    startRow: 'Start',
    youAreHere: 'You are here',
    goalRow: 'Goal',
    startChip: 'Start: ',
    goalChip: 'Goal: ',
    noSummary: 'No summary available.',
    previewGoal: 'Preview the goal article',
    back: 'Back',
    menuBtn: 'Menu',
    backToMenu: 'Back to the main menu',
    loading: 'Loading…',
    konamiTitle: 'Goal route (Konami)',
    close: 'Close',
    noRoute: 'No route recorded for this game.',
    konamiNote: ({ clicks }) =>
      `${clicks} ${clicksWord.en(clicks)} · the path the picker walked ` +
      `to choose the goal — it may not be the shortest`,
    viewMap: 'View map on Wikipedia ↗',
    youWin: 'You win!',
    yourRoute: 'Your route',
    playAgain: 'Play again',
    backToMenuBtn: 'Back to menu',
    efficientPath: 'Efficient path',
    hideEfficientPath: 'Hide efficient path',
    stepsTaken: 'Steps taken: {n}',
    couldNotResume: 'Could not resume: {msg}',
    missingPage: '"{title}" doesn\'t exist — pick another link.',
    redirected: 'Redirected from "{title}".',
    wentBack: 'Went back one step.',
    rateLimited:
      'Too many requests to Wikipedia — the site is rate-limiting us. ' +
      'Please wait a minute, then try again.',
    apiStatus: 'Wikipedia responded with {status}',
    noRandomPage: 'Wikipedia API returned no random page',
    articleNotFound: 'Article not found: {title}',
    couldNotPickGoal: 'Could not pick a goal article',
    connectionFail:
      'Could not reach Wikipedia — please check your connection and ' +
      'try again in a moment.',
    choosingPages: 'Choosing your pages…',
    slowFetch: "Wikipedia's taking its time...",
    andYourGoal: 'And your goal…',
    loadingPhrases: [
      'Dusting off the encyclopedia…',
      'Fetching the page…',
      'Bribing the librarian…',
      'Following the breadcrumbs…',
      'Consulting the archives…',
      'Turning pages at random…',
      'Waking up the Wikipedia elves…',
      'Cross-referencing footnotes…',
    ],
    volume: 'Volume',
    adjustVolume: 'Adjust volume',
    previewError: 'Could not load preview: {msg}',
    language: 'Language',
    eraseData: 'Erase all data',
    eraseTitle: 'Erase all data?',
    eraseBody:
      'This deletes your saved game, history, stats, volume and language. ' +
      'It cannot be undone.',
    cancel: 'Cancel',
    erase: 'Erase',
    vibecoded: 'Vibecoded with Qwen4',
    mitLicense: 'MIT License',
    themeToggle: 'Toggle light/dark theme',
    githubRepo: 'View source on GitHub',
    notTranslatedBody:
      'The game in progress stays in its original language. New games ' +
      'will use the selected language.',
  },

  pt: {
    tagline: 'Encontre seu caminho pelos artigos da Wikipedia!',
    newGame: 'Novo jogo',
    newGameDesc: 'Um novo início e objetivo aleatórios.',
    difficulty: 'Dificuldade',
    diffEasy: 'Fácil',
    diffMedium: 'Médio',
    diffHard: 'Difícil',
    findingGoal: 'Procurando um objetivo alcançável…',
    previewShort: 'Pré-visualizar',
    theme: 'Tema',
    themeRandom: 'Aleatório',
    themeMusic: 'Música',
    themeGames: 'Jogos eletrônicos',
    themeScience: 'Ciência',
    themeHistory: 'História',
    themeSoccer: 'Futebol',
    themeCinema: 'Cinema',
    themePolitics: 'Política',
    themeReligion: 'Religião',
    themeDisclaimer:
      '⚠️ Atenção: o tema só escolhe o início, a curadoria é frouxa (páginas fora do tema podem entrar) e o objetivo pode cair em qualquer lugar da Wikipédia.',
    carouselPrev: 'Tema anterior',
    carouselNext: 'Próximo tema',
    startPlaying: 'Começar a jogar',
    resume: 'Continuar',
    resumeGame: 'Continuar jogo',
    noGame: 'Nenhum jogo em andamento.',
    stepsLabel: 'Passos: ',
    stepsN: (vars) => stepsWord.pt(vars.n),
    statLine: 'Jogos: {games} · Vitórias: {wins} · Melhor: {best}',
    bestStepsN: (vars) => `${vars.n} ${stepsWord.pt(vars.n)}`,
    dash: '—',
    previousGames: 'Jogos anteriores',
    won: 'venceu',
    gaveUp: 'desistiu',
    inProgress: 'em andamento',
    replay: 'Repetir',
    startRow: 'Início',
    youAreHere: 'Você está aqui',
    goalRow: 'Objetivo',
    startChip: 'Início: ',
    goalChip: 'Objetivo: ',
    noSummary: 'Nenhum resumo disponível.',
    previewGoal: 'Pré-visualizar o artigo objetivo',
    back: 'Voltar',
    menuBtn: 'Menu',
    backToMenu: 'Voltar ao menu principal',
    loading: 'Carregando…',
    konamiTitle: 'Rota do objetivo (Konami)',
    close: 'Fechar',
    noRoute: 'Nenhuma rota registrada para este jogo.',
    konamiNote: ({ clicks }) =>
      `${clicks} ${clicksWord.pt(clicks)} · o caminho que o seletor ` +
      `percorreu para escolher o objetivo — pode não ser o mais curto`,
    viewMap: 'Ver mapa na Wikipedia ↗',
    youWin: 'Você venceu!',
    yourRoute: 'Sua rota',
    playAgain: 'Jogar de novo',
    backToMenuBtn: 'Voltar ao menu',
    efficientPath: 'Caminho eficiente',
    hideEfficientPath: 'Ocultar caminho eficiente',
    stepsTaken: 'Passos dados: {n}',
    couldNotResume: 'Não foi possível continuar: {msg}',
    missingPage: '"{title}" não existe — escolha outro link.',
    redirected: 'Redirecionado de "{title}".',
    wentBack: 'Voltou um passo.',
    rateLimited:
      'Muitas requisições à Wikipedia — o site está limitando a velocidade. ' +
      'Aguarde um minuto e tente novamente.',
    apiStatus: 'A Wikipedia respondeu com {status}',
    noRandomPage: 'A API da Wikipedia não retornou nenhuma página aleatória',
    articleNotFound: 'Artigo não encontrado: {title}',
    couldNotPickGoal: 'Não foi possível escolher um artigo objetivo',
    connectionFail:
      'Não foi possível acessar a Wikipedia — verifique sua conexão e ' +
      'tente novamente em instantes.',
    choosingPages: 'Escolhendo suas páginas…',
    slowFetch: 'A Wikipédia está demorando…',
    andYourGoal: 'E seu objetivo…',
    loadingPhrases: [
      'Limpando a poeira da enciclopédia…',
      'Buscando a página…',
      'Subornando o bibliotecário…',
      'Seguindo as migalhas de pão…',
      'Consultando os arquivos…',
      'Folheando páginas ao acaso…',
      'Acordando os elfos da Wikipedia…',
      'Cruzando as notas de rodapé…',
    ],
    volume: 'Volume',
    adjustVolume: 'Ajustar volume',
    previewError: 'Não foi possível carregar a pré-visualização: {msg}',
    language: 'Idioma',
    eraseData: 'Apagar todos os dados',
    eraseTitle: 'Apagar todos os dados?',
    eraseBody:
      'Isso apaga seu jogo salvo, histórico, estatísticas, volume e idioma. ' +
      'Não há como desfazer.',
    cancel: 'Cancelar',
    erase: 'Apagar',
    vibecoded: 'Vibecodado com Qwen4',
    mitLicense: 'Licença MIT',
    themeToggle: 'Alternar tema claro/escuro',
    githubRepo: 'Ver o código no GitHub',
    notTranslatedBody:
      'O jogo em andamento continua no idioma original. Os novos jogos ' +
      'usarão o idioma selecionado.',
  },

  es: {
    tagline: '¡Encuentra tu camino por los artículos de Wikipedia!',
    newGame: 'Nuevo juego',
    newGameDesc: 'Un nuevo inicio y objetivo aleatorios.',
    difficulty: 'Dificultad',
    diffEasy: 'Fácil',
    diffMedium: 'Medio',
    diffHard: 'Difícil',
    findingGoal: 'Buscando un objetivo alcanzable…',
    previewShort: 'Previsualizar',
    theme: 'Tema',
    themeRandom: 'Aleatorio',
    themeMusic: 'Música',
    themeGames: 'Videojuegos',
    themeScience: 'Ciencia',
    themeHistory: 'Historia',
    themeSoccer: 'Fútbol',
    themeCinema: 'Cine',
    themePolitics: 'Política',
    themeReligion: 'Religión',
    themeDisclaimer:
      '⚠️ Aviso: el tema solo elige el inicio, la curaduría es suelta (páginas fuera del tema pueden colarse) y el objetivo puede caer en cualquier lugar de Wikipedia.',
    carouselPrev: 'Tema anterior',
    carouselNext: 'Siguiente tema',
    startPlaying: 'Empezar a jugar',
    resume: 'Continuar',
    resumeGame: 'Continuar juego',
    noGame: 'No hay juego en curso.',
    stepsLabel: 'Pasos: ',
    stepsN: (vars) => stepsWord.es(vars.n),
    statLine: 'Juegos: {games} · Victorias: {wins} · Mejor: {best}',
    bestStepsN: (vars) => `${vars.n} ${stepsWord.es(vars.n)}`,
    dash: '—',
    previousGames: 'Juegos anteriores',
    won: 'ganó',
    gaveUp: 'se rindió',
    inProgress: 'en curso',
    replay: 'Repetir',
    startRow: 'Inicio',
    youAreHere: 'Estás aquí',
    goalRow: 'Objetivo',
    startChip: 'Inicio: ',
    goalChip: 'Objetivo: ',
    noSummary: 'Resumen no disponible.',
    previewGoal: 'Previsualizar el artículo objetivo',
    back: 'Atrás',
    menuBtn: 'Menú',
    backToMenu: 'Volver al menú principal',
    loading: 'Cargando…',
    konamiTitle: 'Ruta del objetivo (Konami)',
    close: 'Cerrar',
    noRoute: 'Ninguna ruta registrada para este juego.',
    konamiNote: ({ clicks }) =>
      `${clicks} ${clicksWord.es(clicks)} · el camino que el selector ` +
      `recorrió para elegir el objetivo — puede no ser el más corto`,
    viewMap: 'Ver mapa en Wikipedia ↗',
    youWin: '¡Ganaste!',
    yourRoute: 'Tu ruta',
    playAgain: 'Jugar de nuevo',
    backToMenuBtn: 'Volver al menú',
    efficientPath: 'Camino eficiente',
    hideEfficientPath: 'Ocultar camino eficiente',
    stepsTaken: 'Pasos dados: {n}',
    couldNotResume: 'No se pudo continuar: {msg}',
    missingPage: '"{title}" no existe — elige otro enlace.',
    redirected: 'Redirigido desde "{title}".',
    wentBack: 'Volvió un paso.',
    rateLimited:
      'Demasiadas solicitudes a Wikipedia — el sitio está limitando la ' +
      'velocidad. Espera un minuto e inténtalo de nuevo.',
    apiStatus: 'Wikipedia respondió con {status}',
    noRandomPage: 'La API de Wikipedia no devolvió ninguna página aleatoria',
    articleNotFound: 'Artículo no encontrado: {title}',
    couldNotPickGoal: 'No se pudo elegir un artículo objetivo',
    connectionFail:
      'No se pudo conectar con Wikipedia — comprueba tu conexión e ' +
      'inténtalo de nuevo en un momento.',
    choosingPages: 'Eligiendo tus páginas…',
    slowFetch: 'Wikipedia se está tomando su tiempo…',
    andYourGoal: 'Y tu objetivo…',
    loadingPhrases: [
      'Sacudiendo el polvo de la enciclopedia…',
      'Buscando la página…',
      'Sobornando al bibliotecario…',
      'Siguiendo las migas de pan…',
      'Consultando los archivos…',
      'Hojeando páginas al azar…',
      'Despertando a los elfos de Wikipedia…',
      'Cruzando las notas al pie…',
    ],
    volume: 'Volumen',
    adjustVolume: 'Ajustar volumen',
    previewError: 'No se pudo cargar la previsualización: {msg}',
    language: 'Idioma',
    eraseData: 'Borrar todos los datos',
    eraseTitle: '¿Borrar todos los datos?',
    eraseBody:
      'Esto borra tu juego guardado, historial, estadísticas, volumen e ' +
      'idioma. No se puede deshacer.',
    cancel: 'Cancelar',
    erase: 'Borrar',
    vibecoded: 'Vibecodeado con Qwen4',
    mitLicense: 'Licencia MIT',
    themeToggle: 'Cambiar tema claro/oscuro',
    githubRepo: 'Ver el código en GitHub',
    notTranslatedBody:
      'El juego en curso sigue en su idioma original. Los nuevos juegos ' +
      'usarán el idioma seleccionado.',
  },
};

/** Localized difficulty word; null when the value is unknown/absent. */
export function difficultyWord(value) {
  const key = { easy: 'diffEasy', medium: 'diffMedium', hard: 'diffHard' }[value];
  return key ? t(key) : null;
}

/** Localized start-theme word; null when the value is unknown/absent. */
export function themeWord(value) {
  if (!value) return null;
  const key = 'theme' + value[0].toUpperCase() + value.slice(1);
  return key in STRINGS.en ? t(key) : null;
}

/**
 * Compact "Medium · Science"-style settings text for chips and meta
 * lines; null when there is nothing to show (old records).
 */
export function settingsText(difficulty, theme) {
  const parts = [difficultyWord(difficulty), themeWord(theme)].filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}
